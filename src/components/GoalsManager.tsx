import React, { useState, useEffect, useRef } from 'react';
import { Customer, SavingGoal, GoalContribution, Reminder  } from '../types';
import {
  TargetIcon,
  AddCircleIcon,
  TrashBinMinimalisticIcon,
  CheckCircleIcon,
  AltArrowDownIcon,
  CardIcon,
  CloseCircleIcon,
  DangerCircleIcon,
  BillListIcon,
  DangerTriangleIcon,
  CalendarMarkIcon,
  RestartIcon,
  PercentIcon,
  CalculatorMinimalisticIcon,
  BellIcon,
  BellRingIcon,
  InfoCircleIcon,
  PenIcon,
  UserRoundedIcon,
  ArrowLeftDownIcon,
  ArrowRightUpIcon,
  MinusIcon,
  SproutIcon,
} from '@solar-icons/react/dynamic';
import { SolarIcon  } from './SolarIcon';
import { triggerHaptic  } from '../lib/haptics';
import { playSound } from '../lib/sounds';
import { translations, Language, formatNumber, formatIndianNumberString  } from '../lib/translations';
import { useCurrency, useNumberFormat  } from '../lib/currency';
import { toast  } from 'sonner';
import { StaggerReveal, SpotlightCard, CircularGauge  } from './MotionPrimitives';
import ModalPortal, { useModalScrollLock } from './ModalPortal';
import LoadingSpinner from './LoadingSpinner';
import { useNumpadInputMode  } from './CalculatorKeypad';
import {
  NativeTimePicker,
  NativeOptionPicker,
  NativeDayOfMonthPicker,
  NativeCustomerPicker
 } from './NativePickers';
import { useBackLayer } from '../lib/backNavigation';

interface GoalsManagerProps {
  goals: SavingGoal[];
  goalsSynced: boolean;
  customers: Customer[];
  createGoal: (
    title: string,
    targetAmount: number,
    frequency: 'daily' | 'weekly' | 'monthly' | 'flexible',
    installmentAmount?: number,
    type?: 'savings' | 'deposit',
    customerId?: string,
    customerName?: string,
    notes?: string,
    principalAmount?: number,
    interestRate?: number,
    interestAmount?: number,
    tenure?: number,
    isOpenEnded?: boolean
  ) => Promise<string | null>;
  addGoalContribution: (
    goalId: string,
    amount: number,
    note?: string,
    recordAsCustomerTransaction?: boolean,
    contributionType?: 'deposit' | 'withdrawal'
  ) => Promise<SavingGoal | null | void>;
  deleteGoal: (goalId: string) => Promise<void>;
  updateGoalStatus: (goalId: string, status: 'active' | 'completed' | 'cancelled') => Promise<void>;
  updateGoalTitle?: (goalId: string, newTitle: string) => Promise<void>;
  updateGoalNotes?: (goalId: string, newNotes: string) => Promise<void>;
  editGoalContribution?: (goalId: string, contributionId: string, newAmount: number, newNote: string) => Promise<void>;
  deleteGoalContribution?: (goalId: string, contributionId: string) => Promise<void>;
  reminders?: Reminder[];
  addReminder?: (
    customerId: string, 
    notes: string, 
    dueDate: Date,
    extra?: {
      type?: 'customer' | 'emi';
      goalId?: string;
      customerName?: string;
      emiDayOfMonth?: number;
      installmentAmount?: number;
    }
  ) => Promise<void>;
  deleteReminder?: (id: string) => Promise<void>;
  lang: Language;
}

// Helper to parse numeric string safely supporting Bengali numerals
const parseAmount = (val: string): number => {
  if (!val) return 0;
  const ascii = val.replace(/[০-৯]/g, d => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));
  const clean = ascii.replace(/[^0-9.]/g, '');
  const num = parseFloat(clean);
  return isNaN(num) ? 0 : num;
};

