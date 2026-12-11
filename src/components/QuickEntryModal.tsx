import React, { useState, useMemo } from 'react';
import { Customer, Transaction  } from '../types';
import { motion, AnimatePresence  } from 'motion/react';
import {
  CloseCircleIcon, MagnifierIcon, UserPlusIcon, CheckCircleIcon, ArrowLeftDownIcon, ArrowRightUpIcon,
  AltArrowLeftIcon, AltArrowDownIcon, DangerTriangleIcon, BackspaceIcon, UserRoundedIcon, CardIcon, UsersGroupRoundedIcon, CalendarIcon
 } from '@solar-icons/react/dynamic';
import { SolarIcon  } from './SolarIcon';
import { translations, formatNumber, formatIndianNumberString, Language  } from '../lib/translations';
import { triggerHaptic  } from '../lib/haptics';
import { playSound } from '../lib/sounds';
import { toast  } from 'sonner';
import { getPhoneticKey, matchesPhonetic, isPhoneticSearchEnabled  } from '../lib/phonetics';
import ContactNumberPickerModal from './ContactNumberPickerModal';
import { cleanBangladeshiPhone  } from '../lib/phoneUtils';
import ModalPortal, { useModalScrollLock } from './ModalPortal';
import LoadingSpinner from './LoadingSpinner';
import { TagPickerBar, getTagDefaultDescription  } from '../lib/tagSystem';
import { useCurrency, useNumberFormat  } from '../lib/currency';
import { dismissCustomKeypad, useNumpadInputMode  } from './CalculatorKeypad';
import TransactionDatePicker, { getTodayDateStr, buildTransactionDateFromStr } from './TransactionDatePicker';
import { collection, getDocs, query, where  } from 'firebase/firestore';
import { db  } from '../firebase';
import { useBackLayer } from '../lib/backNavigation';

interface QuickEntryModalProps {
  isOpen: boolean;
  onClose: () => void;
  customers: Customer[];
  transactions: Transaction[];
  createCustomer: (
    name: string,
    phone: string,
    options?: { accountType?: 'standard' | 'credit_card'; billingDay?: number; photoUrl?: string | null }
  ) => Promise<string | null | undefined>;
  addTransaction: (
    customerId: string, 
    type: 'due' | 'payment', 
    amount: number, 
    description: string,
    date?: Date,
    fallbackCustomerInfo?: { name: string; phone: string; accountType?: 'standard' | 'credit_card'; billingDay?: number },
    tag?: string,
    customIcon?: string
  ) => Promise<void>;
  preselectedCustomerId?: string;
  onViewCustomer?: (id: string, replace?: boolean) => void;
  lang: Language;
  highlightedTxId?: string | null;
  setHighlightedTxId?: (id: string | null) => void;
}

export default function QuickEntryModal(props: QuickEntryModalProps) {
  if (!props.isOpen) return null;
  return <QuickEntryModalInner {...props} />;
}