export default function GoalsManager({
  goals,
  goalsSynced,
  customers,
  createGoal,
  addGoalContribution,
  deleteGoal,
  updateGoalStatus,
  updateGoalTitle,
  updateGoalNotes,
  editGoalContribution,
  deleteGoalContribution,
  reminders = [],
  addReminder,
  deleteReminder,
  lang
}: GoalsManagerProps) {
  const t = translations[lang];
  const { symbol: currencySymbol } = useCurrency();
  useNumberFormat();
  const numpadDecimalMode = useNumpadInputMode('decimal');
  const numpadNumericMode = useNumpadInputMode('numeric');

  // Tab filter: 'active' or 'history'
  const [filterTab, setFilterTab] = useState<'active' | 'history'>('active');

  // Create Goal Modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [isOpenEndedSavings, setIsOpenEndedSavings] = useState<boolean>(false);
  const [goalTitle, setGoalTitle] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [goalType, setGoalType] = useState<'savings' | 'deposit'>('deposit');
  const goalSwitchTrackRef = useRef<HTMLDivElement>(null);
  const goalSwitchDragRef = useRef<{
    startX: number;
    startY: number;
    startPct: number;
    active: boolean;
    lastSide: 'deposit' | 'savings';
  } | null>(null);
  const suppressGoalSwitchClickRef = useRef(false);
  const [goalSwitchDragPct, setGoalSwitchDragPct] = useState<number | null>(null);
  const [frequency, setFrequency] = useState<'daily' | 'weekly' | 'monthly' | 'flexible'>('monthly');
  const [installmentAmount, setInstallmentAmount] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // 4. EMI Custom Setup: Tenure & Interest Rate
  const [tenure, setTenure] = useState<string>('6'); // Default 6 months tenure
  const [hasInterest, setHasInterest] = useState<boolean>(false);
  const [interestRate, setInterestRate] = useState<string>('10'); // Default 10% annual/fee

  // Selected Goal Details Modal state
  const [selectedGoal, setSelectedGoal] = useState<SavingGoal | null>(null);
  const [showInstallmentForm, setShowInstallmentForm] = useState(false);
  const [contributionActionType, setContributionActionType] = useState<'deposit' | 'withdrawal'>('deposit');
  const [isEmiBreakdownOpen, setIsEmiBreakdownOpen] = useState(false);
  const [installmentInput, setInstallmentInput] = useState('');
  const [installmentNote, setInstallmentNote] = useState('');
  const [syncToLedger, setSyncToLedger] = useState(true);

  // 1 & 2. Custom Confirmation Popups (Learned from Move Customer to Trash and Restore)
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showReactivateConfirm, setShowReactivateConfirm] = useState(false);

  // EMI Notification Reminder Modal State
  const [emiReminderGoal, setEmiReminderGoal] = useState<SavingGoal | null>(null);
  const [emiDueDay, setEmiDueDay] = useState<number>(5);
  const [emiAlertTime, setEmiAlertTime] = useState<string>('09:00');
  const [isSavingEmiReminder, setIsSavingEmiReminder] = useState(false);

  const emiDayOptions = React.useMemo(
    () =>
      Array.from({ length: 31 }, (_, i) => i + 1).map((day) => ({
        value: day,
        label: lang === 'bn' ? `প্রতি মাসের ${formatNumber(day, 'bn')} তারিখ` : `Day ${day} of every month`,
        compactLabel: formatNumber(day, lang),
      })),
    [lang]
  );

  // Goal Title Editing (Popup Modal)
  const [isEditingGoalTitle, setIsEditingGoalTitle] = useState(false);
  const [editedGoalTitle, setEditedGoalTitle] = useState('');
  const [isSavingGoalTitle, setIsSavingGoalTitle] = useState(false);
  const renameInputRef = useRef<HTMLInputElement>(null);
  const installmentInputRef = useRef<HTMLInputElement>(null);
  const createGoalScrollRef = useRef<HTMLDivElement>(null);

  const centerNativeInput = (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const input = e.currentTarget;
    const container = createGoalScrollRef.current;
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

  // Goal Description / Notes Editing inside Goal Detail Popup
  const [isEditingGoalNotes, setIsEditingGoalNotes] = useState(false);
  const [editedGoalNotes, setEditedGoalNotes] = useState('');
  const [isSavingGoalNotes, setIsSavingGoalNotes] = useState(false);

  // Contribution Ledger Edit / Delete
  const [editingContribution, setEditingContribution] = useState<GoalContribution | null>(null);
  const [editContribAmount, setEditContribAmount] = useState('');
  const [editContribNote, setEditContribNote] = useState('');
  const [isSavingEditContrib, setIsSavingEditContrib] = useState(false);

  const [deletingContribution, setDeletingContribution] = useState<GoalContribution | null>(null);
  const [isDeletingContrib, setIsDeletingContrib] = useState(false);

  const openGoalDetail = (goal: SavingGoal) => {
    triggerHaptic('single');
    setIsEditingGoalNotes(false);
    setSelectedGoal({ ...goal });
  };

  const closeGoalDetail = () => {
    setIsEditingGoalTitle(false);
    setIsEditingGoalNotes(false);
    setEditingContribution(null);
    setDeletingContribution(null);
    setEmiReminderGoal(null);
    setShowCancelConfirm(false);
    setShowDeleteConfirm(false);
    setShowReactivateConfirm(false);
    setSelectedGoal(null);
  };

  const openRenameGoal = () => {
    if (!selectedGoal) return;
    triggerHaptic('single');
    setEditedGoalTitle(selectedGoal.title);
    setIsEditingGoalTitle(true);
  };

  const closeRenameGoal = () => {
    setIsEditingGoalTitle(false);
  };

  const openCreateGoalModal = () => {
    triggerHaptic('single');
    setShowCreateModal(true);
  };

  const closeCreateGoalModal = () => {
    setShowCreateModal(false);
  };

  const openEditContributionModal = (c: GoalContribution) => {
    triggerHaptic('single');
    setEditingContribution(c);
    setEditContribAmount(c.amount.toString());
    setEditContribNote(c.note || '');
  };

  const closeEditContributionModal = () => {
    setEditingContribution(null);
  };

  const openDeleteContributionModal = (c: GoalContribution) => {
    triggerHaptic('single');
    setDeletingContribution(c);
  };

  const closeDeleteContributionModal = () => {
    setDeletingContribution(null);
  };

  const openEmiReminderModal = (goal: SavingGoal) => {
    triggerHaptic('single');
    setEmiReminderGoal(goal);
    const existing = reminders.find(r => r.goalId === goal.id && r.active);
    if (existing?.emiDayOfMonth) {
      setEmiDueDay(existing.emiDayOfMonth);
    }
    if (existing?.dueDate) {
      const d = new Date(existing.dueDate);
      const hh = String(d.getHours()).padStart(2, '0');
      const mm = String(d.getMinutes()).padStart(2, '0');
      setEmiAlertTime(`${hh}:${mm}`);
    }
  };

  const closeEmiReminderModal = () => {
    setEmiReminderGoal(null);
  };

  const openDeleteGoalConfirm = () => {
    triggerHaptic('single');
    setShowDeleteConfirm(true);
  };

  const closeDeleteGoalConfirm = () => {
    setShowDeleteConfirm(false);
  };

  const openCancelGoalConfirm = () => {
    triggerHaptic('single');
    setShowCancelConfirm(true);
  };

  const closeCancelGoalConfirm = () => {
    setShowCancelConfirm(false);
  };

  const openReactivateGoalConfirm = () => {
    triggerHaptic('single');
    setShowReactivateConfirm(true);
  };

  const closeReactivateGoalConfirm = () => {
    setShowReactivateConfirm(false);
  };

  // Strict single-layer LIFO back-gesture unwinding for all reserve modals & nested sub-popups
  useBackLayer(showCreateModal, closeCreateGoalModal, 'goal-create');
  useBackLayer(Boolean(selectedGoal), closeGoalDetail, 'goal-detail');
  useBackLayer(Boolean(emiReminderGoal), closeEmiReminderModal, 'goal-emi-reminder');
  useBackLayer(isEditingGoalTitle, closeRenameGoal, 'goal-rename');
  useBackLayer(Boolean(editingContribution), closeEditContributionModal, 'goal-edit-contrib');
  useBackLayer(Boolean(deletingContribution), closeDeleteContributionModal, 'goal-delete-contrib');
  useBackLayer(showCancelConfirm, closeCancelGoalConfirm, 'goal-cancel-confirm');
  useBackLayer(showDeleteConfirm, closeDeleteGoalConfirm, 'goal-delete-confirm');
  useBackLayer(showReactivateConfirm, closeReactivateGoalConfirm, 'goal-reactivate-confirm');

  // Body scroll lock while any GoalsManager popup is open
  useModalScrollLock(
    showCreateModal ||
    !!selectedGoal ||
    !!emiReminderGoal ||
    showCancelConfirm ||
    showDeleteConfirm ||
    showReactivateConfirm ||
    isEditingGoalTitle ||
    !!editingContribution ||
    !!deletingContribution
  );

  // Escape key dismissal prioritizing topmost nested modal
  useEffect(() => {
    const anyModalOpen =
      showCreateModal ||
      !!selectedGoal ||
      !!emiReminderGoal ||
      showCancelConfirm ||
      showDeleteConfirm ||
      showReactivateConfirm ||
      isEditingGoalTitle ||
      !!editingContribution ||
      !!deletingContribution;
    if (!anyModalOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (showDeleteConfirm) {
        closeDeleteGoalConfirm();
      } else if (showCancelConfirm) {
        closeCancelGoalConfirm();
      } else if (showReactivateConfirm) {
        closeReactivateGoalConfirm();
      } else if (emiReminderGoal) {
        closeEmiReminderModal();
      } else if (deletingContribution) {
        closeDeleteContributionModal();
      } else if (editingContribution) {
        closeEditContributionModal();
      } else if (isEditingGoalTitle) {
        closeRenameGoal();
      } else if (selectedGoal) {
        closeGoalDetail();
      } else if (showCreateModal) {
        closeCreateGoalModal();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    showCreateModal,
    selectedGoal,
    emiReminderGoal,
    showCancelConfirm,
    showDeleteConfirm,
    showReactivateConfirm,
    isEditingGoalTitle,
    editingContribution,
    deletingContribution
  ]);

  // Sync selectedGoal when goals list is updated
  useEffect(() => {
    if (selectedGoal) {
      const fresh = goals.find(g => g.id === selectedGoal.id);
      if (fresh) {
        setSelectedGoal(fresh);
      }
    }
  }, [goals]);

  // Automatically place cursor in amount input when Add Contribution / Deposit / Withdraw is pressed
  useEffect(() => {
    if (showInstallmentForm) {
      const focusInput = () => {
        if (installmentInputRef.current) {
          installmentInputRef.current.focus();
        }
      };
      focusInput();
      const rafId = requestAnimationFrame(focusInput);
      return () => cancelAnimationFrame(rafId);
    }
  }, [showInstallmentForm, contributionActionType]);

  const handleSaveGoalTitle = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedGoal || !updateGoalTitle) return;
    const trimmed = editedGoalTitle.trim();
    if (!trimmed) {
      toast.error(lang === 'bn' ? 'লক্ষ্যের শিরোনাম ফাঁকা রাখা যাবে না' : 'Goal title cannot be empty');
      return;
    }
    setIsSavingGoalTitle(true);
    try {
      await updateGoalTitle(selectedGoal.id, trimmed);
      setSelectedGoal(prev => prev ? { ...prev, title: trimmed } : null);
      closeRenameGoal();
      triggerHaptic('single');
    } catch (err) {
      console.error(err);
      toast.error(lang === 'bn' ? 'শিরোনাম আপডেট করতে ব্যর্থ হয়েছে' : 'Failed to update goal title');
    } finally {
      setIsSavingGoalTitle(false);
    }
  };

  const handleSaveGoalNotes = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedGoal || !updateGoalNotes) return;
    const trimmed = editedGoalNotes.trim();
    setIsSavingGoalNotes(true);
    try {
      await updateGoalNotes(selectedGoal.id, trimmed);
      setSelectedGoal(prev => prev ? { ...prev, notes: trimmed || undefined } : null);
      setIsEditingGoalNotes(false);
      triggerHaptic('single');
    } catch (err) {
      console.error(err);
      toast.error(lang === 'bn' ? 'নোট আপডেট করতে ব্যর্থ হয়েছে' : 'Failed to update notes');
    } finally {
      setIsSavingGoalNotes(false);
    }
  };

  const handleSaveEditContribution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGoal || !editingContribution || !editGoalContribution) return;
    const parsedAmount = parseAmount(editContribAmount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      toast.error(lang === 'bn' ? 'সঠিক পরিমাণ লিখুন' : 'Please enter a valid amount');
      return;
    }
    setIsSavingEditContrib(true);
    try {
      const contribId = editingContribution.id || editingContribution.date;
      await editGoalContribution(selectedGoal.id, contribId, parsedAmount, editContribNote);
      closeEditContributionModal();
      triggerHaptic('single');
    } catch (err) {
      console.error(err);
      toast.error(lang === 'bn' ? 'আপডেট করতে ব্যর্থ হয়েছে' : 'Failed to update contribution');
    } finally {
      setIsSavingEditContrib(false);
    }
  };

  const handleConfirmDeleteContribution = async () => {
    if (!selectedGoal || !deletingContribution || !deleteGoalContribution) return;
    setIsDeletingContrib(true);
    try {
      const contribId = deletingContribution.id || deletingContribution.date;
      await deleteGoalContribution(selectedGoal.id, contribId);
      closeDeleteContributionModal();
      triggerHaptic('single');
    } catch (err) {
      console.error(err);
      toast.error(lang === 'bn' ? 'মুছে ফেলতে ব্যর্থ হয়েছে' : 'Failed to delete contribution');
    } finally {
      setIsDeletingContrib(false);
    }
  };

  const handleSaveEmiReminder = async () => {
    if (!emiReminderGoal || !addReminder) return;
    setIsSavingEmiReminder(true);
    try {
      // If an existing reminder exists for this goal, delete it first
      const existing = reminders.find(r => r.goalId === emiReminderGoal.id);
      if (existing && deleteReminder) {
        await deleteReminder(existing.id);
      }

      const now = new Date();
      const year = now.getFullYear();
      const month = now.getMonth();
      const day = Math.min(31, Math.max(1, Number(emiDueDay)));
      
      let targetMonth = month;
      let targetYear = year;
      if (now.getDate() > day) {
        targetMonth = month + 1;
        if (targetMonth > 11) {
          targetMonth = 0;
          targetYear++;
        }
      }
      const [hours, minutes] = emiAlertTime.split(':').map(Number);
      const dueDate = new Date(targetYear, targetMonth, day, hours || 9, minutes || 0, 0);

      await addReminder(
        emiReminderGoal.customerId || '',
        lang === 'bn' 
          ? `${emiReminderGoal.title} - মাসিক কিস্তি পরিশোধের সময় এসেছে` 
          : `${emiReminderGoal.title} - Monthly Installment Due`,
        dueDate,
        {
          type: 'emi',
          goalId: emiReminderGoal.id,
          customerName: emiReminderGoal.title,
          emiDayOfMonth: day,
          installmentAmount: emiReminderGoal.installmentAmount || emiReminderGoal.targetAmount
        }
      );

      if (typeof window !== 'undefined' && 'Notification' in window) {
        if (Notification.permission !== 'granted' && Notification.permission !== 'denied') {
          Notification.requestPermission();
        }
      }

      triggerHaptic('double');
      toast.success(
        lang === 'bn' 
          ? `মাসিক কিস্তির অ্যালার্ট সক্রিয় করা হয়েছে (প্রতি মাসের ${formatNumber(day, 'bn')} তারিখ)` 
          : `EMI reminder set for day ${day} of every month!`
      );
      closeEmiReminderModal();
    } catch (err) {
      toast.error(lang === 'bn' ? 'রিমাইন্ডার সংরক্ষণ করা যায়নি।' : 'Failed to save reminder.');
    } finally {
      setIsSavingEmiReminder(false);
    }
  };

  const handleRemoveEmiReminder = async () => {
    if (!emiReminderGoal || !deleteReminder) return;
    const existing = reminders.find(r => r.goalId === emiReminderGoal.id);
    if (existing) {
      await deleteReminder(existing.id);
      triggerHaptic('single');
      toast.info(lang === 'bn' ? 'কিস্তির অ্যালার্ট বন্ধ করা হয়েছে' : 'EMI reminder turned off');
    }
    closeEmiReminderModal();
  };

  useEffect(() => {
    setIsEmiBreakdownOpen(false);
  }, [selectedGoal?.id]);

  // Computed lists
  const activeGoals = goals.filter(g => g.status === 'active');
  const historyGoals = goals.filter(g => g.status !== 'active');
  const visibleGoals = filterTab === 'active' ? activeGoals : historyGoals;

  const handleAmountChange = (val: string, setter: (s: string) => void) => {
    const ascii = val.replace(/[০-৯]/g, d => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));
    const clean = ascii.replace(/[^0-9.]/g, '');
    const dots = clean.split('.');
    let sanitized = clean;
    if (dots.length > 2) {
      sanitized = dots[0] + '.' + dots.slice(1).join('');
    }
    setter(formatIndianNumberString(sanitized));
  };

  // 4. Auto-calculate EMI installment when principal, tenure, frequency, or interest changes
  useEffect(() => {
    if (goalType !== 'deposit' || frequency === 'flexible') return;
    const P = parseAmount(targetAmount);
    const N = parseInt(tenure) || 0;
    if (P > 0 && N > 0) {
      let interestAmt = 0;
      if (hasInterest) {
        const r = parseFloat(interestRate) || 0;
        const years = frequency === 'monthly' ? N / 12 : frequency === 'weekly' ? N / 52 : N / 360;
        interestAmt = Math.round(P * (r / 100) * years);
      }
      const totalPayable = P + interestAmt;
      const emi = Math.ceil(totalPayable / N);
      setInstallmentAmount(formatIndianNumberString(String(emi)));
    }
  }, [targetAmount, tenure, frequency, hasInterest, interestRate, goalType]);

  // Quick helper to compute EMI calculation preview
  const emiPreview = React.useMemo(() => {
    if (goalType !== 'deposit') return null;
    const P = parseAmount(targetAmount);
    const N = parseInt(tenure) || 0;
    if (P <= 0 || N <= 0 || frequency === 'flexible') return null;
    let interestAmt = 0;
    if (hasInterest) {
      const r = parseFloat(interestRate) || 0;
      const years = frequency === 'monthly' ? N / 12 : frequency === 'weekly' ? N / 52 : N / 360;
      interestAmt = Math.round(P * (r / 100) * years);
    }
    const total = P + interestAmt;
    const emi = Math.ceil(total / N);
    return { principal: P, interest: interestAmt, total, emi, count: N };
  }, [targetAmount, tenure, frequency, hasInterest, interestRate, goalType]);

  // Helper to extract EMI specs from selectedGoal (or parse fallback from notes if legacy)
  const selectedGoalEmiDetails = React.useMemo(() => {
    if (!selectedGoal) return null;
    let principal = selectedGoal.principalAmount;
    let interestRate = selectedGoal.interestRate;
    let interestAmount = selectedGoal.interestAmount;
    let tenure = selectedGoal.tenure;

    // Fallback parser if fields not stored directly but present in legacy notes
    if (selectedGoal.notes && (!principal || !tenure)) {
      const pMatch = selectedGoal.notes.match(/Principal:\s*[৳Tk.]*\s*([0-9,]+)/i);
      if (pMatch && !principal) principal = parseAmount(pMatch[1]);

      const feeMatch = selectedGoal.notes.match(/Fee:\s*[৳Tk.]*\s*([0-9,]+)/i);
      if (feeMatch && interestAmount === undefined) interestAmount = parseAmount(feeMatch[1]);

      const rateMatch = selectedGoal.notes.match(/\((\d+(?:\.\d+)?)\s*%\)/);
      if (rateMatch && interestRate === undefined) interestRate = parseFloat(rateMatch[1]);

      const tenureMatch = selectedGoal.notes.match(/EMI:\s*(\d+)/i);
      if (tenureMatch && !tenure) tenure = parseInt(tenureMatch[1], 10);
    }

    if (!principal && selectedGoal.type === 'deposit') {
      principal = Math.max(0, selectedGoal.targetAmount - (interestAmount || 0));
    }

    const hasEmiInfo = selectedGoal.type === 'deposit' || principal !== undefined || tenure !== undefined;
    if (!hasEmiInfo) return null;

    const tenureUnit = selectedGoal.frequency === 'monthly' 
      ? (lang === 'bn' ? 'মাস' : 'Months') 
      : selectedGoal.frequency === 'weekly' 
        ? (lang === 'bn' ? 'সপ্তাহ' : 'Weeks') 
        : (lang === 'bn' ? 'দিন' : 'Days');

    const cleanNotes = selectedGoal.notes 
      ? selectedGoal.notes.replace(/\s*•?\s*EMI:\s*\d+.*$/i, '').replace(/^EMI:\s*\d+.*$/i, '').trim() 
      : '';

    return {
      principal: principal || selectedGoal.targetAmount,
      interestRate,
      interestAmount: interestAmount || 0,
      tenure,
      tenureUnit,
      cleanNotes
    };
  }, [selectedGoal, lang]);

  // Clean user-entered notes for selectedGoal (empty if user didn't fill it)
  const cleanSelectedGoalNotes = React.useMemo(() => {
    if (!selectedGoal?.notes) return '';
    return selectedGoal.notes
      .replace(/\s*•?\s*EMI:\s*\d+.*$/i, '')
      .replace(/^EMI:\s*\d+.*$/i, '')
      .trim();
  }, [selectedGoal?.notes]);

  const handleCreateGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    triggerHaptic('single');

    if (!goalTitle.trim()) {
      setFormError(lang === 'bn' ? 'লক্ষ্যের শিরোনাম লিখুন' : 'Please enter a goal title');
      return;
    }

    const isPiggyBank = goalType === 'savings' && isOpenEndedSavings;
    const effectiveGoalType = goalType;
    const effectiveIsOpenEnded = isPiggyBank;

    const principalVal = isPiggyBank ? 0 : parseAmount(targetAmount);
    if (!isPiggyBank && (!principalVal || principalVal <= 0)) {
      setFormError(lang === 'bn' ? 'টার্গেট পরিমাণ সঠিক নয়' : 'Please enter a valid target amount');
      return;
    }

    // Determine target amount (with interest if applicable)
    let finalTargetVal = isPiggyBank ? 0 : (principalVal || 0);
    const finalNote = notes.trim();

    if (effectiveGoalType === 'deposit' && frequency !== 'flexible') {
      const N = parseInt(tenure) || 0;
      if (N <= 0) {
        setFormError(lang === 'bn' ? 'কিস্তির মেয়াদ সঠিক নয়' : 'Please enter a valid tenure');
        return;
      }
      if (hasInterest) {
        const r = parseFloat(interestRate) || 0;
        const years = frequency === 'monthly' ? N / 12 : frequency === 'weekly' ? N / 52 : N / 360;
        const interestAmt = Math.round(principalVal * (r / 100) * years);
        finalTargetVal = principalVal + interestAmt;
      }
    }

    const instVal = installmentAmount ? parseAmount(installmentAmount) : undefined;
    if (!isPiggyBank && instVal !== undefined && instVal <= 0) {
      setFormError(lang === 'bn' ? 'কিস্তির পরিমাণ সঠিক নয়' : 'Please enter a valid installment amount');
      return;
    }
    if (!isPiggyBank && instVal !== undefined && finalTargetVal > 0 && instVal > finalTargetVal) {
      setFormError(lang === 'bn' ? 'কিস্তির পরিমাণ মোট লক্ষ্যের চেয়ে বেশি হতে পারে না' : 'Installment cannot be greater than target amount');
      return;
    }

    setIsSubmitting(true);

    const linkedCust = customers.find(c => c.id === selectedCustomerId);
    const tenureNum = parseInt(tenure) || 0;
    const interestAmt = (effectiveGoalType === 'deposit' && hasInterest)
      ? Math.round(principalVal * ((parseFloat(interestRate) || 0) / 100) * (frequency === 'monthly' ? tenureNum / 12 : frequency === 'weekly' ? tenureNum / 52 : tenureNum / 360))
      : 0;

    try {
      const res = await createGoal(
        goalTitle.trim(),
        finalTargetVal,
        isPiggyBank ? 'flexible' : frequency,
        isPiggyBank ? undefined : instVal,
        effectiveGoalType,
        selectedCustomerId || undefined,
        linkedCust?.name,
        finalNote || undefined,
        effectiveGoalType === 'deposit' ? principalVal : undefined,
        effectiveGoalType === 'deposit' && hasInterest ? parseFloat(interestRate) : undefined,
        effectiveGoalType === 'deposit' && hasInterest ? interestAmt : 0,
        effectiveGoalType === 'deposit' && frequency !== 'flexible' ? tenureNum : undefined,
        effectiveIsOpenEnded
      );

      if (res) {
        setGoalTitle('');
        setTargetAmount('');
        setIsOpenEndedSavings(false);
        setGoalType('deposit');
        setFrequency('monthly');
        setInstallmentAmount('');
        setTenure('6');
        setHasInterest(false);
        setInterestRate('10');
        setSelectedCustomerId('');
        setNotes('');
        closeCreateGoalModal();
        toast.success(
          isPiggyBank 
            ? (lang === 'bn' ? 'উন্মুক্ত সঞ্চয় সফলভাবে তৈরি হয়েছে' : 'Flexible Savings created successfully')
            : (lang === 'bn' ? 'নতুন লক্ষ্য সফলভাবে তৈরি হয়েছে' : 'Goal created successfully')
        );
      }
    } catch (err) {
      setFormError(lang === 'bn' ? 'লক্ষ্য তৈরি করা যায়নি' : 'Failed to create goal');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddContribution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGoal) return;
    triggerHaptic('double');

    const amt = parseAmount(installmentInput);
    if (!amt || amt <= 0) return;

    if (contributionActionType === 'withdrawal') {
      const curBalance = Number(selectedGoal.savedAmount) || 0;
      if (amt > curBalance) {
        toast.error(
          lang === 'bn' 
            ? `উত্তোলনের পরিমাণ বর্তমান জমার (${currencySymbol}${formatNumber(curBalance, 'bn')}) চেয়ে বেশি হতে পারে না` 
            : `Withdrawal amount cannot exceed current balance (${currencySymbol}${formatNumber(curBalance, 'en')})`
        );
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const updated = await addGoalContribution(
        selectedGoal.id,
        amt,
        installmentNote,
        syncToLedger,
        contributionActionType
      );
      
      let newSavedAmount = Number(selectedGoal.savedAmount) || 0;
      if (contributionActionType === 'withdrawal') {
        newSavedAmount = Math.max(0, newSavedAmount - amt);
      } else {
        newSavedAmount = newSavedAmount + amt;
      }

      const isCompleted = (!selectedGoal.isOpenEnded && (Number(selectedGoal.targetAmount) || 0) > 0)
        ? newSavedAmount >= (Number(selectedGoal.targetAmount) || 0)
        : false;
      const newStatus = isCompleted ? 'completed' : selectedGoal.status;

      const fallbackUpdated: SavingGoal = (updated as SavingGoal) || {
        ...selectedGoal,
        savedAmount: newSavedAmount,
        status: newStatus,
        contributions: [
          ...(selectedGoal.contributions || []),
          {
            id: 'temp-' + Date.now(),
            amount: amt,
            date: new Date().toISOString(),
            note: installmentNote.trim(),
            type: contributionActionType
          }
        ]
      };

      setSelectedGoal(fallbackUpdated);
      setInstallmentInput('');
      setInstallmentNote('');
      setShowInstallmentForm(false);
      
      if (contributionActionType === 'withdrawal') {
        toast.success(lang === 'bn' ? 'টাকা সফলভাবে উত্তোলন করা হয়েছে' : 'Withdrawal recorded successfully');
      } else if (isCompleted) {
        toast.success(lang === 'bn' ? 'অভিনন্দন! রিজার্ভ সম্পূর্ণ হয়েছে' : 'Congratulations! Reserve fully funded');
      } else {
        toast.success(lang === 'bn' ? 'টাকা সফলভাবে জমা হয়েছে' : 'Contribution recorded successfully');
      }
    } catch (err) {
      console.warn("Failed to record contribution", err);
      toast.error(lang === 'bn' ? 'লেনদেন সম্পন্ন করা সম্ভব হয়নি' : 'Failed to record transaction');
    } finally {
      setIsSubmitting(false);
    }
  };

  const openDeleteConfirmModal = () => {
    openDeleteGoalConfirm();
  };

  const glassLabelCls = lang === 'bn'
    ? 'text-[11px] font-medium tracking-normal text-slate-500 dark:text-slate-400 block mb-1'
    : 'micro-mono-label text-slate-500 dark:text-slate-400 block mb-1';

  const glassFieldCls =
    'w-full px-3.5 py-2.5 rounded-2xl border border-slate-900/[0.08] dark:border-white/[0.08] bg-slate-900/[0.03] dark:bg-white/[0.04] text-slate-950 dark:text-white outline-none transition-colors';

  return (
    <div className="space-y-6 no-select">
      {/* Open Editorial Header */}
      <section className="pt-1 flex items-end justify-between gap-3">
        <div>
          <span className={glassLabelCls}>
            {lang === 'bn' ? 'সঞ্চয় ও কিস্তি পরিকল্পনা' : 'Savings & Installments'}
          </span>
          <h2 className="font-display text-2xl sm:text-3xl font-light text-slate-950 dark:text-white tracking-tight leading-tight flex items-baseline gap-2.5">
            <span>{t.goalsHeaderTitle}</span>
            <span className="text-xs font-mono font-medium text-slate-500 dark:text-slate-400">
              {formatNumber(goals.length, lang)}
            </span>
          </h2>
        </div>

        <button
          onClick={openCreateGoalModal}
          className="px-4 py-2.5 bg-slate-950 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-200 text-white dark:text-slate-950 font-medium rounded-full flex items-center justify-center gap-1.5 transition-colors cursor-pointer text-xs shrink-0 touch-press shadow-sm"
          id="create_goal_btn"
        >
          <SolarIcon icon={AddCircleIcon} className="w-3.5 h-3.5" />
          <span>{t.createGoal}</span>
        </button>
      </section>

      {/* Sliding Segmented Pill Tabs (Pure GPU translate3d — zero layout projection overhead) */}
      <div className="surface-subcard relative grid grid-cols-2 p-1 rounded-full border border-slate-900/[0.06] dark:border-white/[0.08]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1 bottom-1 left-1 rounded-full bg-slate-950 dark:bg-white border-2 border-slate-950 dark:border-white shadow-xs will-change-transform"
          style={{
            width: 'calc((100% - 8px) / 2)',
            transform: filterTab === 'active' ? 'translate3d(0%, 0, 0)' : 'translate3d(100%, 0, 0)',
            transition: 'transform 240ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        />
        <button
          onClick={() => { triggerHaptic('single'); setFilterTab('active'); }}
          className={`relative z-10 py-2 text-center text-xs font-medium rounded-full transition-colors cursor-pointer ${
            filterTab === 'active'
              ? 'text-white dark:text-slate-950'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
          }`}
        >
          <span>
            {lang === 'bn' ? 'চলমান পরিকল্পনা' : 'Active'} ({formatNumber(activeGoals.length, lang)})
          </span>
        </button>
        <button
          onClick={() => { triggerHaptic('single'); setFilterTab('history'); }}
          className={`relative z-10 py-2 text-center text-xs font-medium rounded-full transition-colors cursor-pointer ${
            filterTab === 'history'
              ? 'text-white dark:text-slate-950'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
          }`}
        >
          <span>
            {lang === 'bn' ? 'আর্কাইভ খতিয়ান' : 'History'} ({formatNumber(historyGoals.length, lang)})
          </span>
        </button>
      </div>

      {/* Goals Bento Grid */}
      {visibleGoals.length === 0 ? (
        <div
          key={`goals-empty-${filterTab}`}
          className="surface-glass border rounded-[28px] p-8 sm:p-10 text-center text-slate-500 dark:text-slate-400 flex flex-col items-center justify-center gap-2.5"
        >
          <div className="w-12 h-12 rounded-full bg-slate-900/[0.04] dark:bg-white/[0.06] flex items-center justify-center">
            <SolarIcon icon={TargetIcon} className="w-5 h-5" />
          </div>
          <p className="font-medium text-sm text-slate-950 dark:text-white">{t.noGoals}</p>
          <p className="text-xs max-w-xs">{lang === 'bn' ? 'ইএমআই বা সঞ্চয় লক্ষ্য তৈরি করতে উপরের বাটনে চাপ দিন।' : 'Create EMI installment plans or savings targets using the button above.'}</p>
        </div>
      ) : (
        <div
          key={`goals-grid-${filterTab}`}
          className="grid grid-cols-1 md:grid-cols-2 gap-3.5"
        >
          {visibleGoals.map((goal, idx) => {
            const percent = Math.min(100, Math.round(((goal.savedAmount || 0) / (goal.targetAmount || 1)) * 100));
            const isSavings = goal.type === 'savings';
            const isFlexible = goal.isOpenEnded && (!goal.targetAmount || goal.targetAmount === 0);
            const ringColor = goal.status === 'completed'
              ? '#059669'
              : isSavings
                ? 'var(--accent-color)'
                : '#E11D48';

            const cardNode = (
                <SpotlightCard
                  role="button"
                  tabIndex={0}
                  onClick={() => openGoalDetail(goal)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      openGoalDetail(goal);
                    }
                  }}
                  className="surface-glass-interactive border p-4 sm:p-5 rounded-[26px] overflow-hidden cursor-pointer relative group flex flex-col justify-between min-h-[152px] touch-press select-none focus:outline-none h-full"
                >
                  <div className="relative z-10 flex items-start justify-between gap-3.5">
                    <div className="flex items-start gap-3.5 min-w-0 flex-1">
                      {/* Circular Progress Ring */}
                      <div className="relative shrink-0 flex items-center justify-center">
                        <CircularGauge
                          percent={isFlexible ? 100 : percent}
                          size={52}
                          strokeWidth={4.5}
                          strokeColor={ringColor}
                        />
                        <span className="absolute text-[10px] font-mono font-medium text-slate-950 dark:text-white tabular-nums">
                          {isFlexible ? (
                            <SolarIcon icon={SproutIcon} className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            `${percent}%`
                          )}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <h3 className="font-display text-base font-medium text-slate-950 dark:text-white truncate">
                            {goal.title}
                          </h3>
                        </div>

                        <p className={`text-[11px] font-medium mt-0.5 truncate ${
                          goal.isOpenEnded
                            ? 'text-teal-600 dark:text-teal-400'
                            : isSavings
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                        }`}>
                          {goal.isOpenEnded
                            ? (lang === 'bn' ? 'উন্মুক্ত সঞ্চয়' : 'Flexible Savings')
                            : (isSavings ? t.savings : t.deposit)}
                          {' · '}
                          <span className="text-slate-500 dark:text-slate-400">
                            {goal.installmentAmount ? `${currencySymbol}${formatNumber(goal.installmentAmount, lang)} ` : ''}
                            {goal.frequency === 'daily' && t.daily}
                            {goal.frequency === 'weekly' && t.weekly}
                            {goal.frequency === 'monthly' && t.monthly}
                            {goal.frequency === 'flexible' && t.flexible}
                          </span>
                        </p>

                        {goal.customerName && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1 mt-1 truncate">
                            <SolarIcon icon={UserRoundedIcon} className="w-3 h-3 shrink-0" />
                            <span className="truncate">{goal.customerName}</span>
                          </p>
                        )}
                      </div>
                    </div>

                    {goal.status === 'active' && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEmiReminderModal(goal);
                        }}
                        className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                          reminders.some(r => r.goalId === goal.id && r.active)
                            ? 'bg-slate-950 text-white dark:bg-white dark:text-slate-950'
                            : 'bg-slate-900/[0.04] dark:bg-white/[0.06] text-slate-500 hover:text-slate-950 dark:hover:text-white'
                        }`}
                        title={
                          reminders.some(r => r.goalId === goal.id && r.active)
                            ? (lang === 'bn' ? 'কিস্তির অ্যালার্ট সক্রিয় (৭ দিন আগে তাগাদা)' : 'EMI Alert Active (7-day advance reminder)')
                            : (lang === 'bn' ? 'কিস্তির অ্যালার্ট সেট করুন' : 'Set EMI Reminder')
                        }
                      >
                        {reminders.some(r => r.goalId === goal.id && r.active) ? (
                          <SolarIcon icon={BellRingIcon} className="w-3.5 h-3.5" />
                        ) : (
                          <SolarIcon icon={BellIcon} className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>

                  {/* Bottom Monetary Ratio */}
                  <div className="mt-4 pt-3 border-t border-slate-900/[0.06] dark:border-white/[0.06] flex items-baseline justify-between gap-2">
                    {isFlexible ? (
                      <>
                        <span className="font-display text-xl font-medium text-slate-950 dark:text-white tabular-nums tracking-tight">
                          {currencySymbol}{formatNumber(goal.savedAmount || 0, lang)}
                        </span>
                        <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          {formatNumber(goal.contributions?.length || 0, lang)} {lang === 'bn' ? 'টি লেনদেন' : 'entries'}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="font-display text-xl font-medium text-slate-950 dark:text-white tabular-nums tracking-tight">
                          {currencySymbol}{formatNumber(goal.savedAmount || 0, lang)}
                        </span>
                        <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                          / {currencySymbol}{formatNumber(goal.targetAmount, lang)}
                        </span>
                      </>
                    )}
                  </div>

                  {goal.status !== 'active' && (
                    <div className="absolute inset-0 bg-white/70 dark:bg-black/65 backdrop-blur-[2px] rounded-[26px] flex items-center justify-center pointer-events-none">
                      <span className="px-4 py-1.5 rounded-full font-medium text-xs flex items-center gap-1.5 glass-modal border text-slate-950 dark:text-white shadow-sm">
                        {goal.status === 'completed' ? (
                          <>
                            <SolarIcon icon={CheckCircleIcon} className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            <span>{lang === 'bn' ? 'সম্পন্ন' : 'Completed'}</span>
                          </>
                        ) : (
                          <span>{lang === 'bn' ? 'বাতিল' : 'Cancelled'}</span>
                        )}
                      </span>
                    </div>
                  )}
                </SpotlightCard>
            );

            return idx < 6 ? (
              <StaggerReveal key={goal.id} index={idx} staggerMs={20}>
                {cardNode}
              </StaggerReveal>
            ) : (
              <div key={goal.id} className="customer-card-cv">
                {cardNode}
              </div>
            );
          })}
        </div>
      )}

      {/* ── CREATE GOAL MODAL ── */}
      {showCreateModal && (
        <ModalPortal lockScroll={false}>
          <div className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center p-0 sm:p-4 no-select overflow-hidden">
            <div className="absolute inset-0 bg-slate-950/30 dark:bg-black/42 animate-backdrop-blur" onClick={closeCreateGoalModal} />

            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-slide-up glass-modal w-full sm:max-w-xl rounded-t-[2rem] sm:rounded-3xl border shadow-2xl overflow-hidden max-h-[90dvh] flex flex-col relative z-10"
            >
              <div className="flex justify-center pt-3 pb-1 sm:hidden shrink-0">
                <div className="w-10 h-1 rounded-full bg-slate-900/15 dark:bg-white/20 mx-auto" />
              </div>

              <div className="px-5 sm:px-6 pt-3.5 sm:pt-5 pb-3.5 border-b border-slate-900/[0.06] dark:border-white/[0.06] flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-2xl border flex items-center justify-center shrink-0 transition-colors ${
                      goalType === 'deposit'
                        ? 'bg-rose-500/[0.09] border-rose-500/20 text-rose-600 dark:text-rose-400'
                        : 'bg-emerald-500/[0.09] border-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {goalType === 'deposit' ? (
                      <SolarIcon icon={CalendarMarkIcon} className="w-4.5 h-4.5" />
                    ) : isOpenEndedSavings ? (
                      <SolarIcon icon={SproutIcon} className="w-4.5 h-4.5" />
                    ) : (
                      <SolarIcon icon={TargetIcon} className="w-4.5 h-4.5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display text-lg font-medium text-slate-950 dark:text-white tracking-tight truncate leading-tight">
                      {t.createGoal}
                    </h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('medium');
                    closeCreateGoalModal();
                  }}
                  className="w-8 h-8 rounded-full surface-subcard border flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.1] transition-colors cursor-pointer shrink-0"
                  aria-label="Close"
                  id="close_goal_modal_btn"
                >
                  <SolarIcon icon={CloseCircleIcon} className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCreateGoal} className="flex-1 min-h-0 flex flex-col overflow-hidden">
                <div ref={createGoalScrollRef} className="flex-1 min-h-0 overflow-y-auto hide-scrollbar p-5 sm:p-6 space-y-5">

                  {/* 1. Architectural Segmented Switcher (Installment Plan vs Target Reserve — Clickable & Horizontal Slidable) */}
                  <div className="space-y-2.5">
                    {(() => {
                      const visualGoalSide: 'deposit' | 'savings' =
                        goalSwitchDragPct !== null ? (goalSwitchDragPct >= 0.5 ? 'savings' : 'deposit') : goalType;
                      const thumbPct =
                        goalSwitchDragPct !== null ? goalSwitchDragPct * 100 : goalType === 'savings' ? 100 : 0;
                      const selectGoalSide = (nextSide: 'deposit' | 'savings', soundType: 'toggle' | 'swipe' = 'toggle') => {
                        if (goalType === nextSide) return;
                        triggerHaptic('single');
                        playSound(soundType, nextSide === 'savings' ? 'on' : 'off');
                        setGoalType(nextSide);
                        setFrequency(nextSide === 'savings' ? (isOpenEndedSavings ? 'flexible' : 'monthly') : 'monthly');
                      };
                      return (
                        <div
                          ref={goalSwitchTrackRef}
                          onPointerDown={(e) => {
                            if (e.button !== 0 && e.pointerType === 'mouse') return;
                            goalSwitchDragRef.current = {
                              startX: e.clientX,
                              startY: e.clientY,
                              startPct: goalType === 'savings' ? 1 : 0,
                              active: false,
                              lastSide: goalType,
                            };
                          }}
                          onPointerMove={(e) => {
                            const drag = goalSwitchDragRef.current;
                            const track = goalSwitchTrackRef.current;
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
                                goalSwitchDragRef.current = null;
                                return;
                              } else {
                                return;
                              }
                            }
                            const halfW = Math.max(40, track.getBoundingClientRect().width * 0.5);
                            const nextPct = Math.max(0, Math.min(1, drag.startPct + dx / halfW));
                            const nextSide: 'deposit' | 'savings' = nextPct >= 0.5 ? 'savings' : 'deposit';
                            if (nextSide !== drag.lastSide) {
                              drag.lastSide = nextSide;
                              triggerHaptic('tick');
                            }
                            setGoalSwitchDragPct(nextPct);
                          }}
                          onPointerUp={(e) => {
                            const drag = goalSwitchDragRef.current;
                            goalSwitchDragRef.current = null;
                            const track = goalSwitchTrackRef.current;
                            if (track && track.hasPointerCapture(e.pointerId)) {
                              try {
                                track.releasePointerCapture(e.pointerId);
                              } catch {}
                            }
                            if (drag?.active) {
                              suppressGoalSwitchClickRef.current = true;
                              requestAnimationFrame(() => {
                                suppressGoalSwitchClickRef.current = false;
                              });
                              const halfW = Math.max(40, track ? track.getBoundingClientRect().width * 0.5 : 120);
                              const finalPct = Math.max(0, Math.min(1, drag.startPct + (e.clientX - drag.startX) / halfW));
                              const targetSide: 'deposit' | 'savings' = finalPct >= 0.5 ? 'savings' : 'deposit';
                              setGoalSwitchDragPct(null);
                              selectGoalSide(targetSide, 'swipe');
                            } else {
                              setGoalSwitchDragPct(null);
                            }
                          }}
                          onPointerCancel={() => {
                            goalSwitchDragRef.current = null;
                            setGoalSwitchDragPct(null);
                          }}
                          className="relative grid grid-cols-2 p-1 rounded-full surface-subcard border border-slate-900/[0.07] dark:border-white/[0.08] touch-pan-y select-none cursor-grab active:cursor-grabbing"
                        >
                          <div
                            aria-hidden="true"
                            className={`pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full bg-slate-950 dark:bg-white shadow-sm will-change-transform ${
                              goalSwitchDragPct !== null ? '' : 'transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'
                            }`}
                            style={{
                              transform: `translate3d(${thumbPct}%, 0, 0)`
                            }}
                          />
                          <button
                            type="button"
                            data-sound="toggle"
                            aria-checked={visualGoalSide === 'deposit'}
                            onClick={() => {
                              if (suppressGoalSwitchClickRef.current) return;
                              selectGoalSide('deposit', 'toggle');
                            }}
                            className={`relative z-10 py-2.5 px-3 rounded-full flex items-center justify-center gap-2 transition-colors duration-200 cursor-pointer ${
                              visualGoalSide === 'deposit'
                                ? 'text-white dark:text-slate-950'
                                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                            }`}
                          >
                            <span className={`inline-flex items-center justify-center shrink-0 transition-colors ${
                              visualGoalSide === 'deposit'
                                ? 'text-rose-400 dark:text-rose-600'
                                : 'opacity-70'
                            }`}>
                              <SolarIcon icon={CalendarMarkIcon} className="w-3.5 h-3.5" />
                            </span>
                            <span className="text-xs sm:text-[13px] font-medium truncate">{t.deposit}</span>
                          </button>

                          <button
                            type="button"
                            data-sound="toggle"
                            aria-checked={visualGoalSide === 'savings'}
                            onClick={() => {
                              if (suppressGoalSwitchClickRef.current) return;
                              selectGoalSide('savings', 'toggle');
                            }}
                            className={`relative z-10 py-2.5 px-3 rounded-full flex items-center justify-center gap-2 transition-colors duration-200 cursor-pointer ${
                              visualGoalSide === 'savings'
                                ? 'text-white dark:text-slate-950'
                                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                            }`}
                          >
                            <span className={`inline-flex items-center justify-center shrink-0 transition-colors ${
                              visualGoalSide === 'savings'
                                ? 'text-emerald-400 dark:text-emerald-600'
                                : 'opacity-70'
                            }`}>
                              <SolarIcon icon={TargetIcon} className="w-3.5 h-3.5" />
                            </span>
                            <span className="text-xs sm:text-[13px] font-medium truncate">{t.savings}</span>
                          </button>
                        </div>
                      );
                    })()}

                    <p className="text-[11px] text-center text-slate-500 dark:text-slate-400 font-normal">
                      {goalType === 'deposit'
                        ? (lang === 'bn' ? 'লোন বা পণ্যের কিস্তি পরিশোধ পরিকল্পনা' : 'Structured loan or purchase installments')
                        : (lang === 'bn' ? 'ভবিষ্যতের জন্য লক্ষ্যমাত্রা বা উন্মুক্ত সঞ্চয়' : 'Dedicated savings fund with target or open balance')}
                    </p>

                    {goalType === 'savings' && (
                      <button
                        type="button"
                        data-sound="toggle"
                        aria-checked={isOpenEndedSavings}
                        onClick={() => {
                          triggerHaptic('single');
                          setIsOpenEndedSavings(prev => {
                            const next = !prev;
                            if (next) {
                              setTargetAmount('');
                              setInstallmentAmount('');
                              setFrequency('flexible');
                              if (document.activeElement instanceof HTMLElement && document.activeElement.getAttribute('data-numpad') === 'true') {
                                document.activeElement.blur();
                              }
                            } else {
                              setFrequency('monthly');
                            }
                            return next;
                          });
                        }}
                        className={`w-full px-4 py-3 rounded-2xl border flex items-center justify-between gap-3 text-left transition-colors cursor-pointer select-none ${
                          isOpenEndedSavings
                            ? 'bg-emerald-500/[0.08] border-emerald-500/35'
                            : 'surface-subcard border-slate-900/[0.07] dark:border-white/[0.08]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs sm:text-[13px] font-medium text-slate-950 dark:text-white truncate">
                            {lang === 'bn' ? 'উন্মুক্ত সঞ্চয়' : 'Flexible Savings'}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {lang === 'bn' ? 'নির্দিষ্ট লক্ষ্য ছাড়াই ইচ্ছামতো জমা ও উত্তোলন' : 'Open-ended reserve with no fixed target'}
                          </div>
                        </div>

                        <div
                          className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
                            isOpenEndedSavings
                              ? 'bg-emerald-600 justify-end'
                              : 'bg-slate-900/15 dark:bg-white/15 justify-start'
                          }`}
                        >
                          <div className="w-5 h-5 rounded-full bg-white shadow-xs transition-transform" />
                        </div>
                      </button>
                    )}
                  </div>

                  {/* 2. Monumental Open Amount Stage (Target / Financed Principal) */}
                  <div className={`relative overflow-hidden rounded-[24px] surface-subcard border border-slate-900/[0.07] dark:border-white/[0.08] p-4 sm:p-5 space-y-3 transition-opacity ${
                    goalType === 'savings' && isOpenEndedSavings ? 'opacity-50' : ''
                  }`}>
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute -top-12 -right-12 w-36 h-36 rounded-full blur-2xl opacity-60 transition-colors duration-300 ${
                        goalType === 'savings' && isOpenEndedSavings
                          ? 'bg-slate-500/5'
                          : goalType === 'deposit'
                          ? 'bg-rose-500/12'
                          : 'bg-emerald-500/12'
                      }`}
                    />
                    <div className="relative h-6 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={lang === 'bn' ? 'text-[11px] font-medium tracking-normal text-slate-500 dark:text-slate-400' : 'micro-mono-label text-slate-500 dark:text-slate-400 font-medium'}>
                          {goalType === 'deposit'
                            ? (lang === 'bn' ? 'মোট অর্থায়নের পরিমাণ *' : 'Financed Amount *')
                            : goalType === 'savings' && isOpenEndedSavings
                            ? (lang === 'bn' ? 'লক্ষ্যমাত্রা (নিষ্ক্রিয়)' : 'Target Amount (Optional)')
                            : `${t.targetAmount} *`}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={!(targetAmount && !(goalType === 'savings' && isOpenEndedSavings))}
                        aria-hidden={!(targetAmount && !(goalType === 'savings' && isOpenEndedSavings))}
                        tabIndex={targetAmount && !(goalType === 'savings' && isOpenEndedSavings) ? 0 : -1}
                        onClick={() => {
                          triggerHaptic('tick');
                          setTargetAmount('');
                        }}
                        className={`px-1 py-0.5 text-[11px] font-medium leading-none transition-opacity duration-150 cursor-pointer shrink-0 ${
                          targetAmount && !(goalType === 'savings' && isOpenEndedSavings)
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
                        goalType === 'savings' && isOpenEndedSavings
                          ? 'text-slate-300 dark:text-slate-700'
                          : goalType === 'deposit'
                          ? 'text-rose-500/80 dark:text-rose-400/80'
                          : 'text-emerald-600/80 dark:text-emerald-400/80'
                      }`}>
                        {currencySymbol}
                      </span>
                      <input
                        type="text"
                        disabled={goalType === 'savings' && isOpenEndedSavings}
                        required={!(goalType === 'savings' && isOpenEndedSavings)}
                        inputMode={numpadDecimalMode}
                        data-numpad={goalType === 'savings' && isOpenEndedSavings ? 'false' : 'true'}
                        data-borderless="true"
                        placeholder={goalType === 'savings' && isOpenEndedSavings ? (lang === 'bn' ? 'উন্মুক্ত' : 'Open') : '0'}
                        value={goalType === 'savings' && isOpenEndedSavings ? '' : targetAmount}
                        onChange={(e) => handleAmountChange(e.target.value, setTargetAmount)}
                        className="w-full bg-transparent text-slate-950 dark:text-white font-display font-light text-3xl sm:text-4xl tracking-tight tabular-nums focus:outline-none placeholder:text-slate-300 dark:placeholder:text-white/15 disabled:cursor-not-allowed"
                      />
                    </div>

                    <div className={`flex flex-wrap gap-1.5 pt-0.5 ${
                      goalType === 'savings' && isOpenEndedSavings ? 'pointer-events-none select-none' : ''
                    }`}>
                      {[5000, 10000, 25000, 50000].map(val => (
                        <button
                          key={val}
                          type="button"
                          disabled={goalType === 'savings' && isOpenEndedSavings}
                          onClick={() => {
                            triggerHaptic('single');
                            const cur = parseAmount(targetAmount);
                            setTargetAmount(formatIndianNumberString(String(cur + val)));
                          }}
                          className="px-2.5 py-1 bg-slate-900/[0.04] hover:bg-slate-900/[0.08] dark:bg-white/[0.06] dark:hover:bg-white/[0.11] text-slate-800 dark:text-slate-200 font-medium rounded-full transition-colors text-[11px] cursor-pointer tabular-nums font-mono disabled:cursor-not-allowed touch-press"
                        >
                          +{formatNumber(val, lang)}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 3. Plan Title & Client Details */}
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <span className={`${glassLabelCls} block`}>
                        {t.goalTitle} *
                      </span>
                      <input
                        type="text"
                        required
                        placeholder={
                          lang === 'bn'
                            ? 'যেমন: স্টুডিও ইকুইপমেন্ট লিজ, ক্লায়েন্ট ফিন্যান্সিং'
                            : 'e.g. Studio Equipment Lease, Reserve Fund'
                        }
                        value={goalTitle}
                        onChange={(e) => setGoalTitle(e.target.value)}
                        onFocus={centerNativeInput}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            if (!(goalType === 'savings' && isOpenEndedSavings)) {
                              const targetInput = e.currentTarget.form?.querySelector('input[data-numpad="true"]:not(:disabled)') as HTMLInputElement | null;
                              if (targetInput) targetInput.focus();
                            }
                          }
                        }}
                        className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-900/[0.08] dark:border-white/[0.08] surface-subcard text-slate-950 dark:text-white font-medium text-sm focus:border-slate-900/30 dark:focus:border-white/30 focus:outline-none transition-colors"
                      />
                    </div>

                    {/* 4. Installment Schedule / EMI Auto Calculator */}
                    {goalType === 'deposit' && (
                      <div className="p-4 surface-subcard border border-slate-900/[0.07] dark:border-white/[0.08] rounded-[22px] space-y-3.5">
                        <div className="flex items-center gap-2 border-b border-slate-900/[0.06] dark:border-white/[0.06] pb-2">
                          <SolarIcon icon={CalculatorMinimalisticIcon} className="w-4 h-4 text-slate-700 dark:text-slate-200" />
                          <span className={`${lang === 'bn' ? 'text-xs font-medium tracking-normal' : 'micro-mono-label font-medium'} text-slate-900 dark:text-white`}>
                            {lang === 'bn' ? 'কিস্তি ও মেয়াদ ক্যালকুলেটর' : 'Installment & Term Calculator'}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <span className={`${glassLabelCls} block`}>{t.frequency}</span>
                            <NativeOptionPicker
                              value={frequency}
                              onChange={(val) => setFrequency(val as any)}
                              lang={lang}
                              title={t.frequency}
                              options={[
                                { value: 'monthly', label: t.monthly },
                                { value: 'weekly', label: t.weekly },
                                { value: 'daily', label: t.daily },
                                { value: 'flexible', label: t.flexible }
                              ]}
                              triggerClassName={`${glassFieldCls} font-medium text-xs cursor-pointer flex items-center justify-between gap-2 text-left touch-press`}
                            />
                          </div>

                          {frequency !== 'flexible' && (
                            <div className="space-y-1">
                              <span className={`${glassLabelCls} block`}>
                                {frequency === 'monthly' && (lang === 'bn' ? 'মেয়াদ (মাস)' : 'Tenure (Months)')}
                                {frequency === 'weekly' && (lang === 'bn' ? 'মেয়াদ (সপ্তাহ)' : 'Tenure (Weeks)')}
                                {frequency === 'daily' && (lang === 'bn' ? 'মেয়াদ (দিন)' : 'Tenure (Days)')}
                              </span>
                              <input
                                type="text"
                                inputMode={numpadNumericMode}
                                data-numpad="true"
                                data-integer-only="true"
                                value={tenure}
                                onChange={(e) => setTenure(e.target.value.replace(/[^0-9]/g, ''))}
                                placeholder="6"
                                className={`${glassFieldCls} font-mono font-medium text-xs`}
                              />
                            </div>
                          )}
                        </div>

                        {frequency !== 'flexible' && (
                          <div className="flex flex-wrap gap-1.5">
                            {frequency === 'monthly' && [3, 6, 12, 18, 24].map(n => (
                              <button
                                key={n}
                                type="button"
                                onClick={() => { triggerHaptic('single'); setTenure(String(n)); }}
                                className={`px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer font-mono border ${
                                  tenure === String(n)
                                    ? 'bg-slate-950 text-white border-slate-950 dark:bg-white dark:text-slate-950 dark:border-white'
                                    : 'bg-transparent border-slate-900/[0.08] dark:border-white/[0.1] text-slate-700 dark:text-slate-300'
                                }`}
                              >
                                {formatNumber(n, lang)} {lang === 'bn' ? 'মাস' : 'Mo'}
                              </button>
                            ))}
                            {frequency === 'weekly' && [4, 8, 12, 24, 52].map(n => (
                              <button
                                key={n}
                                type="button"
                                onClick={() => { triggerHaptic('single'); setTenure(String(n)); }}
                                className={`px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer font-mono border ${
                                  tenure === String(n)
                                    ? 'bg-slate-950 text-white border-slate-950 dark:bg-white dark:text-slate-950 dark:border-white'
                                    : 'bg-transparent border-slate-900/[0.08] dark:border-white/[0.1] text-slate-700 dark:text-slate-300'
                                }`}
                              >
                                {formatNumber(n, lang)} {lang === 'bn' ? 'সপ্তাহ' : 'Wk'}
                              </button>
                            ))}
                            {frequency === 'daily' && [30, 60, 90, 180, 360].map(n => (
                              <button
                                key={n}
                                type="button"
                                onClick={() => { triggerHaptic('single'); setTenure(String(n)); }}
                                className={`px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer font-mono border ${
                                  tenure === String(n)
                                    ? 'bg-slate-950 text-white border-slate-950 dark:bg-white dark:text-slate-950 dark:border-white'
                                    : 'bg-transparent border-slate-900/[0.08] dark:border-white/[0.1] text-slate-700 dark:text-slate-300'
                                }`}
                              >
                                {formatNumber(n, lang)} {lang === 'bn' ? 'দিন' : 'Days'}
                              </button>
                            ))}
                          </div>
                        )}

                        <div className="pt-2.5 border-t border-slate-900/[0.06] dark:border-white/[0.06] space-y-2.5">
                          <label htmlFor="interest_checkbox" className="flex items-center justify-between gap-2 cursor-pointer select-none">
                            <span className="text-xs font-medium text-slate-900 dark:text-white">
                              {lang === 'bn' ? 'সুদ বা অতিরিক্ত ফি যুক্ত করুন' : 'Add Interest / Fee Rate'}
                            </span>
                            <input
                              type="checkbox"
                              id="interest_checkbox"
                              checked={hasInterest}
                              onChange={(e) => setHasInterest(e.target.checked)}
                              className="w-4 h-4 accent-slate-950 dark:accent-white rounded cursor-pointer"
                            />
                          </label>

                          {hasInterest && (
                            <div className="space-y-2 p-3 bg-white/50 dark:bg-white/[0.03] border border-slate-900/[0.06] dark:border-white/[0.06] rounded-2xl animate-reveal">
                              <div className="flex items-center justify-between">
                                <span className={glassLabelCls}>
                                  {lang === 'bn' ? 'বার্ষিক হার / কাস্টম ফি (%)' : 'Annual Rate / Fee (% p.a.)'}
                                </span>
                                <span className="text-xs font-mono font-medium text-slate-900 dark:text-white">{interestRate || '0'}%</span>
                              </div>
                              <div className="relative">
                                <SolarIcon icon={PercentIcon} className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                                <input
                                  type="text"
                                  inputMode={numpadDecimalMode}
                                  data-numpad="true"
                                  value={interestRate}
                                  onChange={(e) => {
                                    const ascii = e.target.value.replace(/[০-৯]/g, d => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));
                                    const clean = ascii.replace(/[^0-9.]/g, '');
                                    const parts = clean.split('.');
                                    const sanitized = parts.length > 2 ? parts[0] + '.' + parts.slice(1).join('') : clean;
                                    setInterestRate(sanitized);
                                  }}
                                  placeholder={lang === 'bn' ? 'যেমন: ১১.৫৯' : 'e.g. 11.59'}
                                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-900/[0.08] dark:border-white/[0.08] bg-white/70 dark:bg-white/[0.04] text-slate-950 dark:text-white font-mono font-medium text-xs outline-none"
                                />
                              </div>
                              <div className="flex flex-wrap gap-1.5 pt-0.5">
                                {[5, 10, 11.5, 12, 15, 20].map(r => (
                                  <button
                                    key={r}
                                    type="button"
                                    onClick={() => { triggerHaptic('single'); setInterestRate(String(r)); }}
                                    className={`px-2.5 py-1 rounded-full text-xs font-mono font-medium transition-colors cursor-pointer border ${
                                      interestRate === String(r)
                                        ? 'bg-slate-950 text-white border-slate-950 dark:bg-white dark:text-slate-950 dark:border-white'
                                        : 'bg-transparent border-slate-900/[0.08] dark:border-white/[0.1] text-slate-700 dark:text-slate-300'
                                    }`}
                                  >
                                    {r}%
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>

                        {emiPreview && (
                          <div className="p-3 bg-rose-500/[0.07] border border-rose-500/20 rounded-2xl space-y-1.5 font-mono">
                            <div className="flex justify-between items-center text-[11px] font-medium text-slate-700 dark:text-slate-300">
                              <span>{lang === 'bn' ? 'মূল আসল' : 'Principal'}: {currencySymbol}{formatNumber(emiPreview.principal, lang)}</span>
                              {emiPreview.interest > 0 && (
                                <span className="text-rose-600 dark:text-rose-400">
                                  +{lang === 'bn' ? 'ফি' : 'Fee'}: {currencySymbol}{formatNumber(emiPreview.interest, lang)}
                                </span>
                              )}
                            </div>
                            <div className="flex justify-between items-baseline border-t border-rose-500/15 pt-1.5">
                              <span className={`text-[11px] font-medium text-slate-900 dark:text-white ${lang === 'bn' ? 'tracking-normal' : 'uppercase'}`}>
                                {lang === 'bn' ? 'নির্ধারিত কিস্তি' : 'Auto Installment'}:
                              </span>
                              <span className="text-sm font-medium text-rose-600 dark:text-rose-400">
                                {currencySymbol}{formatNumber(emiPreview.emi, lang)} / {frequency === 'monthly' ? t.monthly : frequency === 'weekly' ? t.weekly : t.daily}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {goalType === 'savings' && !isOpenEndedSavings && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <span className={`${glassLabelCls} block`}>{t.installmentAmount}</span>
                          <div className="relative">
                            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-medium text-slate-400 select-none pointer-events-none">
                              {currencySymbol}
                            </span>
                            <input
                              type="text"
                              inputMode={numpadDecimalMode}
                              data-numpad="true"
                              placeholder="0"
                              value={installmentAmount}
                              onChange={(e) => handleAmountChange(e.target.value, setInstallmentAmount)}
                              className="w-full pl-8 pr-3 py-2.5 rounded-2xl border border-slate-900/[0.08] dark:border-white/[0.08] surface-subcard text-slate-950 dark:text-white font-mono font-medium text-sm outline-none"
                            />
                          </div>
                        </div>

                        <div className="space-y-1">
                          <span className={`${glassLabelCls} block`}>{t.frequency}</span>
                          <NativeOptionPicker
                            value={frequency}
                            onChange={(val) => setFrequency(val as any)}
                            lang={lang}
                            title={t.frequency}
                            options={[
                              { value: 'monthly', label: t.monthly },
                              { value: 'weekly', label: t.weekly },
                              { value: 'daily', label: t.daily },
                              { value: 'flexible', label: t.flexible }
                            ]}
                            triggerClassName={`${glassFieldCls} font-medium text-xs cursor-pointer flex items-center justify-between gap-2 text-left touch-press`}
                          />
                        </div>
                      </div>
                    )}

                    {/* 5. Link Customer */}
                    <div className="space-y-1">
                      <span className={`${glassLabelCls} block`}>{t.linkCustomer}</span>
                      <NativeCustomerPicker
                        customers={customers}
                        value={selectedCustomerId}
                        onChange={setSelectedCustomerId}
                        lang={lang}
                        title={t.linkCustomer}
                        placeholder={lang === 'bn' ? 'কোনোটিই নয় (অভ্যন্তরীণ রিজার্ভ)' : 'None (Internal Reserve)'}
                        allowNone
                        noneLabel={lang === 'bn' ? 'কোনোটিই নয় (অভ্যন্তরীণ রিজার্ভ)' : 'None (Internal Reserve)'}
                        triggerClassName={`${glassFieldCls} font-medium text-xs cursor-pointer flex items-center justify-between gap-2 text-left touch-press`}
                      />
                    </div>

                    {/* 6. Notes */}
                    <div className="space-y-1">
                      <span className={`${glassLabelCls} block`}>{t.notes}</span>
                      <textarea
                        rows={1}
                        placeholder={lang === 'bn' ? 'অতিরিক্ত মন্তব্য বা শর্ত (ঐচ্ছিক)' : 'Additional remarks (Optional)'}
                        value={notes}
                        onChange={(e) => {
                          setNotes(e.target.value);
                          e.target.style.height = 'auto';
                          e.target.style.height = `${Math.max(42, e.target.scrollHeight)}px`;
                        }}
                        className={`${glassFieldCls} min-h-[42px] text-xs resize-none overflow-hidden leading-relaxed`}
                      />
                    </div>
                  </div>
                </div>

                <div className="px-5 sm:px-6 pt-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-5 border-t border-slate-900/[0.06] dark:border-white/[0.06] bg-white/92 dark:bg-[#111214]/92 shrink-0 space-y-2.5">
                  {formError && (
                    <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-2xl text-rose-600 dark:text-rose-400 font-medium text-xs flex items-start gap-2">
                      <SolarIcon icon={DangerCircleIcon} className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{formError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className={`group relative w-full py-3.5 px-12 rounded-full font-medium text-sm flex items-center justify-center transition-[background-color,box-shadow,transform,opacity] duration-200 cursor-pointer select-none touch-press bg-slate-950 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-950 shadow-[0_14px_28px_-12px_rgba(15,23,42,0.45)] dark:shadow-[0_14px_28px_-12px_rgba(255,255,255,0.22)] border border-slate-950 dark:border-white ${
                      isSubmitting ? 'opacity-70 cursor-not-allowed' : ''
                    }`}
                  >
                    <span
                      className={`absolute left-3 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                        goalType === 'deposit'
                          ? 'bg-rose-500/22 text-rose-400 dark:bg-rose-500/15 dark:text-rose-600'
                          : 'bg-emerald-500/22 text-emerald-400 dark:bg-emerald-500/15 dark:text-emerald-600'
                      }`}
                    >
                      {isSubmitting ? (
                        <LoadingSpinner size="xs" />
                      ) : goalType === 'deposit' ? (
                        <SolarIcon icon={CalendarMarkIcon} className="w-3.5 h-3.5" />
                      ) : isOpenEndedSavings ? (
                        <SolarIcon icon={SproutIcon} className="w-3.5 h-3.5" />
                      ) : (
                        <SolarIcon icon={TargetIcon} className="w-3.5 h-3.5" />
                      )}
                    </span>

                    <span className="font-display text-[13.5px] font-medium tracking-tight truncate text-center">
                      {isSubmitting
                        ? t.saving
                        : goalType === 'savings' && isOpenEndedSavings
                        ? (lang === 'bn' ? 'উন্মুক্ত সঞ্চয় তৈরি করুন' : 'Create Flexible Reserve')
                        : (lang === 'bn' ? 'পরিকল্পনা নিশ্চিত ও সংরক্ষণ করুন' : 'Confirm & Save Plan')}
                    </span>
                  </button>
                </div>
              </form>
          </div>
          </div>
        </ModalPortal>
      )}

      {/* ── GOAL DETAIL VIEW MODAL ── */}
      {selectedGoal && (
        <ModalPortal lockScroll={false}>
          <div
            key={selectedGoal.id}
            className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center p-0 sm:p-4 no-select overflow-hidden"
          >
            <div className="absolute inset-0 bg-slate-950/30 dark:bg-black/42 animate-backdrop-blur" onClick={closeGoalDetail} />

            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-slide-up glass-modal w-full sm:max-w-xl rounded-t-[2rem] sm:rounded-3xl border shadow-2xl overflow-hidden max-h-[90dvh] flex flex-col relative z-10"
            >
              <div className="flex justify-center pt-3 pb-1 sm:hidden shrink-0">
                <div className="w-10 h-1 rounded-full bg-slate-900/15 dark:bg-white/20 mx-auto" />
              </div>

            {/* Header */}
            <div className="px-5 py-3.5 sm:px-6 border-b border-slate-900/[0.06] dark:border-white/[0.06] shrink-0">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1 flex items-center">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      openRenameGoal();
                    }}
                    className="text-left min-w-0 flex-1 group cursor-pointer focus:outline-none"
                    title={lang === 'bn' ? 'শিরোনাম পরিবর্তন করতে ট্যাপ করুন' : 'Tap to rename reserve'}
                  >
                    <h3 className="font-display text-xl font-medium text-slate-950 dark:text-white group-hover:opacity-75 transition-opacity truncate">
                      {selectedGoal.title}
                    </h3>
                  </button>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {selectedGoal.status === 'active' && (
                    <button
                      type="button"
                      onClick={() => openEmiReminderModal(selectedGoal)}
                      className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                        reminders.some(r => r.goalId === selectedGoal.id && r.active)
                          ? 'bg-slate-950 text-white dark:bg-white dark:text-slate-950'
                          : 'bg-slate-900/[0.05] hover:bg-slate-900/[0.1] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-slate-600 dark:text-slate-300'
                      }`}
                      title={lang === 'bn' ? 'কিস্তির নোটিফিকেশন রিমাইন্ডার' : 'EMI Notification Reminder'}
                    >
                      {reminders.some(r => r.goalId === selectedGoal.id && r.active) ? (
                        <SolarIcon icon={BellRingIcon} className="w-4 h-4" />
                      ) : (
                        <SolarIcon icon={BellIcon} className="w-4 h-4" />
                      )}
                    </button>
                  )}
                  <button
                    onClick={openDeleteGoalConfirm}
                    className="w-9 h-9 bg-slate-900/[0.05] hover:bg-rose-500/15 dark:bg-white/[0.08] dark:hover:bg-rose-500/20 rounded-full text-slate-600 hover:text-rose-600 dark:text-slate-300 dark:hover:text-rose-400 flex items-center justify-center transition-colors cursor-pointer"
                    title={lang === 'bn' ? 'মুছে ফেলুন' : 'Delete Reserve'}
                  >
                    <SolarIcon icon={TrashBinMinimalisticIcon} className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => {
                      triggerHaptic('medium');
                      closeGoalDetail();
                    }}
                    className="w-9 h-9 bg-slate-900/[0.05] hover:bg-slate-900/[0.1] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] rounded-full text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
                    aria-label="Close"
                  >
                    <SolarIcon icon={CloseCircleIcon} className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Scrollable Modal Content */}
            <div className="flex-1 min-h-0 overflow-y-auto hide-scrollbar p-4 sm:p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-6 space-y-4">
              {/* Financial Progress & Overview */}
              <div className="surface-subcard border rounded-2xl p-4 space-y-3.5">
                {selectedGoal.isOpenEnded && (!selectedGoal.targetAmount || selectedGoal.targetAmount === 0) ? (
                  <>
                    <div className="grid grid-cols-3 divide-x divide-slate-900/[0.07] dark:divide-white/[0.07] text-center">
                      <div className="px-2">
                        <span className={lang === 'bn' ? 'text-[10px] font-medium tracking-normal text-slate-500 dark:text-slate-400 block' : 'micro-mono-label font-medium block'}>
                          {lang === 'bn' ? 'ব্যালেন্স' : 'Balance'}
                        </span>
                        <span className="text-sm sm:text-base font-medium font-mono text-emerald-600 dark:text-emerald-400 mt-0.5 block truncate">
                          {currencySymbol}{formatNumber(selectedGoal.savedAmount || 0, lang)}
                        </span>
                      </div>
                      <div className="px-2">
                        <span className={lang === 'bn' ? 'text-[10px] font-medium tracking-normal text-slate-500 dark:text-slate-400 block' : 'micro-mono-label font-medium block'}>
                          {lang === 'bn' ? 'মোট জমা' : 'Total In'}
                        </span>
                        <span className="text-sm sm:text-base font-medium font-mono text-emerald-600 dark:text-emerald-400 mt-0.5 block truncate">
                          +{currencySymbol}{formatNumber((selectedGoal.contributions || []).filter(c => c.type !== 'withdrawal').reduce((sum, c) => sum + (c.amount || 0), 0), lang)}
                        </span>
                      </div>
                      <div className="px-2">
                        <span className={lang === 'bn' ? 'text-[10px] font-medium tracking-normal text-slate-500 dark:text-slate-400 block' : 'micro-mono-label font-medium block'}>
                          {lang === 'bn' ? 'মোট উত্তোলন' : 'Total Out'}
                        </span>
                        <span className="text-sm sm:text-base font-medium font-mono text-rose-600 dark:text-rose-400 mt-0.5 block truncate">
                          -{currencySymbol}{formatNumber((selectedGoal.contributions || []).filter(c => c.type === 'withdrawal').reduce((sum, c) => sum + (c.amount || 0), 0), lang)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs font-medium pt-2 border-t border-slate-900/[0.06] dark:border-white/[0.06]">
                      <span className="text-slate-600 dark:text-slate-300 text-[11px]">
                        {lang === 'bn' ? 'উন্মুক্ত সঞ্চয়' : 'Flexible savings'}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 text-[11px] font-mono">
                        {formatNumber((selectedGoal.contributions || []).length, lang)} {lang === 'bn' ? 'টি লেনদেন' : 'entries'}
                      </span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="grid grid-cols-3 divide-x divide-slate-900/[0.07] dark:divide-white/[0.07] text-center">
                      <div className="px-2">
                        <span className={lang === 'bn' ? 'text-[10px] font-medium tracking-normal text-slate-500 dark:text-slate-400 block' : 'micro-mono-label font-medium block'}>
                          {lang === 'bn' ? 'টার্গেট' : 'Target'}
                        </span>
                        <span className="text-sm sm:text-base font-medium font-mono text-slate-950 dark:text-white mt-0.5 block truncate">{currencySymbol}{formatNumber(selectedGoal.targetAmount, lang)}</span>
                      </div>
                      <div className="px-2">
                        <span className={lang === 'bn' ? 'text-[10px] font-medium tracking-normal text-slate-500 dark:text-slate-400 block' : 'micro-mono-label font-medium block'}>
                          {lang === 'bn' ? 'জমা' : 'Saved'}
                        </span>
                        <span className="text-sm sm:text-base font-medium font-mono text-emerald-600 dark:text-emerald-400 mt-0.5 block truncate">{currencySymbol}{formatNumber(selectedGoal.savedAmount || 0, lang)}</span>
                      </div>
                      <div className="px-2">
                        <span className={lang === 'bn' ? 'text-[10px] font-medium tracking-normal text-slate-500 dark:text-slate-400 block' : 'micro-mono-label font-medium block'}>{t.remaining}</span>
                        <span className="text-sm sm:text-base font-medium font-mono text-rose-600 dark:text-rose-400 mt-0.5 block truncate">{currencySymbol}{formatNumber(Math.max(0, selectedGoal.targetAmount - (selectedGoal.savedAmount || 0)), lang)}</span>
                      </div>
                    </div>

                    <div className="space-y-1.5 pt-2 border-t border-slate-900/[0.06] dark:border-white/[0.06]">
                      <div className="flex items-center justify-between text-xs font-medium">
                        <span className="text-slate-600 dark:text-slate-300 text-[11px] font-mono">
                          {Math.min(100, Math.round(((selectedGoal.savedAmount || 0) / (selectedGoal.targetAmount || 1)) * 100))}% {lang === 'bn' ? 'সম্পন্ন' : 'achieved'}
                          {selectedGoal.status !== 'active' && (
                            <span className="text-slate-400 ml-1.5">
                              · {selectedGoal.status === 'completed' ? (lang === 'bn' ? 'সম্পন্ন' : 'Completed') : (lang === 'bn' ? 'বাতিল' : 'Cancelled')}
                            </span>
                          )}
                        </span>
                        {selectedGoal.installmentAmount && selectedGoal.installmentAmount > 0 && (
                          <span className="text-slate-600 dark:text-slate-300 text-[11px] font-medium font-mono">
                            {currencySymbol}{formatNumber(selectedGoal.installmentAmount, lang)} / {selectedGoal.frequency === 'daily' ? t.daily : selectedGoal.frequency === 'weekly' ? t.weekly : selectedGoal.frequency === 'monthly' ? t.monthly : t.flexible}
                          </span>
                        )}
                      </div>
                      <div className="w-full h-[5px] rounded-full bg-slate-900/[0.06] dark:bg-white/[0.08] overflow-hidden">
                        {(() => {
                          const pctVal = Math.min(100, Math.round(((selectedGoal.savedAmount || 0) / (selectedGoal.targetAmount || 1)) * 100));
                          if (pctVal <= 0) return null;
                          const isCompleted = selectedGoal.status === 'completed';
                          const isSavings = selectedGoal.type === 'savings';
                          const barColor = isCompleted
                            ? 'var(--ledger-green, #10b981)'
                            : isSavings
                              ? 'var(--accent-color)'
                              : 'var(--ledger-red, #f43f5e)';
                          return (
                            <div
                              className="h-full rounded-full progress-bar-texture dash-anim-bar-x transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                              style={{
                                width: `${pctVal}%`,
                                backgroundColor: barColor,
                              }}
                            />
                          );
                        })()}
                      </div>
                    </div>
                  </>
                )}

                {/* Customer & Editable Notes */}
                <div className="pt-2.5 border-t border-slate-900/[0.06] dark:border-white/[0.06] space-y-2">
                  {selectedGoal.customerName && (
                    <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                      <span className="font-medium flex items-center gap-1.5 text-xs">
                        <SolarIcon icon={UserRoundedIcon} className="w-3.5 h-3.5 text-slate-500" />
                        <span className="text-slate-900 dark:text-white">{selectedGoal.customerName}</span>
                      </span>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className={lang === 'bn' ? 'text-[10px] font-medium tracking-normal text-slate-500 dark:text-slate-400' : 'micro-mono-label font-medium'}>
                        {t.notes}
                      </span>
                      {!isEditingGoalNotes && (
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('single');
                            setEditedGoalNotes(cleanSelectedGoalNotes);
                            setIsEditingGoalNotes(true);
                          }}
                          className="px-2.5 py-1 rounded-full text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white bg-slate-900/[0.04] dark:bg-white/[0.06] flex items-center gap-1 cursor-pointer transition-colors"
                          title={lang === 'bn' ? 'নোট সম্পাদনা করুন' : 'Edit Notes'}
                        >
                          <SolarIcon icon={PenIcon} className="w-3 h-3" />
                          <span>{lang === 'bn' ? 'সম্পাদনা' : 'Edit'}</span>
                        </button>
                      )}
                    </div>

                    {isEditingGoalNotes ? (
                      <form onSubmit={handleSaveGoalNotes} className="space-y-2">
                        <textarea
                          rows={2}
                          value={editedGoalNotes}
                          ref={(el) => {
                            if (el) {
                              el.style.height = 'auto';
                              el.style.height = `${Math.max(54, el.scrollHeight)}px`;
                            }
                          }}
                          onChange={(e) => {
                            setEditedGoalNotes(e.target.value);
                            e.target.style.height = 'auto';
                            e.target.style.height = `${Math.max(54, e.target.scrollHeight)}px`;
                          }}
                          placeholder=""
                          autoFocus
                          className={`${glassFieldCls} min-h-[54px] text-xs font-medium resize-none overflow-hidden leading-relaxed block`}
                        />
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setIsEditingGoalNotes(false)}
                            className="px-3.5 py-1.5 bg-slate-900/[0.05] dark:bg-white/[0.07] text-slate-700 dark:text-slate-300 font-medium rounded-full text-xs cursor-pointer transition-colors"
                          >
                            {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                          </button>
                          <button
                            type="submit"
                            disabled={isSavingGoalNotes}
                            className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded-full text-xs cursor-pointer transition-colors"
                          >
                            {lang === 'bn' ? 'সেভ' : 'Save'}
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div
                        onClick={() => {
                          triggerHaptic('single');
                          setEditedGoalNotes(cleanSelectedGoalNotes);
                          setIsEditingGoalNotes(true);
                        }}
                        className="w-full min-h-[36px] px-3 py-2 bg-slate-900/[0.02] dark:bg-white/[0.03] border border-slate-900/[0.06] dark:border-white/[0.06] rounded-xl text-xs text-slate-800 dark:text-slate-200 cursor-pointer transition-colors whitespace-pre-wrap break-words leading-relaxed"
                        title={lang === 'bn' ? 'নোট লিখতে বা পরিবর্তন করতে ট্যাপ করুন' : 'Tap to add or edit description/notes'}
                      >
                        {cleanSelectedGoalNotes || (lang === 'bn' ? 'নোট লিখতে ট্যাপ করুন...' : 'Tap to add note...')}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* EMI & Loan Details Collapsible */}
              {selectedGoalEmiDetails && (
                <div className="surface-subcard rounded-2xl border overflow-hidden">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('single');
                      setIsEmiBreakdownOpen(prev => !prev);
                    }}
                    className="w-full p-3.5 flex items-center justify-between text-left hover:bg-slate-900/[0.03] dark:hover:bg-white/[0.04] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <SolarIcon icon={CardIcon} className="w-4 h-4 text-slate-900 dark:text-white shrink-0" />
                      <span className="text-xs font-medium text-slate-900 dark:text-white truncate">
                        {lang === 'bn' ? 'ইএমআই ও ঋণ বিবরণী' : 'EMI & Loan Breakdown'}
                        {selectedGoalEmiDetails.tenure && (
                          <span className="font-normal text-slate-500 dark:text-slate-400 ml-1.5">
                            · {formatNumber(selectedGoalEmiDetails.tenure, lang)} {selectedGoalEmiDetails.tenureUnit}
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 ml-2">
                      <span className="text-xs font-medium font-mono text-slate-600 dark:text-slate-300">
                        {currencySymbol}{formatNumber(selectedGoalEmiDetails.principal, lang)}
                      </span>
                      <SolarIcon
                        icon={AltArrowDownIcon}
                        className={`w-4 h-4 text-slate-500 transition-transform duration-200 ${
                          isEmiBreakdownOpen ? 'rotate-180 text-slate-900 dark:text-white' : ''
                        }`}
                      />
                    </div>
                  </button>

                  {isEmiBreakdownOpen && (
                    <div className="px-3.5 pb-3.5 pt-2 border-t border-slate-900/[0.06] dark:border-white/[0.06]">
                      <div className="grid grid-cols-2 gap-3 pt-1">
                        <div>
                          <span className={lang === 'bn' ? 'text-[10px] font-medium tracking-normal text-slate-500 dark:text-slate-400 block' : 'micro-mono-label font-medium block'}>
                            {lang === 'bn' ? 'মূল পরিমাণ' : 'Principal Amount'}
                          </span>
                          <span className="text-xs font-medium font-mono text-slate-900 dark:text-white mt-0.5 block">
                            {currencySymbol}{formatNumber(selectedGoalEmiDetails.principal, lang)}
                          </span>
                        </div>

                        <div>
                          <span className={lang === 'bn' ? 'text-[10px] font-medium tracking-normal text-slate-500 dark:text-slate-400 block' : 'micro-mono-label font-medium block'}>
                            {lang === 'bn' ? 'মুনাফা / ফি' : 'Interest / Fee'}
                          </span>
                          <span className="text-xs font-medium font-mono text-rose-600 dark:text-rose-400 mt-0.5 block">
                            {selectedGoalEmiDetails.interestAmount > 0
                              ? `+${currencySymbol}${formatNumber(selectedGoalEmiDetails.interestAmount, lang)}${selectedGoalEmiDetails.interestRate ? ` (${selectedGoalEmiDetails.interestRate}%)` : ''}`
                              : (lang === 'bn' ? '০% (ফি প্রযোজ্য নয়)' : '0% (No Fee)')}
                          </span>
                        </div>

                        <div>
                          <span className={lang === 'bn' ? 'text-[10px] font-medium tracking-normal text-slate-500 dark:text-slate-400 block' : 'micro-mono-label font-medium block'}>
                            {lang === 'bn' ? 'প্রতি কিস্তি' : 'Installment Rate'}
                          </span>
                          <span className="text-xs font-medium font-mono text-emerald-600 dark:text-emerald-400 mt-0.5 block">
                            {currencySymbol}{formatNumber(selectedGoal.installmentAmount || Math.ceil(selectedGoal.targetAmount / (selectedGoalEmiDetails.tenure || 1)), lang)}
                          </span>
                        </div>

                        <div>
                          <span className={lang === 'bn' ? 'text-[10px] font-medium tracking-normal text-slate-500 dark:text-slate-400 block' : 'micro-mono-label font-medium block'}>
                            {lang === 'bn' ? 'মোট প্রদেয়' : 'Total Payable'}
                          </span>
                          <span className="text-xs font-medium font-mono text-slate-900 dark:text-white mt-0.5 block">
                            {currencySymbol}{formatNumber(selectedGoal.targetAmount, lang)}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Installment & Withdrawal Form Section */}
              {selectedGoal.status === 'active' && (
                <div className="pt-1">
                  {!showInstallmentForm ? (
                    selectedGoal.isOpenEnded ? (
                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('single');
                            setContributionActionType('deposit');
                            setShowInstallmentForm(true);
                          }}
                          className="py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded-full transition-colors flex items-center justify-center gap-1.5 cursor-pointer text-xs sm:text-sm touch-press shadow-md shadow-emerald-600/20"
                        >
                          <SolarIcon icon={AddCircleIcon} className="w-4 h-4" />
                          <span>{lang === 'bn' ? 'টাকা জমা' : 'Deposit'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('single');
                            setContributionActionType('withdrawal');
                            setShowInstallmentForm(true);
                          }}
                          className="py-3 px-4 bg-rose-500/10 hover:bg-rose-500/15 text-rose-600 dark:text-rose-400 font-medium rounded-full transition-colors flex items-center justify-center gap-1.5 cursor-pointer text-xs sm:text-sm touch-press"
                        >
                          <SolarIcon icon={MinusIcon} className="w-4 h-4" />
                          <span>{lang === 'bn' ? 'টাকা উত্তোলন' : 'Withdraw'}</span>
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => {
                          triggerHaptic('single');
                          setContributionActionType('deposit');
                          setShowInstallmentForm(true);
                        }}
                        className="w-full py-3.5 px-4 bg-slate-950 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-200 text-white dark:text-slate-950 font-medium rounded-full transition-colors flex items-center justify-center gap-2 cursor-pointer text-xs sm:text-sm touch-press shadow-sm"
                      >
                        <SolarIcon icon={AddCircleIcon} className="w-4 h-4" />
                        <span>{t.addInstallment}</span>
                      </button>
                    )
                  ) : (
                    <form onSubmit={handleAddContribution} className="space-y-4 bg-slate-900/[0.03] dark:bg-white/[0.04] p-4 rounded-2xl border border-slate-900/[0.07] dark:border-white/[0.08]">
                      <div className="flex items-center justify-between border-b border-slate-900/[0.06] dark:border-white/[0.06] pb-2.5">
                        <span className="font-medium text-sm text-slate-950 dark:text-white flex items-center gap-2">
                          {contributionActionType === 'withdrawal' ? (
                            <>
                              <SolarIcon icon={ArrowRightUpIcon} className="w-4 h-4 text-rose-500" />
                              <span>{lang === 'bn' ? 'উন্মুক্ত সঞ্চয় থেকে টাকা উত্তোলন' : 'Withdraw from Flexible Savings'}</span>
                            </>
                          ) : (
                            <>
                              <SolarIcon icon={ArrowLeftDownIcon} className="w-4 h-4 text-emerald-500" />
                              <span>{selectedGoal.isOpenEnded ? (lang === 'bn' ? 'উন্মুক্ত সঞ্চয়ে টাকা জমা' : 'Deposit into Flexible Savings') : t.addInstallment}</span>
                            </>
                          )}
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowInstallmentForm(false)}
                          className="w-7 h-7 rounded-full bg-slate-900/[0.05] dark:bg-white/[0.08] text-slate-500 hover:text-slate-950 dark:hover:text-white flex items-center justify-center cursor-pointer transition-colors"
                        >
                          <SolarIcon icon={CloseCircleIcon} className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="space-y-1.5">
                        <label className={`${glassLabelCls} block`}>
                          {contributionActionType === 'withdrawal'
                            ? (lang === 'bn' ? 'উত্তোলনের পরিমাণ *' : 'Withdrawal Amount *')
                            : `${t.amountPaid} *`}
                        </label>
                        <div className="relative">
                          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-lg font-display font-light text-slate-400 select-none pointer-events-none">
                            {currencySymbol}
                          </span>
                          <input
                            ref={installmentInputRef}
                            type="text"
                            required
                            autoFocus
                            inputMode={numpadDecimalMode}
                            data-numpad="true"
                            placeholder="0"
                            value={installmentInput}
                            onChange={(e) => handleAmountChange(e.target.value, setInstallmentInput)}
                            className="w-full pl-9 pr-4 py-3 bg-slate-900/[0.03] dark:bg-white/[0.04] border border-slate-900/[0.09] dark:border-white/[0.1] rounded-2xl font-display font-medium text-xl text-slate-950 dark:text-white focus:outline-none transition-colors"
                          />
                        </div>

                        {contributionActionType === 'withdrawal' ? (
                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic('single');
                              setInstallmentInput(formatIndianNumberString(String(selectedGoal.savedAmount || 0)));
                            }}
                            className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-1 pt-1 cursor-pointer"
                          >
                            <span>
                              {lang === 'bn' ? 'সর্বোচ্চ ব্যালেন্স তুলুন' : 'Withdraw Full Balance'} ({currencySymbol}{formatNumber(selectedGoal.savedAmount || 0, lang)})
                            </span>
                          </button>
                        ) : selectedGoal.installmentAmount && selectedGoal.installmentAmount > 0 ? (
                          (() => {
                            const regularAmount = selectedGoal.installmentAmount;
                            const isRegularFilled = parseAmount(installmentInput) === regularAmount;
                            return (
                              <label
                                htmlFor="fill_regular_installment_checkbox"
                                className="w-full flex items-center text-left gap-2.5 mt-2 p-3 rounded-2xl surface-subcard hover:bg-slate-200/50 dark:hover:bg-white/[0.06] border-[1.5px] border-slate-300/85 dark:border-white/[0.16] cursor-pointer transition-colors select-none touch-press"
                              >
                                <input
                                  id="fill_regular_installment_checkbox"
                                  type="checkbox"
                                  checked={isRegularFilled}
                                  onChange={(e) => {
                                    triggerHaptic('single');
                                    if (e.target.checked) {
                                      setInstallmentInput(formatIndianNumberString(String(regularAmount)));
                                    } else {
                                      setInstallmentInput('');
                                    }
                                  }}
                                  className="sr-only"
                                />
                                <span
                                  aria-hidden="true"
                                  className={`w-4 h-4 rounded-md border-[1.5px] flex items-center justify-center shrink-0 transition-colors ${
                                    isRegularFilled
                                      ? 'bg-emerald-600 border-emerald-600 text-white'
                                      : 'border-emerald-600/65 dark:border-emerald-400/65 bg-white/70 dark:bg-white/[0.05]'
                                  }`}
                                >
                                  {isRegularFilled && <SolarIcon icon={CheckCircleIcon} className="w-3 h-3" />}
                                </span>
                                <span className="text-xs font-medium text-slate-800 dark:text-slate-200 select-none">
                                  {lang === 'bn' ? 'নির্ধারিত কিস্তি বসান' : 'Fill regular installment'} ({currencySymbol}{formatNumber(regularAmount, lang)})
                                </span>
                              </label>
                            );
                          })()
                        ) : null}

                        <div className="flex flex-wrap gap-1.5 pt-1.5">
                          {[500, 1000, 2000, 5000].map(val => (
                            <button
                              key={val}
                              type="button"
                              onClick={() => {
                                triggerHaptic('single');
                                const cur = parseAmount(installmentInput);
                                setInstallmentInput(formatIndianNumberString(String(cur + val)));
                              }}
                              className="px-3 py-1 bg-slate-900/[0.04] hover:bg-slate-900/[0.08] dark:bg-white/[0.06] dark:hover:bg-white/[0.11] text-slate-900 dark:text-white font-mono font-medium rounded-full transition-colors text-xs cursor-pointer touch-press"
                            >
                              +{formatNumber(val, lang)}
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic('tick');
                              setInstallmentInput('');
                            }}
                            className="px-3 py-1 bg-rose-500/10 text-rose-600 dark:text-rose-400 font-medium rounded-full transition-colors text-xs cursor-pointer touch-press"
                          >
                            {lang === 'bn' ? 'মুছুন' : 'Clear'}
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className={`${glassLabelCls} block`}>
                          {lang === 'bn' ? 'নোট / বিবরণ (ঐচ্ছিক)' : 'Note / Description (Optional)'}
                        </label>
                        <input
                          type="text"
                          placeholder={
                            contributionActionType === 'withdrawal'
                              ? (lang === 'bn' ? 'যেমন: জরুরি খরচ, কেনাকাটা' : 'e.g. Shopping, emergency expense')
                              : (lang === 'bn' ? 'যেমন: অতিরিক্ত নগদ জমা, সঞ্চয়' : 'e.g. Cash deposit, monthly surplus')
                          }
                          value={installmentNote}
                          onChange={(e) => setInstallmentNote(e.target.value)}
                          className={`${glassFieldCls} font-medium text-sm`}
                        />
                      </div>

                      {selectedGoal.customerId && (
                        <div className="flex items-start gap-2.5 pt-1">
                          <input
                            type="checkbox"
                            id="ledger_sync_checkbox"
                            checked={syncToLedger}
                            onChange={(e) => setSyncToLedger(e.target.checked)}
                            className="w-4 h-4 accent-emerald-600 rounded cursor-pointer mt-0.5"
                          />
                          <label htmlFor="ledger_sync_checkbox" className="text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer select-none leading-normal">
                            {contributionActionType === 'withdrawal'
                              ? (lang === 'bn' ? 'গ্রাহকের খতিয়ানে বাকি/প্রদান হিসেবে যুক্ত করুন' : "Record as Due/Withdrawal in Customer's Ledger")
                              : `${t.recordTxInLedger} (${selectedGoal.customerName || (lang === 'bn' ? 'গ্রাহকের খাতা' : "Customer's Ledger")})`}
                          </label>
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className={`w-full py-3 font-medium rounded-full transition-colors cursor-pointer text-xs flex items-center justify-center gap-2 touch-press ${
                          contributionActionType === 'withdrawal'
                            ? 'bg-rose-600 hover:bg-rose-700 text-white'
                            : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        } ${isSubmitting ? 'opacity-70 cursor-not-allowed' : ''}`}
                      >
                        {isSubmitting ? (
                          <span className="flex items-center gap-2">
                            <LoadingSpinner size="sm" />
                            {t.saving}
                          </span>
                        ) : contributionActionType === 'withdrawal' ? (
                          lang === 'bn' ? 'উত্তোলন সম্পন্ন করুন' : 'Confirm Withdrawal'
                        ) : (
                          lang === 'bn' ? 'জমা সম্পন্ন করুন' : 'Confirm Deposit'
                        )}
                      </button>
                    </form>
                  )}
                </div>
              )}

              {/* Contribution Timeline */}
              <div className="space-y-2.5">
                <span className={`${glassLabelCls} block`}>
                  {selectedGoal.isOpenEnded
                    ? (lang === 'bn' ? 'জমা ও উত্তোলনের বিবরণী' : 'Savings & Withdrawal Ledger')
                    : (lang === 'bn' ? 'জমার বিবরণী' : 'Contribution Ledger')} ({selectedGoal.contributions?.length || 0})
                </span>

                <div className="surface-subcard border rounded-2xl overflow-hidden">
                  <div className="max-h-[220px] overflow-y-auto divide-y divide-slate-900/[0.06] dark:divide-white/[0.06]">
                    {(!selectedGoal.contributions || selectedGoal.contributions.length === 0) ? (
                      <div className="p-6 text-center text-xs font-medium text-slate-500 dark:text-slate-400 flex flex-col items-center gap-1.5">
                        <SolarIcon icon={BillListIcon} className="w-7 h-7 text-slate-400" />
                        {lang === 'bn' ? 'কোন জমা বা উত্তোলনের রেকর্ড পাওয়া যায়নি' : 'No records logged yet'}
                      </div>
                    ) : (
                      [...selectedGoal.contributions].reverse().map((c, index) => {
                        const contribKey = c.id || c.date || index;
                        const isWithdrawal = c.type === 'withdrawal';
                        return (
                          <div key={contribKey} className="p-3 sm:px-3.5 flex items-center justify-between gap-3 text-xs hover:bg-slate-900/[0.03] dark:hover:bg-white/[0.04] transition-colors">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                {isWithdrawal ? (
                                  <SolarIcon icon={ArrowRightUpIcon} className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                                ) : (
                                  <SolarIcon icon={ArrowLeftDownIcon} className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                )}
                                <span className="font-medium text-slate-900 dark:text-white truncate text-xs sm:text-sm">
                                  {c.note || (isWithdrawal ? (lang === 'bn' ? 'টাকা উত্তোলন' : 'Withdrawal') : (lang === 'bn' ? 'কিস্তি জমা' : 'Deposit Added'))}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                {new Date(c.date).toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US', { month: 'short', day: 'numeric', year: 'numeric' })} · {new Date(c.date).toLocaleTimeString(lang === 'bn' ? 'bn-BD' : 'en-US', { hour: '2-digit', minute: '2-digit' })}
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className={`font-medium font-mono text-sm flex items-center gap-0.5 ${
                                isWithdrawal
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-emerald-600 dark:text-emerald-400'
                              }`}>
                                {isWithdrawal ? `-${currencySymbol}${formatNumber(c.amount, lang)}` : `+${currencySymbol}${formatNumber(c.amount, lang)}`}
                              </span>
                              <div className="flex items-center gap-0.5 pl-1.5 border-l border-slate-900/[0.07] dark:border-white/[0.08]">
                                {editGoalContribution && (
                                  <button
                                    type="button"
                                    onClick={() => openEditContributionModal(c)}
                                    className="w-7 h-7 rounded-full text-slate-400 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08] flex items-center justify-center transition-colors cursor-pointer"
                                    title={lang === 'bn' ? 'সম্পাদনা করুন' : 'Edit'}
                                  >
                                    <SolarIcon icon={PenIcon} className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                {deleteGoalContribution && (
                                  <button
                                    type="button"
                                    onClick={() => openDeleteContributionModal(c)}
                                    className="w-7 h-7 rounded-full text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 flex items-center justify-center transition-colors cursor-pointer"
                                    title={lang === 'bn' ? 'মুছে ফেলুন' : 'Delete'}
                                  >
                                    <SolarIcon icon={TrashBinMinimalisticIcon} className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>

              {selectedGoal.status === 'active' ? (
                <div className="flex justify-center pt-2">
                  <button
                    type="button"
                    onClick={openCancelGoalConfirm}
                    className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                  >
                    {lang === 'bn' ? 'রিজার্ভ বাতিল করুন' : 'Cancel this Reserve'}
                  </button>
                </div>
              ) : (
                <div className="flex justify-center pt-2">
                  <button
                    type="button"
                    onClick={openReactivateGoalConfirm}
                    className="text-xs font-medium text-slate-900 dark:text-white cursor-pointer hover:underline flex items-center gap-1.5"
                  >
                    <SolarIcon icon={RestartIcon} className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'রিজার্ভ পুনরায় চালু করুন' : 'Reactivate this Reserve'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
          </div>
        </ModalPortal>
      )}

      {/* ── REACTIVATION CONFIRMATION POPUP ── */}
      {showReactivateConfirm && selectedGoal && (
        <ModalPortal lockScroll={false}>
          <div className="fixed inset-0 z-[130] flex items-end sm:items-center justify-center p-0 sm:p-4 no-select overflow-hidden">
            <div
              className="absolute inset-0 bg-slate-950/30 dark:bg-black/42 animate-backdrop-blur"
              onClick={closeReactivateGoalConfirm}
            />
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-slide-up relative z-10 glass-modal w-full sm:max-w-sm rounded-t-[2rem] sm:rounded-3xl border shadow-2xl p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-6 max-h-[90dvh] overflow-y-auto hide-scrollbar"
            >
              <div className="flex justify-center pb-3 sm:hidden">
                <div className="w-10 h-1 rounded-full bg-slate-900/15 dark:bg-white/20 mx-auto" />
              </div>
            <div className="text-center mb-6">
              <div className="w-12 h-12 bg-slate-900/[0.05] dark:bg-white/[0.08] rounded-full flex items-center justify-center mx-auto mb-3">
                <SolarIcon icon={RestartIcon} className="w-5 h-5 text-slate-900 dark:text-white" />
              </div>
              <h3 className="font-display text-lg font-medium text-slate-950 dark:text-white mb-1.5">
                {lang === 'bn' ? 'রিজার্ভ পুনরায় চালুকরণ' : 'Reactivate Reserve'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {lang === 'bn'
                  ? 'আপনি কি নিশ্চিত এই রিজার্ভটি পুনরায় চলমান তালিকায় ফিরিয়ে নিতে চান?'
                  : 'Are you sure you want to restore this reserve back to your active list?'}
              </p>

              <div className="bg-slate-900/[0.03] dark:bg-white/[0.04] border border-slate-900/[0.07] dark:border-white/[0.08] rounded-2xl p-3.5 text-left space-y-2 mt-4 text-xs">
                <div className="flex justify-between items-baseline">
                  <span className={glassLabelCls}>{lang === 'bn' ? 'রিজার্ভ' : 'Reserve'}</span>
                  <span className="font-medium text-slate-900 dark:text-white truncate max-w-[180px]">{selectedGoal.title}</span>
                </div>
                <div className="flex justify-between items-baseline">
                  <span className={glassLabelCls}>{lang === 'bn' ? 'লক্ষ্যমাত্রা' : 'Target'}</span>
                  <span className="font-medium font-mono text-slate-900 dark:text-white">{currencySymbol} {formatNumber(selectedGoal.targetAmount, lang)}</span>
                </div>
                <div className="flex justify-between items-baseline">
                  <span className={glassLabelCls}>{lang === 'bn' ? 'জমা হয়েছে' : 'Saved'}</span>
                  <span className="font-medium font-mono text-emerald-600 dark:text-emerald-400">{currencySymbol} {formatNumber(selectedGoal.savedAmount || 0, lang)}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={async () => {
                  triggerHaptic('double');
                  await updateGoalStatus(selectedGoal.id, 'active');
                  setSelectedGoal(prev => prev ? { ...prev, status: 'active' } : null);
                  closeReactivateGoalConfirm();
                  toast.success(lang === 'bn' ? 'রিজার্ভ সফলভাবে পুনরায় চালু হয়েছে' : 'Reserve reactivated successfully');
                }}
                className="w-full py-3 bg-slate-950 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-200 text-white dark:text-slate-950 font-medium rounded-full cursor-pointer transition-colors text-xs touch-press"
              >
                {lang === 'bn' ? 'হ্যাঁ, পুনরায় চালু করুন' : 'Yes, Reactivate Reserve'}
              </button>
              <button
                type="button"
                onClick={closeReactivateGoalConfirm}
                className="w-full py-3 bg-slate-900/[0.05] hover:bg-slate-900/[0.09] dark:bg-white/[0.07] dark:hover:bg-white/[0.12] text-slate-800 dark:text-slate-200 font-medium rounded-full cursor-pointer transition-colors text-xs"
              >
                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
              </button>
            </div>
          </div>
          </div>
        </ModalPortal>
      )}

      {/* ── CANCEL CONFIRMATION POPUP ── */}
      {showCancelConfirm && selectedGoal && (
        <ModalPortal lockScroll={false}>
          <div className="fixed inset-0 z-[130] flex items-end sm:items-center justify-center p-0 sm:p-4 no-select overflow-hidden">
            <div
              className="absolute inset-0 bg-slate-950/30 dark:bg-black/42 animate-backdrop-blur"
              onClick={closeCancelGoalConfirm}
            />
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-slide-up relative z-10 glass-modal w-full sm:max-w-sm rounded-t-[2rem] sm:rounded-3xl border shadow-2xl p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-6 max-h-[90dvh] overflow-y-auto hide-scrollbar"
            >
              <div className="flex justify-center pb-3 sm:hidden">
                <div className="w-10 h-1 rounded-full bg-slate-900/15 dark:bg-white/20 mx-auto" />
              </div>
            <div className="text-center mb-6">
              <div className="w-12 h-12 bg-rose-500/10 rounded-full flex items-center justify-center mx-auto mb-3">
                <SolarIcon icon={DangerTriangleIcon} className="w-5 h-5 text-rose-600 dark:text-rose-400" />
              </div>
              <h3 className="font-display text-lg font-medium text-slate-950 dark:text-white mb-1.5">
                {lang === 'bn' ? 'রিজার্ভ বাতিল নিশ্চিতকরণ' : 'Confirm Reserve Cancellation'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {lang === 'bn'
                  ? 'আপনি কি নিশ্চিতভাবে এই রিজার্ভটি বাতিল করতে চান? এটি আর্কাইভে সংরক্ষিত থাকবে।'
                  : 'Are you sure you want to cancel this reserve? It will be moved to History.'}
              </p>

              <div className="bg-slate-900/[0.03] dark:bg-white/[0.04] border border-slate-900/[0.07] dark:border-white/[0.08] rounded-2xl p-3.5 text-left space-y-2 mt-4 text-xs">
                <div className="flex justify-between items-baseline">
                  <span className={glassLabelCls}>{lang === 'bn' ? 'রিজার্ভ' : 'Reserve'}</span>
                  <span className="font-medium text-slate-900 dark:text-white truncate max-w-[180px]">{selectedGoal.title}</span>
                </div>
                <div className="flex justify-between items-baseline">
                  <span className={glassLabelCls}>{lang === 'bn' ? 'লক্ষ্যমাত্রা' : 'Target'}</span>
                  <span className="font-medium font-mono text-slate-900 dark:text-white">{currencySymbol} {formatNumber(selectedGoal.targetAmount, lang)}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={async () => {
                  triggerHaptic('double');
                  await updateGoalStatus(selectedGoal.id, 'cancelled');
                  closeCancelGoalConfirm();
                  closeGoalDetail();
                  toast.success(lang === 'bn' ? 'রিজার্ভ বাতিল করা হয়েছে' : 'Reserve cancelled');
                }}
                className="w-full py-3 bg-rose-600 hover:bg-rose-700 text-white font-medium rounded-full cursor-pointer transition-colors text-xs touch-press"
              >
                {lang === 'bn' ? 'হ্যাঁ, বাতিল করুন' : 'Yes, Cancel Reserve'}
              </button>
              <button
                type="button"
                onClick={closeCancelGoalConfirm}
                className="w-full py-3 bg-slate-900/[0.05] hover:bg-slate-900/[0.09] dark:bg-white/[0.07] dark:hover:bg-white/[0.12] text-slate-800 dark:text-slate-200 font-medium rounded-full cursor-pointer transition-colors text-xs"
              >
                {lang === 'bn' ? 'না, ফেরত যান' : 'No, Go Back'}
              </button>
            </div>
          </div>
          </div>
        </ModalPortal>
      )}

      {/* ── DELETE CONFIRMATION POPUP ── */}
      {showDeleteConfirm && selectedGoal && (
        <ModalPortal lockScroll={false}>
          <div className="fixed inset-0 z-[130] flex items-end sm:items-center justify-center p-0 sm:p-4 no-select overflow-hidden">
            <div
              className="absolute inset-0 bg-slate-950/30 dark:bg-black/42 animate-backdrop-blur"
              onClick={closeDeleteGoalConfirm}
            />
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-slide-up relative z-10 glass-modal w-full sm:max-w-sm rounded-t-[2rem] sm:rounded-3xl border shadow-2xl p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-6 max-h-[90dvh] overflow-y-auto hide-scrollbar"
            >
              <div className="flex justify-center pb-3 sm:hidden">
                <div className="w-10 h-1 rounded-full bg-slate-900/15 dark:bg-white/20 mx-auto" />
              </div>
            <div className="text-center mb-6">
              <div className="w-12 h-12 bg-rose-500/10 rounded-full flex items-center justify-center mx-auto mb-3">
                <SolarIcon icon={TrashBinMinimalisticIcon} className="w-5 h-5 text-rose-600 dark:text-rose-400" />
              </div>
              <h3 className="font-display text-lg font-medium text-slate-950 dark:text-white mb-1.5">
                {lang === 'bn' ? 'রিজার্ভ স্থায়ীভাবে মুছুন' : 'Delete Reserve Permanently'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {lang === 'bn'
                  ? 'আপনি কি নিশ্চিত এই রিজার্ভটি চিরতরে মুছে ফেলতে চান? এর কিস্তির সকল তথ্য চিরতরে মুছে যাবে।'
                  : 'Are you sure you want to delete this reserve permanently? All contribution records will be permanently lost.'}
              </p>

              <div className="bg-slate-900/[0.03] dark:bg-white/[0.04] border border-slate-900/[0.07] dark:border-white/[0.08] rounded-2xl p-3.5 text-left space-y-2 mt-4 text-xs">
                <div className="flex justify-between items-baseline">
                  <span className={glassLabelCls}>{lang === 'bn' ? 'রিজার্ভ' : 'Reserve'}</span>
                  <span className="font-medium text-slate-900 dark:text-white truncate max-w-[180px]">{selectedGoal.title}</span>
                </div>
                <div className="flex justify-between items-baseline">
                  <span className={glassLabelCls}>{lang === 'bn' ? 'লক্ষ্যমাত্রা' : 'Target'}</span>
                  <span className="font-medium font-mono text-slate-900 dark:text-white">{currencySymbol} {formatNumber(selectedGoal.targetAmount, lang)}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={async () => {
                  triggerHaptic('double');
                  await deleteGoal(selectedGoal.id);
                  closeDeleteGoalConfirm();
                  closeGoalDetail();
                  toast.success(lang === 'bn' ? 'রিজার্ভ মুছে ফেলা হয়েছে' : 'Reserve deleted successfully');
                }}
                className="w-full py-3 bg-rose-600 hover:bg-rose-700 text-white font-medium rounded-full cursor-pointer transition-colors text-xs touch-press"
              >
                {lang === 'bn' ? 'হ্যাঁ, স্থায়ীভাবে মুছুন' : 'Yes, Delete Permanently'}
              </button>
              <button
                type="button"
                onClick={closeDeleteGoalConfirm}
                className="w-full py-3 bg-slate-900/[0.05] hover:bg-slate-900/[0.09] dark:bg-white/[0.07] dark:hover:bg-white/[0.12] text-slate-800 dark:text-slate-200 font-medium rounded-full cursor-pointer transition-colors text-xs"
              >
                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
              </button>
            </div>
          </div>
          </div>
        </ModalPortal>
      )}

      {/* ── EMI NOTIFICATION REMINDER MODAL ── */}
      {emiReminderGoal && (
        <ModalPortal lockScroll={false}>
          <div className="fixed inset-0 z-[130] flex items-end sm:items-center justify-center p-0 sm:p-4 no-select overflow-hidden">
            <div className="absolute inset-0 bg-slate-950/30 dark:bg-black/42 animate-backdrop-blur" onClick={closeEmiReminderModal} />

            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-slide-up glass-modal w-full sm:max-w-md rounded-t-[2rem] sm:rounded-3xl border shadow-2xl overflow-hidden max-h-[90dvh] flex flex-col relative z-10"
            >
              <div className="flex justify-center pt-3 pb-1 sm:hidden shrink-0">
                <div className="w-10 h-1 rounded-full bg-slate-900/15 dark:bg-white/20 mx-auto" />
              </div>

              <div className="px-5 py-3.5 border-b border-slate-900/[0.06] dark:border-white/[0.06] flex items-center justify-between shrink-0">
                <div>
                  <h3 className="font-display text-lg font-medium text-slate-950 dark:text-white leading-tight">
                    {lang === 'bn' ? 'কিস্তি রিমাইন্ডার' : 'Monthly EMI Reminder'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium truncate max-w-[240px] mt-0.5">
                    {emiReminderGoal.title}
                  </p>
                </div>
                <button
                  onClick={closeEmiReminderModal}
                  className="w-8 h-8 rounded-full bg-slate-900/[0.05] hover:bg-slate-900/[0.1] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-slate-500 dark:text-slate-400 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <SolarIcon icon={CloseCircleIcon} className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 min-h-0 p-5 space-y-4 overflow-y-auto hide-scrollbar">
              <div className="p-3.5 bg-slate-900/[0.03] dark:bg-white/[0.04] border border-slate-900/[0.06] dark:border-white/[0.06] rounded-2xl text-xs text-slate-600 dark:text-slate-300 font-medium flex items-start gap-2.5 leading-relaxed">
                <SolarIcon icon={InfoCircleIcon} className="w-4 h-4 shrink-0 text-slate-900 dark:text-white mt-0.5" />
                <span>
                  {lang === 'bn'
                    ? 'প্রতি মাসে আপনার কিস্তির নির্ধারিত তারিখের ৭ দিন আগে থেকে প্রতিদিন নোটিফিকেশন অ্যালার্ট পাঠানো হবে যাতে সময়মতো কিস্তি পরিশোধ করা যায়।'
                    : 'A notification will be sent each day 7 days prior to remind you that your upcoming monthly EMI installment is due.'}
                </span>
              </div>

              <div className="bg-slate-900/[0.03] dark:bg-white/[0.04] border border-slate-900/[0.07] dark:border-white/[0.08] p-3.5 rounded-2xl flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className={`${glassLabelCls} block`}>
                    {lang === 'bn' ? 'কিস্তির পরিমাণ' : 'Installment Amount'}
                  </span>
                  <span className="text-base font-medium font-mono text-slate-950 dark:text-white">
                    {currencySymbol}{formatNumber(emiReminderGoal.installmentAmount || emiReminderGoal.targetAmount, lang)}
                  </span>
                </div>
                <div className="text-right">
                  <span className={`${glassLabelCls} block`}>
                    {lang === 'bn' ? 'ধরন' : 'Type'}
                  </span>
                  <span className="text-xs font-medium text-slate-900 dark:text-white uppercase">
                    {emiReminderGoal.type === 'deposit' ? 'Installment' : 'Reserve'}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className={`${glassLabelCls} flex items-center gap-1.5`}>
                  <SolarIcon icon={CalendarMarkIcon} className="w-3.5 h-3.5 text-slate-900 dark:text-white" />
                  {lang === 'bn' ? 'প্রতি মাসের কিস্তির তারিখ' : 'Day of Month for EMI'} *
                </label>
                <NativeDayOfMonthPicker
                  value={emiDueDay}
                  onChange={setEmiDueDay}
                  lang={lang}
                  title={lang === 'bn' ? 'প্রতি মাসের কিস্তির তারিখ' : 'Day of Month for EMI'}
                  triggerClassName={`${glassFieldCls} text-sm font-medium cursor-pointer flex items-center justify-between gap-2 text-left touch-press`}
                />
              </div>

              <div className="space-y-1.5">
                <label className={`${glassLabelCls} flex items-center gap-1.5`}>
                  <SolarIcon icon={BellIcon} className="w-3.5 h-3.5 text-slate-900 dark:text-white" />
                  {lang === 'bn' ? 'নোটিফিকেশন অ্যালার্টের সময়' : 'Notification Alert Time'}
                </label>
                <NativeTimePicker
                  value={emiAlertTime}
                  onChange={setEmiAlertTime}
                  lang={lang}
                  title={lang === 'bn' ? 'নোটিফিকেশন অ্যালার্টের সময়' : 'Notification Alert Time'}
                  triggerClassName={`${glassFieldCls} text-sm font-mono font-medium flex items-center justify-between gap-2 cursor-pointer text-left touch-press`}
                />
              </div>

              {reminders.some(r => r.goalId === emiReminderGoal.id && r.active) && (
                <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl text-xs text-slate-900 dark:text-white font-medium flex items-center gap-2">
                  <SolarIcon icon={CheckCircleIcon} className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>
                    {lang === 'bn'
                      ? 'এই কিস্তির রিমাইন্ডার বর্তমানে সক্রিয় রয়েছে।'
                      : 'An EMI reminder is currently active for this goal.'}
                  </span>
                </div>
              )}
            </div>

            <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-5 border-t border-slate-900/[0.06] dark:border-white/[0.06] bg-white/90 dark:bg-[#111214]/90 space-y-2 shrink-0">
              <button
                type="button"
                disabled={isSavingEmiReminder}
                onClick={handleSaveEmiReminder}
                className="w-full py-3 bg-slate-950 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-200 text-white dark:text-slate-950 font-medium rounded-full text-xs cursor-pointer transition-colors flex items-center justify-center gap-2 touch-press disabled:opacity-70"
              >
                {isSavingEmiReminder ? (
                  <LoadingSpinner size="sm" />
                ) : (
                  <SolarIcon icon={BellIcon} className="w-4 h-4" />
                )}
                {reminders.some(r => r.goalId === emiReminderGoal.id && r.active)
                  ? (lang === 'bn' ? 'রিমাইন্ডার আপডেট করুন' : 'Update EMI Reminder')
                  : (lang === 'bn' ? 'কিস্তির অ্যালার্ট চালু করুন' : 'Enable EMI Reminder')}
              </button>

              {reminders.some(r => r.goalId === emiReminderGoal.id) && (
                <button
                  type="button"
                  onClick={handleRemoveEmiReminder}
                  className="w-full py-3 bg-rose-500/10 hover:bg-rose-500/15 text-rose-600 dark:text-rose-400 font-medium rounded-full text-xs cursor-pointer transition-colors"
                >
                  {lang === 'bn' ? 'রিমাইন্ডার বন্ধ করুন' : 'Turn Off Reminder'}
                </button>
              )}

              <button
                type="button"
                onClick={closeEmiReminderModal}
                className="w-full py-3 bg-slate-900/[0.05] hover:bg-slate-900/[0.09] dark:bg-white/[0.07] dark:hover:bg-white/[0.12] text-slate-800 dark:text-slate-200 font-medium rounded-full text-xs cursor-pointer transition-colors"
              >
                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
              </button>
            </div>
          </div>
          </div>
        </ModalPortal>
      )}

      {/* ── EDIT CONTRIBUTION MODAL ── */}
      {editingContribution && selectedGoal && (
        <ModalPortal lockScroll={false}>
          <div className="fixed inset-0 z-[130] flex items-end sm:items-center justify-center p-0 sm:p-4 no-select overflow-hidden">
            <div
              className="absolute inset-0 bg-slate-950/30 dark:bg-black/42 animate-backdrop-blur"
              onClick={closeEditContributionModal}
            />
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-slide-up relative z-10 glass-modal w-full sm:max-w-md rounded-t-[2rem] sm:rounded-3xl border shadow-2xl p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-6 max-h-[90dvh] overflow-y-auto hide-scrollbar"
            >
              <div className="flex justify-center pb-3 sm:hidden">
                <div className="w-10 h-1 rounded-full bg-slate-900/15 dark:bg-white/20 mx-auto" />
              </div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-900/[0.06] dark:border-white/[0.06] mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 bg-slate-900/[0.05] dark:bg-white/[0.08] rounded-full flex items-center justify-center text-slate-900 dark:text-white">
                  <SolarIcon icon={PenIcon} className="w-3.5 h-3.5" />
                </div>
                <div>
                  <h3 className="text-sm font-medium text-slate-950 dark:text-white">
                    {lang === 'bn' ? 'জমার বিবরণ সম্পাদনা' : 'Edit Contribution'}
                  </h3>
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate max-w-[200px]">
                    {selectedGoal.title}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeEditContributionModal}
                className="w-8 h-8 rounded-full bg-slate-900/[0.05] dark:bg-white/[0.08] text-slate-500 hover:text-slate-950 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <SolarIcon icon={CloseCircleIcon} className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEditContribution} className="space-y-3.5">
              <div>
                <label className={`${glassLabelCls} block mb-1.5`}>
                  {lang === 'bn' ? `জমার পরিমাণ (${currencySymbol})` : `Deposit Amount (${currencySymbol})`} *
                </label>
                <input
                  type="text"
                  inputMode={numpadDecimalMode}
                  data-numpad="true"
                  required
                  value={editContribAmount}
                  onChange={(e) => handleAmountChange(e.target.value, setEditContribAmount)}
                  placeholder="0.00"
                  className={`${glassFieldCls} text-base font-mono font-medium`}
                  autoFocus
                />
              </div>

              <div>
                <label className={`${glassLabelCls} block mb-1.5`}>
                  {lang === 'bn' ? 'বিবরণ / নোট' : 'Note / Description'}
                </label>
                <input
                  type="text"
                  value={editContribNote}
                  onChange={(e) => setEditContribNote(e.target.value)}
                  placeholder={lang === 'bn' ? 'যেমন: ১ম কিস্তি' : 'e.g. 1st installment'}
                  className={`${glassFieldCls} text-sm font-medium`}
                />
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={closeEditContributionModal}
                  className="flex-1 py-3 bg-slate-900/[0.05] hover:bg-slate-900/[0.09] dark:bg-white/[0.07] dark:hover:bg-white/[0.12] text-slate-800 dark:text-slate-200 font-medium rounded-full text-xs cursor-pointer transition-colors"
                >
                  {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={isSavingEditContrib}
                  className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded-full text-xs cursor-pointer transition-colors flex items-center justify-center gap-2 touch-press"
                >
                  {isSavingEditContrib ? (
                    <span className="flex items-center gap-2">
                      <LoadingSpinner size="xs" />
                      {t.saving}
                    </span>
                  ) : (
                    lang === 'bn' ? 'আপডেট করুন' : 'Update Deposit'
                  )}
                </button>
              </div>
            </form>
          </div>
          </div>
        </ModalPortal>
      )}

      {/* ── DELETE CONTRIBUTION CONFIRMATION MODAL ── */}
      {deletingContribution && selectedGoal && (
        <ModalPortal lockScroll={false}>
          <div className="fixed inset-0 z-[130] flex items-end sm:items-center justify-center p-0 sm:p-4 no-select overflow-hidden">
            <div
              className="absolute inset-0 bg-slate-950/30 dark:bg-black/42 animate-backdrop-blur"
              onClick={closeDeleteContributionModal}
            />
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-slide-up relative z-10 glass-modal w-full sm:max-w-sm rounded-t-[2rem] sm:rounded-3xl border shadow-2xl p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-6 max-h-[90dvh] overflow-y-auto hide-scrollbar"
            >
              <div className="flex justify-center pb-3 sm:hidden">
                <div className="w-10 h-1 rounded-full bg-slate-900/15 dark:bg-white/20 mx-auto" />
              </div>
            <div className="text-center mb-5">
              <div className="w-12 h-12 bg-rose-500/10 rounded-full flex items-center justify-center mx-auto mb-3">
                <SolarIcon icon={TrashBinMinimalisticIcon} className="w-5 h-5 text-rose-600 dark:text-rose-400" />
              </div>
              <h3 className="font-display text-lg font-medium text-slate-950 dark:text-white mb-1">
                {lang === 'bn' ? 'জমা মুছে ফেলুন' : 'Delete Contribution'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {lang === 'bn'
                  ? 'আপনি কি নিশ্চিত এই জমার রেকর্ডটি মুছে ফেলতে চান? এটি লক্ষ্যের মোট জমা থেকে বাদ দেওয়া হবে।'
                  : 'Are you sure you want to delete this contribution? It will be deducted from your total saved amount.'}
              </p>

              <div className="bg-slate-900/[0.03] dark:bg-white/[0.04] border border-slate-900/[0.07] dark:border-white/[0.08] rounded-2xl p-3.5 text-left space-y-1.5 mt-3 text-xs">
                <div className="flex justify-between items-baseline">
                  <span className={glassLabelCls}>{lang === 'bn' ? 'পরিমাণ' : 'Amount'}</span>
                  <span className="text-sm font-medium font-mono text-rose-600 dark:text-rose-400">{currencySymbol} {formatNumber(deletingContribution.amount, lang)}</span>
                </div>
                <div className="flex justify-between items-baseline">
                  <span className={glassLabelCls}>{lang === 'bn' ? 'বিবরণ' : 'Note'}</span>
                  <span className="font-medium text-slate-900 dark:text-white truncate max-w-[180px]">
                    {deletingContribution.note || (lang === 'bn' ? 'কিস্তি জমা' : 'Installment Added')}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                disabled={isDeletingContrib}
                onClick={handleConfirmDeleteContribution}
                className="w-full py-3 bg-rose-600 hover:bg-rose-700 text-white font-medium rounded-full text-xs cursor-pointer transition-colors flex items-center justify-center gap-2 touch-press"
              >
                {isDeletingContrib ? (
                  <span className="flex items-center gap-2">
                    <LoadingSpinner size="xs" />
                    {lang === 'bn' ? 'মুছে ফেলা হচ্ছে...' : 'Deleting...'}
                  </span>
                ) : (
                  lang === 'bn' ? 'হ্যাঁ, মুছে ফেলুন' : 'Yes, Delete Contribution'
                )}
              </button>

              <button
                type="button"
                onClick={closeDeleteContributionModal}
                className="w-full py-3 bg-slate-900/[0.05] hover:bg-slate-900/[0.09] dark:bg-white/[0.07] dark:hover:bg-white/[0.12] text-slate-800 dark:text-slate-200 font-medium rounded-full text-xs cursor-pointer transition-colors"
              >
                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
              </button>
            </div>
          </div>
          </div>
        </ModalPortal>
      )}

      {/* ── RENAME GOAL POPUP MODAL ── */}
      {isEditingGoalTitle && selectedGoal && (
        <ModalPortal lockScroll={false}>
          <div className="fixed inset-0 z-[130] flex items-end sm:items-center justify-center p-0 sm:p-4 no-select overflow-hidden">
            <div
              className="absolute inset-0 bg-slate-950/30 dark:bg-black/42 animate-backdrop-blur"
              onClick={closeRenameGoal}
            />
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-slide-up relative z-10 glass-modal w-full sm:max-w-md rounded-t-[2rem] sm:rounded-3xl border shadow-2xl p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-6 max-h-[90dvh] overflow-y-auto hide-scrollbar"
            >
              <div className="flex justify-center pb-3 sm:hidden">
                <div className="w-10 h-1 rounded-full bg-slate-900/15 dark:bg-white/20 mx-auto" />
              </div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-900/[0.06] dark:border-white/[0.06] mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 bg-slate-900/[0.05] dark:bg-white/[0.08] rounded-full flex items-center justify-center text-slate-900 dark:text-white">
                  <SolarIcon icon={PenIcon} className="w-3.5 h-3.5" />
                </div>
                <div>
                  <h3 className="text-sm font-medium text-slate-950 dark:text-white">
                    {lang === 'bn' ? 'রিজার্ভের শিরোনাম পরিবর্তন' : 'Rename Reserve'}
                  </h3>
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate max-w-[200px]">
                    {selectedGoal.title}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeRenameGoal}
                className="w-8 h-8 rounded-full bg-slate-900/[0.05] dark:bg-white/[0.08] text-slate-500 hover:text-slate-950 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <SolarIcon icon={CloseCircleIcon} className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveGoalTitle} className="space-y-3.5">
              <div>
                <label className={`${glassLabelCls} block mb-1.5`}>
                  {lang === 'bn' ? 'নতুন শিরোনাম' : 'Reserve Title'} *
                </label>
                <input
                  ref={renameInputRef}
                  type="text"
                  required
                  value={editedGoalTitle}
                  onChange={(e) => setEditedGoalTitle(e.target.value)}
                  placeholder={lang === 'bn' ? 'রিজার্ভের নতুন নাম লিখুন' : 'Enter new reserve title'}
                  className={`${glassFieldCls} text-base font-medium`}
                  autoFocus
                />
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={closeRenameGoal}
                  className="flex-1 py-3 bg-slate-900/[0.05] hover:bg-slate-900/[0.09] dark:bg-white/[0.07] dark:hover:bg-white/[0.12] text-slate-800 dark:text-slate-200 font-medium rounded-full text-xs cursor-pointer transition-colors"
                >
                  {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={isSavingGoalTitle}
                  className="flex-1 py-3 bg-slate-950 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-200 text-white dark:text-slate-950 font-medium rounded-full text-xs cursor-pointer transition-colors flex items-center justify-center gap-2 touch-press"
                >
                  {isSavingGoalTitle ? (
                    <span className="flex items-center gap-2">
                      <LoadingSpinner size="xs" />
                      {t.saving}
                    </span>
                  ) : (
                    lang === 'bn' ? 'সংরক্ষণ করুন' : 'Save Title'
                  )}
                </button>
              </div>
            </form>
          </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}