function QuickEntryModalInner({
  onClose,
  customers,
  transactions,
  createCustomer,
  addTransaction,
  preselectedCustomerId,
  onViewCustomer,
  lang,
  setHighlightedTxId = () => {}
}: QuickEntryModalProps) {
 const t = translations[lang];
  const { symbol: currencySymbol } = useCurrency();
  useNumberFormat();
  const numpadNumericMode = useNumpadInputMode('numeric');
  const numpadDecimalMode = useNumpadInputMode('decimal');

  const submitBtnRef = React.useRef<HTMLButtonElement>(null);
  const formScrollRef = React.useRef<HTMLDivElement>(null);
  const switchTrackRef = React.useRef<HTMLDivElement>(null);
  const switchDragRef = React.useRef<{
    startX: number;
    startY: number;
    startPct: number;
    active: boolean;
    lastSide: 'due' | 'payment';
  } | null>(null);
  const suppressSwitchClickRef = React.useRef(false);
  const [switchDragPct, setSwitchDragPct] = useState<number | null>(null);
  const [type, setType] = useState<'due' | 'payment'>('due');
  const [duplicateTxWarning, setDuplicateTxWarning] = useState<Transaction | null>(null);
  const [hasShownDuplicateWarning, setHasShownDuplicateWarning] = useState(false);

 const [searchQuery, setSearchQuery] = useState('');
 const [searchBanglaInEnglish, setSearchBanglaInEnglish] = useState(() => isPhoneticSearchEnabled());

 React.useEffect(() => {
   const handleToggle = (e: any) => {
     if (e.detail?.enabled !== undefined) {
       setSearchBanglaInEnglish(e.detail.enabled);
     }
   };
   const handleStorage = (e: StorageEvent) => {
     if (e.key === 'search_bangla_in_english' || !e.key) {
       setSearchBanglaInEnglish(isPhoneticSearchEnabled());
     }
   };
   window.addEventListener('phonetic-search-toggle', handleToggle);
   window.addEventListener('storage', handleStorage);
   return () => {
     window.removeEventListener('phonetic-search-toggle', handleToggle);
     window.removeEventListener('storage', handleStorage);
   };
 }, []);
 const [selectedCustomerId, setSelectedCustomerId] = useState(preselectedCustomerId || '');
 const [customerNameInput, setCustomerNameInput] = useState('');
 const [customerPhoneInput, setCustomerPhoneInput] = useState('');
 const [newAccountType, setNewAccountType] = useState<'standard' | 'credit_card'>('standard');
 const [newBillingDay, setNewBillingDay] = useState<string>('');
 const [pendingContactChoice, setPendingContactChoice] = useState<{
   contactName: string;
   numbers: string[];
   onSelect: (number: string) => void;
 } | null>(null);
 const [showAddNewCustomer, setShowAddNewCustomer] = useState(false);
 const [showAllCustomers, setShowAllCustomers] = useState(false);
  const [amountInput, setAmountInput] = useState('');
  const [description, setDescription] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [selectedCustomIcon, setSelectedCustomIcon] = useState<string | null>(null);
  const [txDateStr, setTxDateStr] = useState<string>(() => getTodayDateStr());
  const [paymentQuickFillIntent, setPaymentQuickFillIntent] = useState<'billed' | 'total' | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const isCreditCardContext = useMemo(() => {
    if (showAddNewCustomer) return newAccountType === 'credit_card';
    if (!selectedCustomerId) return false;
    const found = customers.find(c => c.id === selectedCustomerId);
    return found?.accountType === 'credit_card';
  }, [showAddNewCustomer, newAccountType, selectedCustomerId, customers]);

 // Frozen snapshot of customer ID -> rank captured once at modal mount (O(N log N) precomputed timestamps)
 const [frozenCustomerRankMap] = useState<Map<string, number>>(() => {
   const entries = customers.map((c) => {
     const d = c.updatedAt ?? c.createdAt;
     const ts = d instanceof Date ? d.getTime() : d ? new Date(d as any).getTime() : 0;
     return { id: c.id, ts: Number.isNaN(ts) ? 0 : ts };
   });
   entries.sort((a, b) => b.ts - a.ts);
   const rankMap = new Map<string, number>();
   entries.forEach((entry, idx) => rankMap.set(entry.id, idx));
   return rankMap;
 });

 useModalScrollLock(true);
 useBackLayer(true, onClose, 'quick-entry');
 useBackLayer(Boolean(duplicateTxWarning), () => setDuplicateTxWarning(null), 'quick-entry-duplicate');

 React.useEffect(() => {
   const handleEsc = (e: KeyboardEvent) => {
     if (e.key === 'Escape') {
       if (pendingContactChoice) {
         setPendingContactChoice(null);
       } else if (duplicateTxWarning) {
         setDuplicateTxWarning(null);
       } else {
         triggerHaptic('tick');
         onClose();
       }
     }
   };
   window.addEventListener('keydown', handleEsc);
   return () => window.removeEventListener('keydown', handleEsc);
 }, [pendingContactChoice, duplicateTxWarning, onClose]);

  const centerNativeInput = (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const input = e.currentTarget;
    const container = formScrollRef.current;
    if (!container || !input) return;

    const scrollIntoCenter = () => {
      if (!document.body.contains(input)) return;
      const containerRect = container.getBoundingClientRect();
      const inputRect = input.getBoundingClientRect();
      const vvHeight = window.visualViewport ? window.visualViewport.height : window.innerHeight;
      const visibleBottom = Math.min(containerRect.bottom, vvHeight);
      const visibleHeight = Math.max(120, visibleBottom - containerRect.top);
      const visibleCenter = containerRect.top + visibleHeight / 2;
      const inputCenter = inputRect.top + inputRect.height / 2;
      const deltaY = inputCenter - visibleCenter;
      if (Math.abs(deltaY) > 6) {
        container.scrollBy({ top: deltaY, behavior: 'smooth' });
      }
    };

    requestAnimationFrame(scrollIntoCenter);
    setTimeout(scrollIntoCenter, 280);
  };

 const handlePickContact = async () => {
   triggerHaptic('soft');
   if (typeof navigator !== 'undefined' && 'contacts' in navigator && (navigator as any).contacts?.select) {
     try {
       const props = ['name', 'tel'];
       const options = { multiple: false };
       const contacts = await (navigator as any).contacts.select(props, options);
       if (contacts && contacts.length > 0) {
         const contact = contacts[0];
         const rawName = (contact.name && contact.name[0]) ? contact.name[0] : '';
         const rawTels: string[] = contact.tel || [];

         // Clean all numbers (stripping +88 / +880) and deduplicate
         const cleanedNumbers = Array.from(new Set(
           rawTels
             .map(t => cleanBangladeshiPhone(t))
             .filter(t => t.length > 0)
         ));

         if (cleanedNumbers.length === 0) {
           toast.error(lang === 'bn' ? 'কোনো ফোন নম্বর পাওয়া যায়নি।' : 'No phone number found in this contact.');
           return;
         }

         // If contact has multiple numbers, open modern choice modal!
         if (cleanedNumbers.length > 1) {
           triggerHaptic('single');
           setPendingContactChoice({
             contactName: rawName,
             numbers: cleanedNumbers,
             onSelect: (chosen: string) => {
               setCustomerPhoneInput(chosen);
               if (rawName && !customerNameInput.trim()) setCustomerNameInput(rawName);
             }
           });
           return;
         }

         // Exactly one number: set directly
         const singleNumber = cleanedNumbers[0];
         setCustomerPhoneInput(singleNumber);
         if (rawName && !customerNameInput.trim()) {
           setCustomerNameInput(rawName);
         }
         triggerHaptic('single');
       }
     } catch (err: any) {
       if (err?.name !== 'AbortError') {
         console.warn("Contact picker failed or was cancelled:", err);
       }
     }
   } else {
     triggerHaptic('double');
     toast.info(lang === 'bn' 
       ? 'কন্টাক্ট পিকারটি শুধুমাত্র সমর্থিত মোবাইল ব্রাউজারে উপলব্ধ।' 
       : 'Contact picker is only supported on mobile browsers (like Chrome on Android).');
   }
 };

 // Handle customer selection list — order is frozen to the snapshot taken at modal open.
 // This prevents a just-confirmed customer from visibly jumping to the top mid-session.
 const filteredCustomers = useMemo(() => {
    const trimmed = searchQuery.trim();
    const lower = trimmed.toLowerCase();
    const list = trimmed === ''
      ? customers
      : customers.filter(c => {
          return c.name.toLowerCase().includes(lower) ||
                 (c.phone && c.phone.includes(trimmed)) ||
                 (searchBanglaInEnglish && matchesPhonetic(c.name, trimmed));
        });
   return [...list].sort((a, b) => {
     const posA = frozenCustomerRankMap.get(a.id) ?? Infinity;
     const posB = frozenCustomerRankMap.get(b.id) ?? Infinity;
     return posA - posB;
   });
 }, [customers, searchQuery, frozenCustomerRankMap, searchBanglaInEnglish]);

 const currentCustomer = useMemo(
   () => customers.find(c => c.id === selectedCustomerId),
   [customers, selectedCustomerId]
 );

 const [fetchedCardTxsMap, setFetchedCardTxsMap] = useState<Record<string, Transaction[]>>({});

 React.useEffect(() => {
   if (!selectedCustomerId || !currentCustomer || currentCustomer.accountType !== 'credit_card') return;
   if (fetchedCardTxsMap[selectedCustomerId]) return;
   const userId = currentCustomer.userId;
   if (!userId || userId === 'local-guest-session') return;
   if (typeof navigator !== 'undefined' && !navigator.onLine) return;

   let cancelled = false;
   const txRef = collection(db, 'users', userId, 'transactions');
   const q = query(txRef, where('customerId', '==', selectedCustomerId));
   getDocs(q)
     .then((snap) => {
       if (cancelled) return;
       const list: Transaction[] = [];
       snap.forEach((docSnap) => {
         const data = docSnap.data();
         if ((data as any).isArchived) return;
         list.push({
           ...data,
           id: docSnap.id,
           date: data.date?.toDate ? data.date.toDate() : new Date(data.date),
           createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : new Date(data.createdAt || data.date),
         } as Transaction);
       });
       setFetchedCardTxsMap((prev) => ({ ...prev, [selectedCustomerId]: list }));
       try {
         localStorage.setItem(`easy_due_txs_${userId}_${selectedCustomerId}`, JSON.stringify(list));
       } catch {}
     })
     .catch(() => {});

   return () => {
     cancelled = true;
   };
 }, [selectedCustomerId, currentCustomer, fetchedCardTxsMap]);

 const selectedCustomerTxs = useMemo(() => {
   if (!selectedCustomerId) return [];
   const merged = new Map<string, Transaction>();
   try {
     const userId = currentCustomer?.userId;
     if (userId && typeof localStorage !== 'undefined') {
       const cached = localStorage.getItem(`easy_due_txs_${userId}_${selectedCustomerId}`);
       if (cached) {
         (JSON.parse(cached) as Transaction[]).forEach((t) => {
           if (t?.id) merged.set(t.id, t);
         });
       } else {
         const allStored = localStorage.getItem(`easy_due_transactions_${userId}`);
         if (allStored) {
           (JSON.parse(allStored) as Transaction[]).forEach((t) => {
             if (t?.id && t.customerId === selectedCustomerId) merged.set(t.id, t);
           });
         }
       }
     }
   } catch {}

   const fetched = fetchedCardTxsMap[selectedCustomerId];
   if (fetched) {
     fetched.forEach((t) => {
       if (t?.id) merged.set(t.id, t);
     });
   }

   transactions.forEach((t) => {
     if (t?.id && t.customerId === selectedCustomerId) merged.set(t.id, t);
   });

   return Array.from(merged.values());
 }, [selectedCustomerId, transactions, currentCustomer, fetchedCardTxsMap]);

 const creditCardBilledDue = useMemo(() => {
   if (!currentCustomer || currentCustomer.accountType !== 'credit_card') return 0;
   const billingDay = Math.min(31, Math.max(1, currentCustomer.billingDay || 15));
   const getCycleBoundary = (year: number, monthIndex: number, day: number) => {
     const firstOfTarget = new Date(year, monthIndex, 1, 0, 0, 0, 0);
     const maxDays = new Date(firstOfTarget.getFullYear(), firstOfTarget.getMonth() + 1, 0).getDate();
     return new Date(firstOfTarget.getFullYear(), firstOfTarget.getMonth(), Math.min(day, maxDays), 0, 0, 0, 0);
   };
   const now = new Date();
   const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
   const thisMonthCutoff = getCycleBoundary(now.getFullYear(), now.getMonth(), billingDay);
   const lastStatementDate =
     todayMidnight.getTime() >= thisMonthCutoff.getTime()
       ? thisMonthCutoff
       : getCycleBoundary(now.getFullYear(), now.getMonth() - 1, billingDay);
   const lastCutoffMs = lastStatementDate.getTime();
   const parseDateMs = (d: any) => {
     if (!d) return 0;
     if (d instanceof Date) return d.getTime();
     if (typeof d.toDate === 'function') return d.toDate().getTime();
     if (typeof d.seconds === 'number') return d.seconds * 1000;
     const parsed = new Date(d).getTime();
     return isNaN(parsed) ? 0 : parsed;
   };
   let thisMonthSpend = 0;
   let paymentsSinceCutoff = 0;
   for (const tx of selectedCustomerTxs) {
     if (parseDateMs(tx.date) >= lastCutoffMs) {
       if (tx.type === 'due') thisMonthSpend += tx.amount;
       else paymentsSinceCutoff += tx.amount;
     }
   }
   const rawStatementAtCutoff = (currentCustomer.outstandingDue || 0) - thisMonthSpend + paymentsSinceCutoff;
   const billedStatementAmount = Math.max(0, rawStatementAtCutoff);
   return Math.max(0, billedStatementAmount - paymentsSinceCutoff);
 }, [currentCustomer, selectedCustomerTxs]);

 const handleQuickAddAmount = (add: number) => {
 setPaymentQuickFillIntent(null);
 const cleaned = amountInput.replace(/,/g, '');
 const current = parseFloat(cleaned) || 0;
 const newVal = (current + add).toString();
 setAmountInput(formatIndianNumberString(newVal));
 };

  const creditCardCutoffMs = useMemo(() => {
    if (!currentCustomer || currentCustomer.accountType !== 'credit_card') return null;
    const billingDay = Math.min(31, Math.max(1, currentCustomer.billingDay || 15));
    const getCycleBoundary = (year: number, monthIndex: number, day: number) => {
      const firstOfTarget = new Date(year, monthIndex, 1, 0, 0, 0, 0);
      const maxDays = new Date(firstOfTarget.getFullYear(), firstOfTarget.getMonth() + 1, 0).getDate();
      return new Date(firstOfTarget.getFullYear(), firstOfTarget.getMonth(), Math.min(day, maxDays), 0, 0, 0, 0);
    };
    const now = new Date();
    const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const thisMonthCutoff = getCycleBoundary(now.getFullYear(), now.getMonth(), billingDay);
    const lastStatementDate =
      todayMidnight.getTime() >= thisMonthCutoff.getTime()
        ? thisMonthCutoff
        : getCycleBoundary(now.getFullYear(), now.getMonth() - 1, billingDay);
    return lastStatementDate.getTime();
  }, [currentCustomer]);

  const getDuplicate = React.useCallback(() => {
    if (!selectedCustomerId || !amountInput || selectedCustomerTxs.length === 0) return null;
    const cleaned = amountInput.replace(/,/g, '');
    const amountVal = parseFloat(cleaned);
    if (isNaN(amountVal) || amountVal <= 0) return null;

    const parseDate = (d: any): Date => {
      if (!d) return new Date();
      if (d instanceof Date) return d;
      if (typeof d.toDate === 'function') return d.toDate();
      if (d.seconds !== undefined) return new Date(d.seconds * 1000);
      const parsed = new Date(d);
      return isNaN(parsed.getTime()) ? new Date() : parsed;
    };

    const now = Date.now();
    const twentyFourHoursMs = 24 * 60 * 60 * 1000;
    return selectedCustomerTxs.find(t => {
      if (t.type !== type || Math.abs(t.amount - amountVal) >= 0.01) return false;
      // Quick Entry records into the active unbilled section; ignore entries residing in closed billed cycles
      if (creditCardCutoffMs !== null && parseDate(t.date).getTime() < creditCardCutoffMs) {
        return false;
      }
      const tDate = parseDate(t.createdAt || t.date);
      return (now - tDate.getTime()) < twentyFourHoursMs;
    }) || null;
  }, [selectedCustomerId, amountInput, selectedCustomerTxs, type, creditCardCutoffMs]);

  const activeRealtimeDuplicate = useMemo(() => {
    if (isSubmitting) return null;
    return getDuplicate();
  }, [isSubmitting, getDuplicate]);

  const executeSave = async (bypassDuplicateCheck = false) => {
    setErrorMsg('');

    let custId = selectedCustomerId;
    const cleanedAmount = amountInput.replace(/,/g, '');
    const amountVal = parseFloat(cleanedAmount);

    if (!amountVal || amountVal <= 0) {
      setErrorMsg(lang === 'bn' ? 'অনুগ্রহ করে সঠিক পরিমাণ দিন (০ টাকার বেশি)' : 'Please enter a valid amount (greater than 0)');
      return;
    }

    dismissCustomKeypad();

    if (!bypassDuplicateCheck && !hasShownDuplicateWarning) {
      const duplicate = getDuplicate();
      if (duplicate) {
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
        setDuplicateTxWarning(duplicate);
        return;
      }
    }

    setIsSubmitting(true);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    try {
      if (showAddNewCustomer) {
        if (!customerNameInput.trim()) {
          setErrorMsg(lang === 'bn' ? 'গ্রাহকের নাম খালি থাকতে পারবে না' : 'Customer name cannot be empty');
          setIsSubmitting(false);
          return;
        }
        
        if (newAccountType === 'credit_card') {
          const rawDay = parseInt(newBillingDay, 10);
          if (!rawDay || rawDay < 1 || rawDay > 31) {
            setErrorMsg(lang === 'bn' ? 'অনুগ্রহ করে ১ থেকে ৩১ এর মধ্যে বিলিং তারিখ দিন' : 'Please enter a billing day between 1 and 31');
            setIsSubmitting(false);
            return;
          }
        }
        
        try {
          const parsedBillingDay = newAccountType === 'credit_card'
            ? Math.min(31, Math.max(1, parseInt(newBillingDay, 10) || 1))
            : undefined;
          // Create customer first
          const newId = await createCustomer(customerNameInput, customerPhoneInput, {
            accountType: newAccountType,
            billingDay: parsedBillingDay
          });
          if (newId) {
            custId = newId;
          } else {
            throw new Error('Failed to create customer');
          }
        } catch (err: any) {
          if (err.message === 'DUPLICATE_NAME') {
            setErrorMsg(lang === 'bn' ? 'এই নামের গ্রাহক ইতিমধ্যে খতিয়ানে সংরক্ষিত আছে।' : 'A customer with this name already exists.');
          } else {
            setErrorMsg(lang === 'bn' ? 'গ্রাহক তৈরি করতে সমস্যা হয়েছে।' : 'Failed to create customer.');
          }
          setIsSubmitting(false);
          return;
        }
      }

      if (!custId) {
        setErrorMsg(lang === 'bn' ? 'অনুগ্রহ করে একজন গ্রাহক নির্বাচন করুন বা নতুনভাবে যুক্ত করুন' : 'Please select or add a customer first');
        setIsSubmitting(false);
        return;
      }

      // Pass fallbackCustomerInfo to bypass React state re-render delay
      const parsedBillingDay = Math.min(31, Math.max(1, parseInt(newBillingDay, 10) || 1));
      const fallbackCustomer = showAddNewCustomer 
        ? {
            name: customerNameInput,
            phone: customerPhoneInput,
            accountType: newAccountType,
            billingDay: newAccountType === 'credit_card' ? parsedBillingDay : undefined
          } 
        : undefined;

      const finalDescription = description.trim() || (selectedTag ? getTagDefaultDescription(selectedTag, lang) : '');

      await addTransaction(
        custId,
        type,
        amountVal,
        finalDescription,
        buildTransactionDateFromStr(txDateStr),
        fallbackCustomer,
        selectedTag || undefined,
        selectedCustomIcon || undefined
      );
      
      onClose();
      toast.success(lang === 'bn' ? 'হিসাব সফলভাবে যোগ হয়েছে' : 'Transaction saved successfully');
    } catch (err) {
      console.error(err);
      setErrorMsg(lang === 'bn' ? 'হিসাব সংরক্ষণে ত্রুটি ঘটেছে। পুনরায় চেষ্টা করুন।' : 'Error saving. Please check connection and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await executeSave(false);
  };

  return (
    <ModalPortal lockScroll={false}>
      <div
        className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center p-0 sm:p-4 no-select overflow-hidden"
      >
        <div
          onClick={() => {
            triggerHaptic('tick');
            onClose();
          }}
          className="absolute inset-0 bg-slate-950/30 dark:bg-black/42 animate-backdrop-blur"
        />
        <div
          onClick={(e) => e.stopPropagation()}
          className="animate-slide-up relative z-10 glass-modal w-full sm:max-w-xl rounded-t-[2rem] sm:rounded-3xl border overflow-hidden max-h-[90dvh] flex flex-col shadow-2xl"
        >
          {/* Mobile Top Drag Handle */}
          <div className="flex justify-center pt-3 pb-1 sm:hidden shrink-0">
            <div className="w-10 h-1 rounded-full bg-slate-900/15 dark:bg-white/20 mx-auto" />
          </div>

          {/* Header */}
          <div className="px-5 sm:px-6 pt-3.5 sm:pt-5 pb-3.5 border-b border-slate-900/[0.06] dark:border-white/[0.06] flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-10 h-10 rounded-2xl border flex items-center justify-center shrink-0 transition-colors ${
                  type === 'due'
                    ? 'bg-rose-500/[0.09] border-rose-500/20 text-rose-600 dark:text-rose-400'
                    : 'bg-emerald-500/[0.09] border-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {isCreditCardContext && type === 'due' ? (
                  <SolarIcon icon={CardIcon} className="w-4.5 h-4.5" />
                ) : type === 'due' ? (
                  <SolarIcon icon={ArrowRightUpIcon} className="w-4.5 h-4.5" />
                ) : (
                  <SolarIcon icon={ArrowLeftDownIcon} className="w-4.5 h-4.5" />
                )}
              </div>
              <div className="min-w-0">
                <h3 className="font-display text-lg font-medium text-slate-950 dark:text-white tracking-tight truncate leading-tight">
                  {t.quickEntryTitle}
                </h3>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                triggerHaptic('medium');
                onClose();
              }}
              className="w-8 h-8 rounded-full surface-subcard border flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.1] transition-colors cursor-pointer shrink-0"
              aria-label="Close"
              id="close_modal_btn"
            >
              <SolarIcon icon={CloseCircleIcon} className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSave} className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {/* Scrollable Editorial Form Body */}
            <div ref={formScrollRef} className="flex-1 min-h-0 overflow-y-auto hide-scrollbar p-5 sm:p-6 space-y-5">

              {/* 1. Architectural Sliding Segmented Switcher (Due vs Payment — Clickable & Horizontal Slidable) */}
              <div className="space-y-2">
                {(() => {
                  const visualSide: 'due' | 'payment' =
                    switchDragPct !== null ? (switchDragPct >= 0.5 ? 'payment' : 'due') : type;
                  const thumbPct = switchDragPct !== null ? switchDragPct * 100 : type === 'payment' ? 100 : 0;
                  const selectType = (nextType: 'due' | 'payment', soundType: 'toggle' | 'swipe' = 'toggle') => {
                    if (type === nextType) return;
                    triggerHaptic('single');
                    playSound(soundType, nextType === 'payment' ? 'on' : 'off');
                    setType(nextType);
                    setSelectedTag(null);
                    setSelectedCustomIcon(null);
                    setPaymentQuickFillIntent(null);
                  };
                  return (
                    <div
                      ref={switchTrackRef}
                      onPointerDown={(e) => {
                        if (e.button !== 0 && e.pointerType === 'mouse') return;
                        switchDragRef.current = {
                          startX: e.clientX,
                          startY: e.clientY,
                          startPct: type === 'payment' ? 1 : 0,
                          active: false,
                          lastSide: type,
                        };
                      }}
                      onPointerMove={(e) => {
                        const drag = switchDragRef.current;
                        const track = switchTrackRef.current;
                        if (!drag || !track) return;
                        const dx = e.clientX - drag.startX;
                        const dy = e.clientY - drag.startY;
                        if (!drag.active) {
                          if (Math.abs(dx) > 6 && Math.abs(dx) >= Math.abs(dy)) {
                            drag.active = true;
                            try {
                              track.setPointerCapture(e.pointerId);
                            } catch {}
                          } else if (Math.abs(dy) > 10) {
                            switchDragRef.current = null;
                            return;
                          } else {
                            return;
                          }
                        }
                        const halfW = Math.max(40, track.getBoundingClientRect().width * 0.5);
                        const nextPct = Math.max(0, Math.min(1, drag.startPct + dx / halfW));
                        const nextSide: 'due' | 'payment' = nextPct >= 0.5 ? 'payment' : 'due';
                        if (nextSide !== drag.lastSide) {
                          drag.lastSide = nextSide;
                          triggerHaptic('tick');
                        }
                        setSwitchDragPct(nextPct);
                      }}
                      onPointerUp={(e) => {
                        const drag = switchDragRef.current;
                        switchDragRef.current = null;
                        const track = switchTrackRef.current;
                        if (track && track.hasPointerCapture(e.pointerId)) {
                          try {
                            track.releasePointerCapture(e.pointerId);
                          } catch {}
                        }
                        if (drag?.active) {
                          suppressSwitchClickRef.current = true;
                          requestAnimationFrame(() => {
                            suppressSwitchClickRef.current = false;
                          });
                          const halfW = Math.max(40, track ? track.getBoundingClientRect().width * 0.5 : 120);
                          const finalPct = Math.max(0, Math.min(1, drag.startPct + (e.clientX - drag.startX) / halfW));
                          const targetSide: 'due' | 'payment' = finalPct >= 0.5 ? 'payment' : 'due';
                          setSwitchDragPct(null);
                          selectType(targetSide, 'swipe');
                        } else {
                          setSwitchDragPct(null);
                        }
                      }}
                      onPointerCancel={() => {
                        switchDragRef.current = null;
                        setSwitchDragPct(null);
                      }}
                      className="relative grid grid-cols-2 p-1 rounded-full surface-subcard border border-slate-900/[0.07] dark:border-white/[0.08] touch-pan-y select-none cursor-grab active:cursor-grabbing"
                    >
                      <div
                        aria-hidden="true"
                        className={`pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full bg-slate-950 dark:bg-white shadow-sm will-change-transform ${
                          switchDragPct !== null ? '' : 'transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'
                        }`}
                        style={{
                          transform: `translate3d(${thumbPct}%, 0, 0)`
                        }}
                      />
                      <button
                        type="button"
                        data-sound="toggle"
                        aria-checked={visualSide === 'due'}
                        onClick={() => {
                          if (suppressSwitchClickRef.current) return;
                          selectType('due', 'toggle');
                        }}
                        className={`relative z-10 py-2.5 px-3 rounded-full flex items-center justify-center gap-2 transition-colors duration-200 cursor-pointer ${
                          visualSide === 'due'
                            ? 'text-white dark:text-slate-950'
                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                        id="tab_give_due"
                      >
                        <span className={`inline-flex items-center justify-center shrink-0 transition-colors ${
                          visualSide === 'due'
                            ? 'text-rose-400 dark:text-rose-600'
                            : 'opacity-70'
                        }`}>
                          {isCreditCardContext ? (
                            <SolarIcon icon={CardIcon} className="w-3.5 h-3.5" />
                          ) : (
                            <SolarIcon icon={ArrowRightUpIcon} className="w-3.5 h-3.5" />
                          )}
                        </span>
                        <span className="text-xs sm:text-[13px] font-medium truncate">
                          {isCreditCardContext
                            ? (lang === 'bn' ? 'কার্ড বিল যোগ' : 'Add Card Bill')
                            : t.giveDue}
                        </span>
                      </button>

                      <button
                        type="button"
                        data-sound="toggle"
                        aria-checked={visualSide === 'payment'}
                        onClick={() => {
                          if (suppressSwitchClickRef.current) return;
                          selectType('payment', 'toggle');
                        }}
                        className={`relative z-10 py-2.5 px-3 rounded-full flex items-center justify-center gap-2 transition-colors duration-200 cursor-pointer ${
                          visualSide === 'payment'
                            ? 'text-white dark:text-slate-950'
                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                        id="tab_get_payment"
                      >
                        <span className={`inline-flex items-center justify-center shrink-0 transition-colors ${
                          visualSide === 'payment'
                            ? 'text-emerald-400 dark:text-emerald-600'
                            : 'opacity-70'
                        }`}>
                          <SolarIcon icon={ArrowLeftDownIcon} className="w-3.5 h-3.5" />
                        </span>
                        <span className="text-xs sm:text-[13px] font-medium truncate">
                          {isCreditCardContext
                            ? (lang === 'bn' ? 'কার্ড বিল পরিশোধ' : 'Pay Card Bill')
                            : t.getPayment}
                        </span>
                      </button>
                    </div>
                  );
                })()}
                <p className="text-[11px] text-center text-slate-500 dark:text-slate-400 font-normal">
                  {type === 'due'
                    ? (isCreditCardContext
                        ? (lang === 'bn' ? 'কার্ড দিয়ে কেনাকাটা বা বিল খরচ' : 'Charge added to card cycle')
                        : (lang === 'bn' ? 'গ্রাহকের খতিয়ানে নতুন বাকি যুক্ত হবে' : 'Recorded as receivable balance'))
                    : (isCreditCardContext
                        ? (lang === 'bn' ? 'কার্ডের বিল পরিশোধ করা হলো' : 'Payment deducted from card balance')
                        : (lang === 'bn' ? 'নগদ আদায় বকেয়া থেকে বিয়োগ হবে' : 'Deducted from outstanding due'))}
                </p>
              </div>

              {/* 2. Monumental Open Editorial Amount Stage */}
              <div className="relative overflow-hidden rounded-[24px] surface-subcard border border-slate-900/[0.07] dark:border-white/[0.08] p-4 sm:p-5 space-y-3">
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute -top-12 -right-12 w-36 h-36 rounded-full blur-2xl opacity-60 transition-colors duration-300 ${
                    type === 'due' ? 'bg-rose-500/12' : 'bg-emerald-500/12'
                  }`}
                />
                <div className="relative h-6 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={lang === 'bn' ? 'text-[11px] font-medium tracking-normal text-slate-500 dark:text-slate-400' : 'micro-mono-label text-slate-500 dark:text-slate-400 font-medium'}>
                      {t.amountLabel}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={!amountInput}
                    aria-hidden={!amountInput}
                    tabIndex={amountInput ? 0 : -1}
                    onClick={() => {
                      triggerHaptic('tick');
                      setPaymentQuickFillIntent(null);
                      setAmountInput('');
                    }}
                    className={`px-1 py-0.5 text-[11px] font-medium leading-none transition-opacity duration-150 cursor-pointer shrink-0 ${
                      amountInput
                        ? 'opacity-100 text-rose-500 hover:text-rose-600 dark:text-rose-400 dark:hover:text-rose-300'
                        : 'opacity-0 pointer-events-none text-transparent'
                    }`}
                  >
                    {lang === 'bn' ? 'মুছুন' : 'Clear'}
                  </button>
                </div>

                <div className="group relative flex items-baseline gap-2 pb-2.5">
                  <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-slate-900/[0.06] dark:bg-white/[0.07]" />
                  <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-[1.5px] bg-slate-900/40 dark:bg-white/40 origin-center scale-x-0 group-focus-within:scale-x-100 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]" />
                  <span className={`font-display text-2xl sm:text-3xl font-light select-none shrink-0 ${
                    type === 'due' ? 'text-rose-500/80 dark:text-rose-400/80' : 'text-emerald-600/80 dark:text-emerald-400/80'
                  }`}>
                    {currencySymbol}
                  </span>
                  <input
                    type="text"
                    inputMode={numpadDecimalMode}
                    data-numpad="true"
                    data-borderless="true"
                    placeholder="0"
                    value={amountInput}
                    onChange={(e) => {
                      setPaymentQuickFillIntent(null);
                      const val = e.target.value;
                      const clean = val.replace(/[^0-9.]/g, '');
                      const dots = clean.split('.');
                      let sanitized = clean;
                      if (dots.length > 2) {
                        sanitized = dots[0] + '.' + dots.slice(1).join('');
                      }
                      setAmountInput(formatIndianNumberString(sanitized));
                    }}
                    className="w-full bg-transparent text-slate-950 dark:text-white font-display font-light text-3xl sm:text-4xl tracking-tight tabular-nums focus:outline-none placeholder:text-slate-300 dark:placeholder:text-white/15"
                    required
                  />
                </div>

                {activeRealtimeDuplicate && (
                  <p className="text-xs font-medium text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                    <SolarIcon icon={DangerTriangleIcon} className="w-3.5 h-3.5 shrink-0" />
                    {t.duplicateRealtimeWarning}
                  </p>
                )}

                {type === 'payment' && currentCustomer && currentCustomer.accountType === 'credit_card' && creditCardBilledDue > 0 && (() => {
                  const cleanedAmt = amountInput.replace(/,/g, '');
                  const billedStr = creditCardBilledDue.toString();
                  const totalStr = (currentCustomer.outstandingDue || 0).toString();
                  const isChecked =
                    cleanedAmt === billedStr &&
                    (billedStr !== totalStr || paymentQuickFillIntent === 'billed');
                  return (
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('single');
                        if (!isChecked) {
                          setPaymentQuickFillIntent('billed');
                          setAmountInput(formatIndianNumberString(billedStr));
                          if (!description.trim()) {
                            setDescription(lang === 'bn' ? 'পূর্ববর্তী মাসের বিল পরিশোধ' : 'Billed Statement Payment');
                          }
                        } else {
                          setPaymentQuickFillIntent(null);
                          setAmountInput('');
                          const trimmedDesc = description.trim();
                          if (
                            trimmedDesc === 'Billed Statement Payment' ||
                            trimmedDesc === 'পূর্ববর্তী মাসের বিল পরিশোধ'
                          ) {
                            setDescription('');
                          }
                        }
                      }}
                      className={`w-full flex items-center text-left gap-2.5 px-3 py-2.5 rounded-2xl border cursor-pointer transition-colors select-none ${
                        isChecked
                          ? 'bg-amber-500/10 border-amber-500/40'
                          : 'bg-slate-900/[0.02] dark:bg-white/[0.03] border-slate-900/[0.07] dark:border-white/[0.08] hover:bg-slate-900/[0.04]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                          isChecked
                            ? 'bg-amber-500 border-amber-500 text-white'
                            : 'border-amber-500/60 bg-transparent'
                        }`}
                      >
                        {isChecked && <SolarIcon icon={CheckCircleIcon} className="w-3 h-3" />}
                      </span>
                      <span className="text-xs font-medium text-amber-800 dark:text-amber-200 select-none">
                        {lang === 'bn' ? 'পূর্ববর্তী মাসের বিল্ড বকেয়া পরিশোধ করুন' : "Pay billed (previous month's)"} ({currencySymbol}{formatNumber(creditCardBilledDue, lang)})
                      </span>
                    </button>
                  );
                })()}

                {type === 'payment' && currentCustomer && (currentCustomer as any).outstandingDue > 0 && (() => {
                  const cleanedAmt = amountInput.replace(/,/g, '');
                  const targetDue = (currentCustomer as any).outstandingDue;
                  const totalStr = targetDue.toString();
                  const billedStr = creditCardBilledDue.toString();
                  const isChecked =
                    cleanedAmt === totalStr &&
                    (currentCustomer.accountType !== 'credit_card' ||
                      billedStr !== totalStr ||
                      paymentQuickFillIntent !== 'billed');
                  return (
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('single');
                        if (!isChecked) {
                          setPaymentQuickFillIntent('total');
                          setAmountInput(formatIndianNumberString(totalStr));
                        } else {
                          setPaymentQuickFillIntent(null);
                          setAmountInput('');
                        }
                      }}
                      className={`w-full flex items-center text-left gap-2.5 px-3 py-2.5 rounded-2xl border cursor-pointer transition-colors select-none ${
                        isChecked
                          ? 'bg-emerald-500/10 border-emerald-500/40'
                          : 'bg-slate-900/[0.02] dark:bg-white/[0.03] border-slate-900/[0.07] dark:border-white/[0.08] hover:bg-slate-900/[0.04]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                          isChecked
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'border-emerald-600/55 dark:border-emerald-400/55 bg-transparent'
                        }`}
                      >
                        {isChecked && <SolarIcon icon={CheckCircleIcon} className="w-3 h-3" />}
                      </span>
                      <span className="text-xs font-medium text-slate-900 dark:text-white select-none">
                        {(currentCustomer as any).accountType === 'credit_card'
                          ? (lang === 'bn' ? 'সম্পূর্ণ কার্ড বিল পরিশোধ করুন' : 'Pay total card balance')
                          : (lang === 'bn' ? 'সম্পূর্ণ বকেয়া পরিশোধ করুন' : 'Settle complete due')} ({currencySymbol}{formatNumber(targetDue, lang)})
                      </span>
                    </button>
                  );
                })()}

                {/* Quick Amount Increment Strip */}
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {[50, 100, 500, 1000, 5000].map(val => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => handleQuickAddAmount(val)}
                      className="px-2.5 py-1 bg-slate-900/[0.04] hover:bg-slate-900/[0.08] dark:bg-white/[0.06] dark:hover:bg-white/[0.11] text-slate-800 dark:text-slate-200 font-medium rounded-full transition-colors text-[11px] cursor-pointer tabular-nums font-mono touch-press"
                    >
                      +{formatNumber(val, lang)}
                    </button>
                  ))}
                </div>
              </div>

              {/* 3. Customer Account Selector or Quick Creation */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className={lang === 'bn' ? 'text-[11px] font-medium tracking-normal text-slate-500 dark:text-slate-400 block' : 'micro-mono-label font-medium block'}>
                    {lang === 'bn' ? 'গ্রাহক নির্বাচন' : 'Customer Account'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowAddNewCustomer(!showAddNewCustomer)}
                    className="text-slate-900 dark:text-white font-medium text-[11px] flex items-center gap-1.5 surface-subcard border hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08] px-3 py-1 rounded-full cursor-pointer transition-colors"
                    id="toggle_new_cust_btn"
                  >
                    {showAddNewCustomer ? (
                      <>
                        <SolarIcon icon={AltArrowLeftIcon} className="w-3 h-3" />
                        <span>{lang === 'bn' ? 'তালিকায় ফিরুন' : 'Back to List'}</span>
                      </>
                    ) : (
                      <>
                        <SolarIcon icon={UserPlusIcon} className="w-3 h-3" />
                        <span>{lang === 'bn' ? 'নতুন গ্রাহক' : 'New Client'}</span>
                      </>
                    )}
                  </button>
                </div>

                {!showAddNewCustomer ? (
                  <div className="space-y-2.5">
                    <div className="relative">
                      <SolarIcon icon={MagnifierIcon} className="absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                      <input
                        type="text"
                        placeholder={lang === 'bn' ? 'গ্রাহক খুঁজুন...' : 'Search client...'}
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-9 pr-10 py-2 rounded-full border border-slate-900/[0.08] dark:border-white/[0.08] surface-subcard text-slate-950 dark:text-white font-medium text-xs sm:text-sm focus:border-slate-900/30 dark:focus:border-white/30 focus:outline-none transition-colors"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('level3');
                            setSearchQuery('');
                          }}
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center rounded-full text-slate-400 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
                          title={lang === 'bn' ? 'খালি করুন' : 'Clear search'}
                          aria-label={lang === 'bn' ? 'খালি করুন' : 'Clear search'}
                        >
                          <SolarIcon icon={BackspaceIcon} className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="relative">
                      <div className="grid grid-cols-2 gap-2">
                        {(showAllCustomers ? filteredCustomers : filteredCustomers.slice(0, 6)).map(c => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              setPaymentQuickFillIntent(null);
                              setSelectedCustomerId(selectedCustomerId === c.id ? '' : c.id);
                            }}
                            className={`px-3 py-2.5 text-left rounded-2xl transition-colors text-xs truncate flex items-center justify-between cursor-pointer ${
                              selectedCustomerId === c.id
                                ? 'bg-slate-950 text-white border border-slate-950 font-medium dark:bg-white dark:text-slate-950 dark:border-white shadow-xs'
                                : 'surface-subcard border border-slate-900/[0.07] dark:border-white/[0.08] hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] text-slate-900 dark:text-white font-medium'
                            }`}
                          >
                            <span className="truncate flex items-center gap-2 min-w-0">
                              {c.photoUrl ? (
                                <span className="p-[1px] rounded-full contact-avatar-ring shrink-0">
                                  <img
                                    src={c.photoUrl}
                                    alt={c.name}
                                    className="w-5 h-5 rounded-full object-cover block"
                                    draggable={false}
                                  />
                                </span>
                              ) : c.accountType === 'credit_card' ? (
                                <SolarIcon icon={CardIcon} className="w-3.5 h-3.5 shrink-0 opacity-75" />
                              ) : null}
                              <span className="truncate">{c.name}</span>
                            </span>
                            {selectedCustomerId === c.id && <SolarIcon icon={CheckCircleIcon} className="w-3.5 h-3.5 shrink-0 ml-1" />}
                          </button>
                        ))}

                        {filteredCustomers.length === 0 && (
                          <div className="col-span-2 w-full text-center py-4 bg-slate-900/[0.02] dark:bg-white/[0.02] rounded-2xl border border-dashed border-slate-900/[0.2] dark:border-white/[0.2] text-slate-500 dark:text-slate-400 text-xs">
                            {lang === 'bn' ? 'কোনো গ্রাহক মেলেনি। উপরে "+ নতুন গ্রাহক" চাপুন।' : 'No matching client. Tap "+ New Client" above.'}
                          </div>
                        )}
                      </div>

                      {filteredCustomers.length > 6 && (
                        <div className="flex justify-end mt-2 pr-1">
                          <button
                            type="button"
                            onClick={() => setShowAllCustomers(!showAllCustomers)}
                            className="text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-colors flex items-center gap-1 cursor-pointer"
                          >
                            {showAllCustomers
                              ? (lang === 'bn' ? 'কম দেখুন' : 'Show less')
                              : (lang === 'bn' ? 'আরও দেখুন' : 'Show more')}
                            <SolarIcon icon={AltArrowDownIcon} className={`w-3.5 h-3.5 transition-transform ${showAllCustomers ? 'rotate-180' : ''}`} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="p-4 surface-subcard rounded-[22px] border border-slate-900/[0.08] dark:border-white/[0.09] space-y-3.5">
                    <div className="relative grid grid-cols-2 p-1 rounded-full bg-slate-900/[0.05] dark:bg-white/[0.05] border border-slate-900/[0.07] dark:border-white/[0.08]">
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full bg-slate-950 dark:bg-white shadow-sm will-change-transform transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                        style={{
                          transform: `translate3d(${newAccountType === 'credit_card' ? '100%' : '0%'}, 0, 0)`
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('tick');
                          setNewAccountType('standard');
                        }}
                        className={`relative z-10 py-1.5 px-3 rounded-full text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors duration-200 ${
                          newAccountType === 'standard'
                            ? 'text-white dark:text-slate-950'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                        }`}
                      >
                        <SolarIcon icon={UsersGroupRoundedIcon} className="w-3.5 h-3.5" />
                        <span className="truncate">{lang === 'bn' ? 'গ্রাহক খতিয়ান' : 'Customer Ledger'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('tick');
                          setNewAccountType('credit_card');
                        }}
                        className={`relative z-10 py-1.5 px-3 rounded-full text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors duration-200 ${
                          newAccountType === 'credit_card'
                            ? 'text-white dark:text-slate-950'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                        }`}
                      >
                        <SolarIcon icon={CardIcon} className="w-3.5 h-3.5" />
                        <span className="truncate">{lang === 'bn' ? 'ক্রেডিট কার্ড' : 'Credit Card'}</span>
                      </button>
                    </div>

                    <div className="space-y-1">
                      <label className={lang === 'bn' ? 'text-[11px] font-medium tracking-normal text-slate-500 dark:text-slate-400 block overflow-hidden' : 'micro-mono-label font-medium block overflow-hidden'}>
                        <AnimatePresence mode="wait" initial={false}>
                          <motion.span
                            key={newAccountType}
                            initial={{ opacity: 0, y: 3 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -3 }}
                            transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                            className="inline-block"
                          >
                            {newAccountType === 'credit_card'
                              ? (lang === 'bn' ? 'কার্ড / হিসাবের নাম' : 'Card / Account Name')
                              : t.customerName}
                          </motion.span>
                        </AnimatePresence>
                      </label>
                      <input
                        type="text"
                        placeholder={newAccountType === 'credit_card' ? 'e.g. City Bank Amex' : 'e.g. Wahid Zaman'}
                        value={customerNameInput}
                        onChange={(e) => setCustomerNameInput(e.target.value)}
                        onFocus={centerNativeInput}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            const phoneInput = e.currentTarget.form?.querySelector('input[type="tel"]') as HTMLInputElement | null;
                            if (phoneInput) phoneInput.focus();
                          }
                        }}
                        className="w-full px-3.5 py-2.5 border border-slate-900/[0.08] dark:border-white/[0.08] rounded-xl bg-white/60 dark:bg-white/[0.04] text-slate-950 dark:text-white text-sm outline-none font-medium transition-colors"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className={lang === 'bn' ? 'text-[11px] font-medium tracking-normal text-slate-500 dark:text-slate-400 block' : 'micro-mono-label font-medium block'}>{t.phoneNumber}</label>
                      <div className="flex gap-2">
                        <input
                          type="tel"
                          placeholder="e.g. 01712345678"
                          value={customerPhoneInput}
                          onChange={(e) => setCustomerPhoneInput(cleanBangladeshiPhone(e.target.value))}
                          onFocus={centerNativeInput}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              const amountInputEl = e.currentTarget.form?.querySelector('input[data-numpad="true"]') as HTMLInputElement | null;
                              if (amountInputEl) amountInputEl.focus();
                            }
                          }}
                          className="flex-1 px-3.5 py-2.5 border border-slate-900/[0.08] dark:border-white/[0.08] rounded-xl bg-white/60 dark:bg-white/[0.04] text-slate-950 dark:text-white text-sm outline-none font-mono font-medium"
                        />
                        <button
                          type="button"
                          onClick={handlePickContact}
                          className="px-3.5 bg-slate-900/[0.05] hover:bg-slate-900/[0.09] dark:bg-white/[0.07] dark:hover:bg-white/[0.12] text-slate-900 dark:text-white border border-slate-900/[0.08] dark:border-white/[0.08] rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-colors shrink-0 font-medium text-xs"
                          title={lang === 'bn' ? 'কন্টাক্ট নির্বাচন করুন' : 'Pick Contact'}
                        >
                          <SolarIcon icon={UserRoundedIcon} className="w-4 h-4" />
                          <span className="hidden sm:inline">{lang === 'bn' ? 'কন্টাক্ট' : 'Contacts'}</span>
                        </button>
                      </div>
                    </div>

                    <AnimatePresence>
                      {newAccountType === 'credit_card' && (
                        <motion.div
                          key="quick-entry-billing-day"
                          initial={{ opacity: 0, y: -8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -8 }}
                          className="flex items-center justify-between gap-2 pt-1"
                        >
                          <label className={`${lang === 'bn' ? 'text-[11px] font-medium tracking-normal text-slate-600 dark:text-slate-300' : 'micro-mono-label font-medium'} flex items-center gap-1.5`}>
                            <SolarIcon icon={CalendarIcon} className="w-3.5 h-3.5" />
                            <span>{lang === 'bn' ? 'বিলিং তারিখ (১-৩১)' : 'Statement Billing Day (1–31)'}</span>
                          </label>
                          <input
                            type="text"
                            inputMode={numpadNumericMode}
                            data-numpad="true"
                            data-integer-only="true"
                            placeholder={lang === 'bn' ? '১-৩১' : '1–31'}
                            value={newBillingDay}
                            onChange={(e) => {
                              const clean = e.target.value.replace(/[^0-9]/g, '');
                              if (!clean) {
                                setNewBillingDay('');
                                return;
                              }
                              setNewBillingDay(String(Math.min(31, Math.max(1, parseInt(clean, 10)))));
                            }}
                            className="w-20 px-2.5 py-1.5 text-center border border-slate-900/[0.08] dark:border-white/[0.08] rounded-xl bg-white/60 dark:bg-white/[0.04] text-slate-950 dark:text-white font-mono font-medium text-xs focus:outline-none"
                          />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )}
              </div>

              {/* 4. Live Tag & Native Icon Finder + Notes + Date */}
              <div className="space-y-4">
                <TagPickerBar
                  type={type}
                  selectedTag={selectedTag}
                  onSelectTag={(tag) => setSelectedTag(tag)}
                  selectedCustomIcon={selectedCustomIcon}
                  onSelectCustomIcon={(iconId) => setSelectedCustomIcon(iconId)}
                  description={description}
                  transactions={transactions}
                  lang={lang}
                />

                <div className="space-y-1.5">
                  <span className={lang === 'bn' ? 'text-[11px] font-medium tracking-normal text-slate-500 dark:text-slate-400 block' : 'micro-mono-label font-medium block'}>
                    {t.notes}
                  </span>
                  <input
                    type="text"
                    placeholder={selectedTag ? getTagDefaultDescription(selectedTag, lang, type) : t.notesPlaceholder}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    onFocus={centerNativeInput}
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-900/[0.08] dark:border-white/[0.08] surface-subcard text-slate-950 dark:text-white font-medium text-sm focus:border-slate-900/30 dark:focus:border-white/30 focus:outline-none transition-colors"
                  />
                </div>

                <TransactionDatePicker
                  value={txDateStr}
                  onChange={setTxDateStr}
                  lang={lang}
                />
              </div>
            </div>

            {/* Sticky Bottom Confirm */}
            <div className="px-5 sm:px-6 pt-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-5 border-t border-slate-900/[0.06] dark:border-white/[0.06] bg-white/92 dark:bg-[#111214]/92 shrink-0 space-y-2.5">
              {errorMsg && (
                <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-2xl text-rose-600 dark:text-rose-400 font-medium text-xs flex items-start gap-2">
                  <SolarIcon icon={DangerTriangleIcon} className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                ref={submitBtnRef}
                type="submit"
                disabled={isSubmitting}
                className={`group relative w-full py-3.5 px-12 rounded-full font-medium text-sm flex items-center justify-center transition-[background-color,box-shadow,transform,opacity] duration-200 cursor-pointer select-none touch-press bg-slate-950 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-950 shadow-[0_14px_28px_-12px_rgba(15,23,42,0.45)] dark:shadow-[0_14px_28px_-12px_rgba(255,255,255,0.22)] border border-slate-950 dark:border-white ${
                  isSubmitting ? 'opacity-70 cursor-not-allowed' : ''
                }`}
                id="save_transaction_btn"
              >
                <span
                  className={`absolute left-3 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                    type === 'due'
                      ? 'bg-rose-500/22 text-rose-400 dark:bg-rose-500/15 dark:text-rose-600'
                      : 'bg-emerald-500/22 text-emerald-400 dark:bg-emerald-500/15 dark:text-emerald-600'
                  }`}
                >
                  {isSubmitting ? (
                    <LoadingSpinner size="xs" />
                  ) : type === 'due' ? (
                    <SolarIcon icon={ArrowRightUpIcon} className="w-3.5 h-3.5" />
                  ) : (
                    <SolarIcon icon={ArrowLeftDownIcon} className="w-3.5 h-3.5" />
                  )}
                </span>

                <span className="font-display text-[13.5px] font-medium tracking-tight truncate text-center">
                  {isSubmitting
                    ? typeof navigator !== 'undefined' && navigator.onLine
                      ? t.saving
                      : t.speedyNotice
                    : type === 'due'
                    ? t.confirmGive
                    : t.confirmReceive}
                </span>
              </button>
            </div>
          </form>
      </div>

      {/* Duplicate Entry Warning Modal */}
      {duplicateTxWarning && (
        <ModalPortal lockScroll={false}>
          <div className="fixed inset-0 z-[130] flex items-end sm:items-center justify-center p-0 sm:p-4 no-select overflow-hidden">
            <div
              onClick={() => setDuplicateTxWarning(null)}
              className="absolute inset-0 bg-slate-950/30 dark:bg-black/42 animate-backdrop-blur"
            />
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-slide-up relative z-10 glass-modal w-full sm:max-w-sm rounded-t-[2rem] sm:rounded-3xl border p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-6 max-h-[90dvh] overflow-y-auto hide-scrollbar shadow-2xl"
            >
              <div className="flex justify-center pb-3 sm:hidden">
                <div className="w-10 h-1 rounded-full bg-slate-900/15 dark:bg-white/20 mx-auto" />
              </div>
            <div className="text-center mb-5">
              <div className="w-12 h-12 bg-amber-500/10 rounded-full flex items-center justify-center mx-auto mb-3">
                <SolarIcon icon={DangerTriangleIcon} className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              </div>
              <h3 className="font-display text-lg font-medium text-slate-950 dark:text-white mb-1.5">
                {t.duplicateWarningTitle}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {t.duplicateWarningDesc}
              </p>

              <div className="bg-slate-900/[0.03] dark:bg-white/[0.04] border border-slate-900/[0.07] dark:border-white/[0.08] rounded-2xl p-3.5 text-left space-y-2 mt-4">
                <div className="flex justify-between items-baseline">
                  <span className={lang === 'bn' ? 'text-[11px] font-medium tracking-normal text-slate-500 dark:text-slate-400' : 'micro-mono-label font-medium'}>{t.type}</span>
                  <span className={`text-[11px] font-medium ${
                    duplicateTxWarning.type === 'due'
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}>
                    {duplicateTxWarning.type === 'due' ? t.duePlus : t.paymentMinus}
                  </span>
                </div>
                <div className="flex justify-between items-baseline">
                  <span className={lang === 'bn' ? 'text-[11px] font-medium tracking-normal text-slate-500 dark:text-slate-400' : 'micro-mono-label font-medium'}>{t.amount}</span>
                  <span className={`text-sm font-medium tabular-nums font-mono ${
                    duplicateTxWarning.type === 'due' ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
                  }`}>
                    {currencySymbol} {formatNumber(duplicateTxWarning.amount, lang)}
                  </span>
                </div>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  if (setHighlightedTxId) {
                    setHighlightedTxId(duplicateTxWarning.id);
                  }
                  setDuplicateTxWarning(null);
                  if (onViewCustomer) {
                    onViewCustomer(selectedCustomerId, true);
                  } else {
                    onClose();
                  }
                }}
                className="w-full py-3 bg-slate-950 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-200 text-white dark:text-slate-950 font-medium rounded-full cursor-pointer text-xs transition-colors touch-press"
              >
                {t.viewExistingEntry}
              </button>
              <button
                type="button"
                onClick={async () => {
                  setHasShownDuplicateWarning(true);
                  setDuplicateTxWarning(null);
                  await executeSave(true);
                }}
                className="w-full py-3 bg-slate-900/[0.05] hover:bg-slate-900/[0.09] dark:bg-white/[0.07] dark:hover:bg-white/[0.12] text-slate-900 dark:text-white font-medium rounded-full cursor-pointer text-xs transition-colors"
              >
                {t.addAnyway}
              </button>
              <button
                type="button"
                onClick={() => {
                  setDuplicateTxWarning(null);
                }}
                className="w-full py-2.5 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white font-medium cursor-pointer transition-colors"
              >
                {t.cancel}
              </button>
            </div>
          </div>
          </div>
        </ModalPortal>
      )}

      {/* Modern Contact Phone Selector Modal */}
      {pendingContactChoice && (
        <ContactNumberPickerModal
          isOpen={true}
          contactName={pendingContactChoice.contactName}
          numbers={pendingContactChoice.numbers}
          onSelectNumber={(chosen) => {
            pendingContactChoice.onSelect(chosen);
            setPendingContactChoice(null);
          }}
          onClose={() => setPendingContactChoice(null)}
          lang={lang}
        />
      )}
      </div>
    </ModalPortal>
  );
}
