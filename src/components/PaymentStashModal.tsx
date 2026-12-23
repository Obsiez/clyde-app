import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  DangerTriangleIcon,
  MentionCircleIcon,
  UserRoundedIcon,
  CheckCircleIcon,
  PenNewSquareIcon,
  CopyIcon,
  DownloadMinimalisticIcon,
  GalleryAddIcon,
  BankIcon,
  PenIcon,
  AddCircleIcon,
  QrCodeIcon,
  RefreshIcon,
  ScannerIcon,
  SmartphoneIcon,
  TrashBinMinimalisticIcon,
  CloseCircleIcon,
} from '@solar-icons/react/dynamic';
import { SolarIcon  } from './SolarIcon';
import { GripVertical } from 'lucide-react';
import SlidableSegmentedControl from './SlidableSegmentedControl';
import { toast  } from 'sonner';
import {
  BankAccountEntry,
  MfsAccountEntry,
  MfsPresetProviderId,
  PaymentStashProfile,
} from '../types';
import { triggerHaptic  } from '../lib/haptics';
import { saveNativeOrWebDownload } from '../lib/nativePlatform';
import {
  buildPaymentStashUrl,
  cleanMfsNumberInput,
  fetchPaymentStashForViewer,
  getBankLogoUrl,
  getDefaultPaymentStash,
  getMfsLogoUrl,
  getMfsPresetMeta,
  getOwnerQrId,
  isValidMfsEntry,
  loadLocalPaymentStash,
  MFS_PRESETS,
  parseBankDetailsText,
  ParsedQrRouteTarget,
  resolvePaymentDetailsByQrId,
  savePaymentStash,
} from '../lib/paymentStash';
import { cleanBangladeshiPhone  } from '../lib/phoneUtils';
import { optimizeTagLogoImage  } from '../lib/tagSystem';
import { Language  } from '../lib/translations';
import { useBackLayer } from '../lib/backNavigation';
import ContactNumberPickerModal from './ContactNumberPickerModal';
import ModalPortal, { useModalScrollLock } from './ModalPortal';
import { NativeBankPicker  } from './NativePickers';

interface PaymentStashModalProps {
  isOpen: boolean;
  onClose: () => void;
  ownerUid: string;
  ownerName: string;
  ownerPhotoUrl?: string | null;
  lang: Language;
  onOpenScanner: () => void;
  onOpenTarget: (target: ParsedQrRouteTarget) => void;
}

export default function PaymentStashModal({
  isOpen,
  onClose,
  ownerUid,
  ownerName,
  ownerPhotoUrl,
  lang,
  onOpenScanner,
  onOpenTarget,
}: PaymentStashModalProps) {
  useModalScrollLock(isOpen);

  const [activeTab, setActiveTab] = useState<'qr' | 'manage'>('qr');
  const [profile, setProfile] = useState<PaymentStashProfile>(() =>
    loadLocalPaymentStash(ownerUid) || getDefaultPaymentStash(ownerUid, ownerName, ownerPhotoUrl)
  );
  const [cloudRuleNotice, setCloudRuleNotice] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  // Press-and-hold drag reorder state for saved MFS / Bank cards
  const [dragReorder, setDragReorder] = useState<{
    kind: 'mfs' | 'bank';
    id: string;
    sourceIndex: number;
    targetIndex: number;
    deltaY: number;
    stepHeight: number;
    slotOffsetTop: number;
    cardHeight: number;
  } | null>(null);
  const mfsListRef = useRef<HTMLDivElement>(null);
  const bankListRef = useRef<HTMLDivElement>(null);
  const mfsCardRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const bankCardRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const holdTimerRef = useRef<number | null>(null);
  const dragSessionRef = useRef<{
    kind: 'mfs' | 'bank';
    id: string;
    sourceIndex: number;
    targetIndex: number;
    startX: number;
    startY: number;
    active: boolean;
    stepHeight: number;
    cardHeight: number;
    listTop: number;
    slots: Array<{ top: number; midY: number }>;
  } | null>(null);
  const profileRef = useRef(profile);
  profileRef.current = profile;

  // Enter QR ID dedicated popup modal
  const [showEnterQrIdModal, setShowEnterQrIdModal] = useState(false);
  const [enteredQrId, setEnteredQrId] = useState('');
  const [resolvingQrId, setResolvingQrId] = useState(false);

  // Delete confirmation state
  const [pendingDelete, setPendingDelete] = useState<{
    kind: 'mfs' | 'bank';
    id: string;
    label: string;
  } | null>(null);

  // MFS Form State
  const [showMfsForm, setShowMfsForm] = useState(false);
  const [isSavingMfs, setIsSavingMfs] = useState(false);
  const [editingMfsId, setEditingMfsId] = useState<string | null>(null);
  const [mfsProvider, setMfsProvider] = useState<MfsPresetProviderId>('bkash');
  const [mfsCustomName, setMfsCustomName] = useState('');
  const [mfsCustomLogoUrl, setMfsCustomLogoUrl] = useState<string | null>(null);
  const [mfsNumber, setMfsNumber] = useState('');
  const mfsLogoInputRef = useRef<HTMLInputElement>(null);

  // Contact Picker State (for MFS number)
  const [pendingContactChoice, setPendingContactChoice] = useState<{
    contactName: string;
    numbers: string[];
  } | null>(null);

  // Bank Form State
  const [showBankForm, setShowBankForm] = useState(false);
  const [isSavingBank, setIsSavingBank] = useState(false);
  const [editingBankId, setEditingBankId] = useState<string | null>(null);
  const [bankId, setBankId] = useState('');
  const [bankName, setBankName] = useState('');
  const [bankLogoUrl, setBankLogoUrl] = useState<string | null>(null);
  const [accountName, setAccountName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [branchName, setBranchName] = useState('');
  const [routingNumber, setRoutingNumber] = useState('');
  const [autoFillCue, setAutoFillCue] = useState(false);
  const autoFillTimerRef = useRef<number | null>(null);
  const bankLogoInputRef = useRef<HTMLInputElement>(null);

  // Clean up any pending auto-fill / drag timers on unmount
  useEffect(() => {
    return () => {
      if (autoFillTimerRef.current !== null) {
        window.clearTimeout(autoFillTimerRef.current);
      }
      if (holdTimerRef.current !== null) {
        window.clearTimeout(holdTimerRef.current);
      }
    };
  }, []);

  // Press-and-hold drag listeners gated on open modal & active drag (zero global scroll overhead when idle)
  useEffect(() => {
    if (!isOpen) return;

    const cancelPendingOrEndDrag = (commit: boolean) => {
      if (holdTimerRef.current !== null) {
        window.clearTimeout(holdTimerRef.current);
        holdTimerRef.current = null;
      }
      const session = dragSessionRef.current;
      dragSessionRef.current = null;
      setDragReorder(null);

      if (!commit || !session || !session.active) return;
      if (session.targetIndex === session.sourceIndex) return;

      const cur = profileRef.current;
      if (session.kind === 'mfs') {
        const nextList = [...cur.mfsAccounts];
        const [moved] = nextList.splice(session.sourceIndex, 1);
        if (moved) {
          nextList.splice(session.targetIndex, 0, moved);
          triggerHaptic('single');
          persistProfile({ ...cur, mfsAccounts: nextList });
        }
      } else {
        const nextList = [...cur.bankAccounts];
        const [moved] = nextList.splice(session.sourceIndex, 1);
        if (moved) {
          nextList.splice(session.targetIndex, 0, moved);
          triggerHaptic('single');
          persistProfile({ ...cur, bankAccounts: nextList });
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const session = dragSessionRef.current;
      if (!session) return;

      if (!session.active) {
        const dist = Math.hypot(e.clientX - session.startX, e.clientY - session.startY);
        if (dist > 8) {
          cancelPendingOrEndDrag(false);
        }
        return;
      }

      const deltaY = e.clientY - session.startY;
      const draggedCenterY =
        session.slots[session.sourceIndex].midY + deltaY;

      let nextTarget = session.sourceIndex;
      for (let i = 0; i < session.slots.length; i++) {
        if (draggedCenterY > session.slots[i].midY) {
          nextTarget = i;
        }
      }
      // Adjust for upward drag past earlier midpoints
      if (draggedCenterY < session.slots[session.sourceIndex].midY) {
        nextTarget = session.sourceIndex;
        for (let i = session.sourceIndex - 1; i >= 0; i--) {
          if (draggedCenterY < session.slots[i].midY) {
            nextTarget = i;
          }
        }
      }

      if (nextTarget !== session.targetIndex) {
        session.targetIndex = nextTarget;
        triggerHaptic('tick');
      }

      const targetSlot = session.slots[nextTarget];
      const slotOffsetTop = targetSlot
        ? Math.max(0, targetSlot.top - session.listTop)
        : 0;

      setDragReorder({
        kind: session.kind,
        id: session.id,
        sourceIndex: session.sourceIndex,
        targetIndex: nextTarget,
        deltaY,
        stepHeight: session.stepHeight,
        slotOffsetTop,
        cardHeight: session.cardHeight,
      });
    };

    const onPointerUp = () => cancelPendingOrEndDrag(true);
    const onPointerCancel = () => cancelPendingOrEndDrag(false);

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
    };
  }, [isOpen]);

  // Attach non-passive touchmove block ONLY while actively reordering a card
  const isActivelyReordering = dragReorder !== null;
  useEffect(() => {
    if (!isActivelyReordering) return;
    const onTouchMove = (e: TouchEvent) => {
      if (dragSessionRef.current?.active) {
        e.preventDefault();
      }
    };
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    return () => {
      window.removeEventListener('touchmove', onTouchMove);
    };
  }, [isActivelyReordering]);

  const startCardHoldDrag = (
    e: React.PointerEvent<HTMLDivElement>,
    kind: 'mfs' | 'bank',
    id: string,
    index: number
  ) => {
    if (showMfsForm || showBankForm) return;
    if (e.button !== 0) return;
    if ((e.target as HTMLElement | null)?.closest('button')) return;

    const curList = kind === 'mfs' ? profile.mfsAccounts : profile.bankAccounts;
    if (curList.length <= 1) return;

    const isDirectGrip = Boolean((e.target as HTMLElement | null)?.closest('[data-card-drag-handle="true"]'));

    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }

    const startX = e.clientX;
    const startY = e.clientY;
    dragSessionRef.current = {
      kind,
      id,
      sourceIndex: index,
      targetIndex: index,
      startX,
      startY,
      active: false,
      stepHeight: 0,
      cardHeight: 0,
      listTop: 0,
      slots: [],
    };

    const activateDragSession = () => {
      holdTimerRef.current = null;
      const session = dragSessionRef.current;
      if (!session || session.id !== id || session.kind !== kind) return;

      const listEl = kind === 'mfs' ? mfsListRef.current : bankListRef.current;
      const refsMap = kind === 'mfs' ? mfsCardRefs.current : bankCardRefs.current;
      const latestList = kind === 'mfs' ? profileRef.current.mfsAccounts : profileRef.current.bankAccounts;
      if (!listEl || latestList.length <= 1) return;

      const listRect = listEl.getBoundingClientRect();
      const slots = latestList.map((item) => {
        const el = refsMap.get(item.id);
        const rect = el ? el.getBoundingClientRect() : listRect;
        return {
          top: rect.top,
          midY: rect.top + rect.height / 2,
          height: rect.height,
        };
      });

      const sourceSlot = slots[index];
      if (!sourceSlot) return;

      const gap = slots.length > 1 ? Math.max(0, slots[1].top - (slots[0].top + slots[0].height)) : 8;
      const stepHeight = sourceSlot.height + (gap || 8);

      session.stepHeight = stepHeight;
      session.cardHeight = sourceSlot.height;
      session.listTop = listRect.top;
      session.slots = slots.map((s) => ({ top: s.top, midY: s.midY }));
      session.active = true;

      triggerHaptic('medium');
      setDragReorder({
        kind,
        id,
        sourceIndex: index,
        targetIndex: index,
        deltaY: 0,
        stepHeight,
        slotOffsetTop: Math.max(0, sourceSlot.top - listRect.top),
        cardHeight: sourceSlot.height,
      });
    };

    if (isDirectGrip) {
      e.stopPropagation();
      activateDragSession();
      return;
    }

    // Measure card bounding boxes ONLY if the user holds past 240ms (zero forced layout on taps/scrolls!)
    holdTimerRef.current = window.setTimeout(activateDragSession, 240);
  };

  // Cancel any active or pending reorder drag when any account edit/add panel opens or modal closes
  useEffect(() => {
    if (showMfsForm || showBankForm || !isOpen) {
      if (holdTimerRef.current !== null) {
        window.clearTimeout(holdTimerRef.current);
        holdTimerRef.current = null;
      }
      dragSessionRef.current = null;
      setDragReorder(null);
    }
  }, [showMfsForm, showBankForm, isOpen]);

  // Always open on "My QR & Panel" whenever modal opens
  useEffect(() => {
    if (!isOpen) return;
    if (autoFillTimerRef.current !== null) {
      window.clearTimeout(autoFillTimerRef.current);
      autoFillTimerRef.current = null;
    }
    setAutoFillCue(false);
    setActiveTab('qr');
    setShowEnterQrIdModal(false);
    setEnteredQrId('');
    setPendingDelete(null);
    setShowMfsForm(false);
    setShowBankForm(false);

    let active = true;
    const local = loadLocalPaymentStash(ownerUid);
    const initial = local || getDefaultPaymentStash(ownerUid, ownerName, ownerPhotoUrl);
    const syncedOwner: PaymentStashProfile = {
      ...initial,
      ownerUid,
      qrId: initial.qrId || getOwnerQrId(ownerUid),
      ownerName: ownerName || initial.ownerName,
      ownerPhotoUrl: ownerPhotoUrl ?? initial.ownerPhotoUrl ?? null,
    };
    setProfile(syncedOwner);

    fetchPaymentStashForViewer(ownerUid, syncedOwner).then((fetched) => {
      if (!active || !fetched) return;
      const merged: PaymentStashProfile = {
        ...fetched,
        ownerUid,
        qrId: fetched.qrId || getOwnerQrId(ownerUid),
        ownerName: ownerName || fetched.ownerName,
        ownerPhotoUrl: ownerPhotoUrl ?? fetched.ownerPhotoUrl ?? null,
      };
      setProfile(merged);

      const photoUpdated = Boolean(ownerPhotoUrl && fetched.ownerPhotoUrl !== ownerPhotoUrl);
      const nameUpdated = Boolean(ownerName && fetched.ownerName !== ownerName);
      if (photoUpdated || nameUpdated) {
        savePaymentStash(merged).catch(() => {});
      }
    });

    return () => {
      active = false;
    };
  }, [isOpen, ownerUid, ownerName, ownerPhotoUrl]);

  const qrId = profile.qrId || getOwnerQrId(ownerUid);

  const qrUrl = useMemo(() => {
    const includeFallback =
      ownerUid === 'local-guest-session' ||
      cloudRuleNotice ||
      profile.mfsAccounts.length + profile.bankAccounts.length > 0;
    return buildPaymentStashUrl(profile, includeFallback);
  }, [profile, ownerUid, cloudRuleNotice]);

  const qrMatrix = useMemo(() => {
    if (!qrUrl) return null;
    try {
      const qr = QRCode.create(qrUrl, { errorCorrectionLevel: 'Q' });
      const size = qr.modules.size;
      const isFinder = (r: number, c: number) =>
        (r < 7 && c < 7) ||
        (r < 7 && c >= size - 7) ||
        (r >= size - 7 && c < 7);
      const rDot = 0.41;
      const d2 = 0.82;
      const rects: Array<{ r: number; c: number }> = [];
      const pathSegments: string[] = [];
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (isFinder(r, c)) continue;
          if (qr.modules.get(r, c)) {
            rects.push({ r, c });
            const cx = c + 0.5;
            const cy = r + 0.5;
            pathSegments.push(
              `M${(cx - rDot).toFixed(2)},${cy.toFixed(2)}a${rDot},${rDot} 0 1,0 ${d2},0a${rDot},${rDot} 0 1,0 -${d2},0`
            );
          }
        }
      }
      return { size, rects, pathData: pathSegments.join('') };
    } catch {
      return null;
    }
  }, [qrUrl]);

  const persistProfile = async (next: PaymentStashProfile) => {
    const normalized: PaymentStashProfile = {
      ...next,
      ownerUid,
      qrId: next.qrId || getOwnerQrId(ownerUid),
      ownerName: ownerName || next.ownerName,
      ownerPhotoUrl: ownerPhotoUrl ?? next.ownerPhotoUrl ?? null,
      updatedAt: new Date().toISOString(),
    };
    setProfile(normalized);
    const res = await savePaymentStash(normalized);
    if (res.publicPermissionDenied) {
      setCloudRuleNotice(true);
    } else if (res.cloudPublicSynced) {
      setCloudRuleNotice(false);
    }
  };

  /* -------------------- Custom Logo Upload Helper -------------------- */
  const handleLogoUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    onResult: (dataUrl: string) => void
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const optimized = await optimizeTagLogoImage(file);
      onResult(optimized.dataUrl);
      triggerHaptic('single');
    } catch {
      toast.error(lang === 'bn' ? 'লোগো ছবিটি আপলোড করা যায়নি' : 'Failed to process logo image');
    }
  };

  /* -------------------- MFS Handlers -------------------- */
  const resetMfsForm = () => {
    setEditingMfsId(null);
    setMfsProvider('bkash');
    setMfsCustomName('');
    setMfsCustomLogoUrl(null);
    setMfsNumber('');
    setShowMfsForm(false);
  };

  const openEditMfs = (entry: MfsAccountEntry) => {
    triggerHaptic('tick');
    resetBankForm();
    setEditingMfsId(entry.id);
    setMfsProvider(entry.provider);
    setMfsCustomName(entry.customName || '');
    setMfsCustomLogoUrl(entry.provider === 'other' ? (entry.customLogoUrl || null) : null);
    setMfsNumber(entry.number);
    setShowMfsForm(true);
  };

  const handleSaveMfs = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingMfs) return;
    const cleanedNum = cleanMfsNumberInput(mfsNumber, mfsProvider);
    const validation = isValidMfsEntry({
      provider: mfsProvider,
      number: cleanedNum,
      customName: mfsCustomName,
    });
    if (!validation.valid) {
      toast.error(lang === 'bn' ? validation.reasonBn : validation.reasonEn);
      return;
    }

    const normDigits = (val: string) => val.replace(/\D/g, '');
    const targetDigits = normDigits(cleanedNum);
    const targetCustomName = mfsCustomName.trim().toLowerCase();
    const isDuplicateMfs = profile.mfsAccounts.some((m) => {
      if (editingMfsId && m.id === editingMfsId) return false;
      if (normDigits(m.number) !== targetDigits) return false;
      if (m.provider !== mfsProvider) return false;
      if (mfsProvider === 'other') {
        return (m.customName || '').trim().toLowerCase() === targetCustomName;
      }
      return true;
    });
    if (isDuplicateMfs) {
      toast.error(
        lang === 'bn'
          ? 'এই মোবাইল ব্যাংকিং অ্যাকাউন্টটি ইতিমধ্যেই সংরক্ষিত আছে।'
          : 'This mobile banking account already exists.'
      );
      return;
    }

    const nextEntry: MfsAccountEntry = {
      id: editingMfsId || `mfs_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      provider: mfsProvider,
      number: cleanedNum,
      customName: mfsProvider === 'other' ? mfsCustomName.trim() : undefined,
      customLogoUrl: mfsProvider === 'other' ? (mfsCustomLogoUrl || undefined) : undefined,
    };

    const nextList = editingMfsId
      ? profile.mfsAccounts.map((m) => (m.id === editingMfsId ? nextEntry : m))
      : [...profile.mfsAccounts, nextEntry];

    triggerHaptic('single');
    setIsSavingMfs(true);
    try {
      await Promise.all([
        persistProfile({ ...profile, mfsAccounts: nextList }),
        new Promise((resolve) => window.setTimeout(resolve, 220)),
      ]);
      resetMfsForm();
    } finally {
      setIsSavingMfs(false);
    }
  };

  const handlePickMfsContact = async () => {
    triggerHaptic('soft');
    if (typeof navigator !== 'undefined' && 'contacts' in navigator && (navigator as any).contacts?.select) {
      try {
        const contacts = await (navigator as any).contacts.select(['name', 'tel'], { multiple: false });
        if (contacts && contacts.length > 0) {
          const contact = contacts[0];
          const rawName = (contact.name && contact.name[0]) ? contact.name[0] : '';
          const rawTels: string[] = contact.tel || [];
          const cleanedNumbers = Array.from(
            new Set(rawTels.map((n) => cleanBangladeshiPhone(n)).filter((n) => n.length > 0))
          );

          if (cleanedNumbers.length === 0) {
            toast.error(lang === 'bn' ? 'কোনো ফোন নম্বর পাওয়া যায়নি।' : 'No phone number found in this contact.');
            return;
          }

          if (cleanedNumbers.length > 1) {
            triggerHaptic('single');
            setPendingContactChoice({
              contactName: rawName,
              numbers: cleanedNumbers,
            });
            return;
          }

          const cleanedNum = cleanMfsNumberInput(cleanedNumbers[0], mfsProvider);
          setMfsNumber(cleanedNum);
          if (mfsProvider === 'rocket' && cleanedNum.length < 12) {
            toast.info(
              lang === 'bn'
                ? 'রকেটের শেষ ১ ডিজিট যোগ করুন'
                : 'Please add the remaining Rocket digit'
            );
          }
        }
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          toast.error(lang === 'bn' ? 'কন্টাক্ট থেকে নম্বর নেওয়া যায়নি' : 'Could not access contacts');
        }
      }
    } else {
      toast.info(
        lang === 'bn'
          ? 'কন্টাক্ট পিকার শুধুমাত্র মোবাইল ব্রাউজারে কাজ করে।'
          : 'Contact picker is supported on mobile browsers.'
      );
    }
  };

  /* -------------------- Bank Handlers -------------------- */
  const resetBankForm = () => {
    setEditingBankId(null);
    setBankId('');
    setBankName('');
    setBankLogoUrl(null);
    setAccountName('');
    setAccountNumber('');
    setBranchName('');
    setRoutingNumber('');
    setAutoFillCue(false);
    if (autoFillTimerRef.current !== null) {
      window.clearTimeout(autoFillTimerRef.current);
      autoFillTimerRef.current = null;
    }
    setShowBankForm(false);
  };

  useBackLayer(isOpen, () => {
    triggerHaptic('tick');
    onClose();
  }, 'payment-stash');
  useBackLayer(Boolean(isOpen && showMfsForm), resetMfsForm, 'payment-mfs-form');
  useBackLayer(Boolean(isOpen && showBankForm), resetBankForm, 'payment-bank-form');
  useBackLayer(Boolean(isOpen && showEnterQrIdModal), () => setShowEnterQrIdModal(false), 'payment-qr-id');
  useBackLayer(Boolean(isOpen && pendingDelete), () => setPendingDelete(null), 'payment-delete');

  const openEditBank = (entry: BankAccountEntry) => {
    triggerHaptic('tick');
    resetMfsForm();
    setEditingBankId(entry.id);
    setBankId(entry.bankId);
    setBankName(entry.bankName);
    setBankLogoUrl(entry.bankId === 'custom' ? (entry.logoUrl || null) : null);
    setAccountName(entry.accountName);
    setAccountNumber(entry.accountNumber);
    setBranchName(entry.branchName || '');
    setRoutingNumber(entry.routingNumber || '');
    setAutoFillCue(false);
    setShowBankForm(true);
  };

  const handlePasteBankFromClipboard = async () => {
    triggerHaptic('single');
    try {
      const clip = await navigator.clipboard.readText();
      if (!clip || !clip.trim()) {
        toast.info(lang === 'bn' ? 'ক্লিপবোর্ড খালি রয়েছে' : 'Clipboard is empty');
        return;
      }
      const parsed = parseBankDetailsText(clip);
      if (parsed.fieldsFound === 0) {
        toast.error(
          lang === 'bn'
            ? 'ক্লিপবোর্ডে ব্যাংকের কোনো তথ্য শনাক্ত করা যায়নি।'
            : 'No recognizable bank details found in clipboard.'
        );
        return;
      }
      if (parsed.bankName) {
        setBankId(parsed.bankId);
        setBankName(parsed.bankName);
        if (parsed.bankId !== 'custom') setBankLogoUrl(null);
      }
      if (parsed.accountName) setAccountName(parsed.accountName);
      if (parsed.accountNumber) setAccountNumber(parsed.accountNumber);
      if (parsed.branchName) setBranchName(parsed.branchName);
      if (parsed.routingNumber) setRoutingNumber(parsed.routingNumber);

      if (autoFillTimerRef.current !== null) {
        window.clearTimeout(autoFillTimerRef.current);
      }
      setAutoFillCue(true);
      autoFillTimerRef.current = window.setTimeout(() => {
        setAutoFillCue(false);
        autoFillTimerRef.current = null;
      }, 2200);
      triggerHaptic('double');
    } catch {
      toast.error(
        lang === 'bn'
          ? 'ক্লিপবোর্ড পড়া যায়নি। অনুগ্রহ করে ব্রাউজারের পেস্ট অনুমতি দিন।'
          : 'Unable to read clipboard. Please allow clipboard access.'
      );
    }
  };

  const handleSaveBank = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingBank) return;
    if (!bankName.trim() || !accountName.trim() || !accountNumber.trim()) {
      toast.error(
        lang === 'bn'
          ? 'ব্যাংকের নাম, অ্যাকাউন্টের নাম এবং অ্যাকাউন্ট নম্বর আবশ্যক।'
          : 'Bank name, account name, and account number are required.'
      );
      return;
    }

    const effectiveBankId = bankId || 'custom';
    const normAccountNumber = (val: string) => val.replace(/[\s\-_]/g, '').toLowerCase();
    const targetAcctNum = normAccountNumber(accountNumber);
    const targetBankName = bankName.trim().toLowerCase();
    const isDuplicateBank = profile.bankAccounts.some((b) => {
      if (editingBankId && b.id === editingBankId) return false;
      if (normAccountNumber(b.accountNumber) !== targetAcctNum) return false;
      if (effectiveBankId !== 'custom' && b.bankId === effectiveBankId) return true;
      return b.bankName.trim().toLowerCase() === targetBankName;
    });
    if (isDuplicateBank) {
      toast.error(
        lang === 'bn'
          ? 'এই ব্যাংক অ্যাকাউন্টটি ইতিমধ্যেই সংরক্ষিত আছে।'
          : 'This bank account already exists.'
      );
      return;
    }

    const nextEntry: BankAccountEntry = {
      id: editingBankId || `bank_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      bankId: effectiveBankId,
      bankName: bankName.trim(),
      accountName: accountName.trim(),
      accountNumber: accountNumber.trim(),
      branchName: branchName.trim() || undefined,
      routingNumber: routingNumber.trim() || undefined,
      logoUrl: effectiveBankId === 'custom' ? (bankLogoUrl || undefined) : undefined,
    };

    const nextList = editingBankId
      ? profile.bankAccounts.map((b) => (b.id === editingBankId ? nextEntry : b))
      : [...profile.bankAccounts, nextEntry];

    triggerHaptic('single');
    setIsSavingBank(true);
    try {
      await persistProfile({ ...profile, bankAccounts: nextList });
      resetBankForm();
    } finally {
      setIsSavingBank(false);
    }
  };

  /* -------------------- Confirmed Delete -------------------- */
  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    triggerHaptic('medium');
    if (pendingDelete.kind === 'mfs') {
      const nextList = profile.mfsAccounts.filter((m) => m.id !== pendingDelete.id);
      setPendingDelete(null);
      await persistProfile({ ...profile, mfsAccounts: nextList });
    } else {
      const nextList = profile.bankAccounts.filter((b) => b.id !== pendingDelete.id);
      setPendingDelete(null);
      await persistProfile({ ...profile, bankAccounts: nextList });
    }
  };

  /* -------------------- QR ID Copy, Enter ID Popup & Save QR -------------------- */
  const handleCopyQrId = async () => {
    triggerHaptic('single');
    try {
      await navigator.clipboard.writeText(qrId);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      toast.error(lang === 'bn' ? 'কপি করা যায়নি' : 'Failed to copy QR ID');
    }
  };

  const handleOpenByQrId = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = enteredQrId.trim();
    if (!raw || resolvingQrId) return;
    triggerHaptic('single');
    setResolvingQrId(true);
    try {
      const target = await resolvePaymentDetailsByQrId(raw);
      if (target) {
        setShowEnterQrIdModal(false);
        setEnteredQrId('');
        onOpenTarget(target);
      } else {
        toast.error(
          lang === 'bn'
            ? 'এই QR আইডির কোনো তথ্য পাওয়া যায়নি।'
            : 'No payment details found for this QR ID.'
        );
      }
    } finally {
      setResolvingQrId(false);
    }
  };

  const handleDownloadQrCard = async () => {
    if (!qrMatrix) return;
    triggerHaptic('double');
    try {
      if ((document as any).fonts?.ready) {
        await (document as any).fonts.ready.catch(() => {});
      }

      // Keep exported Payment QR visual locked to the dark-mode silver-slate accent for both modes
      const accent = '#8E929B';

      const cardW = 720;
      const cardH = 920;
      const canvas = document.createElement('canvas');
      canvas.width = cardW;
      canvas.height = cardH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Pure clean white card background (no outside rectangle border)
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, cardW, cardH);

      const drawRoundedRect = (x: number, y: number, w: number, h: number, r: number) => {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r);
        ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
      };

      // Subtle eyebrow & Owner Display Name
      ctx.fillStyle = accent;
      ctx.font = '500 16px "JetBrains Mono", "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('SCAN TO PAY', cardW / 2, 128);

      ctx.fillStyle = '#0D0D0E';
      ctx.font = '400 36px "Outfit", "Inter", system-ui, sans-serif';
      const displayTitle = (profile.ownerName || 'CLYDE').slice(0, 26);
      ctx.fillText(displayTitle, cardW / 2, 178);

      // Cute framed QR box with soft corner aura
      const frameX = 140;
      const frameY = 222;
      const frameSize = 440;
      drawRoundedRect(frameX, frameY, frameSize, frameSize, 36);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#E2E8F0';
      ctx.stroke();

      // Draw crisp rounded QR modules + cute squircle finder eyes directly onto canvas
      const pad = 34;
      const qrBox = frameSize - pad * 2;
      const mod = qrBox / qrMatrix.size;
      const ox = frameX + pad;
      const oy = frameY + pad;

      ctx.fillStyle = '#0D0D0E';
      for (const { r, c } of qrMatrix.rects) {
        const cx = ox + (c + 0.5) * mod;
        const cy = oy + (r + 0.5) * mod;
        ctx.beginPath();
        ctx.arc(cx, cy, mod * 0.42, 0, Math.PI * 2);
        ctx.fill();
      }

      const drawFinder = (r0: number, c0: number) => {
        const fx = ox + c0 * mod;
        const fy = oy + r0 * mod;
        const fs = 7 * mod;
        drawRoundedRect(fx + mod * 0.45, fy + mod * 0.45, fs - mod * 0.9, fs - mod * 0.9, mod * 1.85);
        ctx.strokeStyle = '#0D0D0E';
        ctx.lineWidth = mod * 0.92;
        ctx.stroke();

        drawRoundedRect(fx + mod * 2, fy + mod * 2, 3 * mod, 3 * mod, mod * 1.15);
        ctx.fillStyle = accent;
        ctx.fill();
      };

      drawFinder(0, 0);
      drawFinder(0, qrMatrix.size - 7);
      drawFinder(qrMatrix.size - 7, 0);

      // Cute bottom QR ID pill
      drawRoundedRect(cardW / 2 - 115, 704, 230, 44, 22);
      ctx.fillStyle = '#F1F5F9';
      ctx.fill();

      ctx.fillStyle = '#0D0D0E';
      ctx.font = '500 20px "JetBrains Mono", "IBM Plex Mono", monospace';
      ctx.fillText(qrId, cardW / 2, 733);

      ctx.fillStyle = '#94A3B8';
      ctx.font = '400 16px "Outfit", "Inter", system-ui, sans-serif';
      ctx.fillText('CLYDE PAYMENT STASH', cardW / 2, 800);

      const fileName = `Payment_QR_${(profile.ownerName || 'Owner').replace(/\s+/g, '_')}.png`;
      const ok = await saveNativeOrWebDownload(canvas.toDataURL('image/png'), fileName, 'image/png');
      if (!ok) {
        toast.error(lang === 'bn' ? 'QR সেভ করা যায়নি' : 'Could not save QR');
        return;
      }
      toast.success(lang === 'bn' ? 'QR সেভ করা হয়েছে' : 'QR saved');
    } catch {
      toast.error(lang === 'bn' ? 'QR সেভ করা যায়নি' : 'Could not save QR');
    }
  };

  const digitLen = cleanMfsNumberInput(mfsNumber, mfsProvider).length;
  const isReorderDisabled = showMfsForm || showBankForm;

  const renderMfsForm = (attached: boolean) => (
    <form
      onSubmit={handleSaveMfs}
      className={
        attached
          ? 'border-t border-slate-900/[0.08] dark:border-white/[0.08] bg-slate-900/[0.025] dark:bg-white/[0.025] p-4 space-y-3.5'
          : 'surface-subcard border rounded-2xl p-4 space-y-3.5'
      }
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-950 dark:text-white">
          {editingMfsId
            ? lang === 'bn'
              ? 'নম্বর আপডেট করুন'
              : 'Edit Account'
            : lang === 'bn'
            ? 'নতুন মোবাইল ব্যাংকিং অ্যাকাউন্ট'
            : 'Add Mobile Banking Account'}
        </span>
        <button
          type="button"
          onClick={resetMfsForm}
          className="text-xs font-medium text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
        >
          {lang === 'bn' ? 'বাতিল' : 'Cancel'}
        </button>
      </div>

      {/* Preset MFS Selector (bKash, Nagad, Rocket, Upay, mCash, gpay) + Other */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {MFS_PRESETS.map((preset) => {
          const isSel = mfsProvider === preset.id;
          const logoUrl = getMfsLogoUrl(preset.id);
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                triggerHaptic('tick');
                setMfsProvider(preset.id);
                setMfsCustomLogoUrl(null);
                setMfsNumber((prev) => cleanMfsNumberInput(prev, preset.id));
              }}
              className={`h-[46px] px-2.5 rounded-2xl border flex items-center justify-between gap-2 text-left transition-colors cursor-pointer touch-press ${
                isSel
                  ? 'sig-btn-surface sig-no-shadow'
                  : 'bg-white/60 dark:bg-white/[0.04] border-slate-900/[0.08] dark:border-white/[0.08] text-slate-900 dark:text-white hover:bg-white/90 dark:hover:bg-white/[0.08]'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-7 h-7 aspect-square rounded-lg bg-white p-1 flex items-center justify-center shrink-0 border border-slate-200/70">
                  {logoUrl && (
                    <img
                      src={logoUrl}
                      alt={preset.name}
                      loading="lazy"
                      decoding="async"
                      className="max-w-full max-h-full w-auto h-auto object-contain block"
                      draggable={false}
                    />
                  )}
                </div>
                <span className="text-xs font-medium truncate">{preset.name}</span>
              </div>
              {isSel && <SolarIcon icon={CheckCircleIcon} weight="Bold" className="w-3.5 h-3.5 shrink-0" />}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => {
            triggerHaptic('tick');
            setMfsProvider('other');
          }}
          className={`col-span-2 sm:col-span-3 h-[46px] px-3 rounded-2xl border flex items-center justify-between gap-2 transition-colors cursor-pointer touch-press ${
            mfsProvider === 'other'
              ? 'sig-btn-surface sig-no-shadow'
              : 'bg-white/60 dark:bg-white/[0.04] border-dashed border-slate-400/50 dark:border-white/20 text-slate-900 dark:text-white hover:bg-white/90 dark:hover:bg-white/[0.08]'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-6 h-6 aspect-square flex items-center justify-center shrink-0">
              {mfsCustomLogoUrl ? (
                <img
                  src={mfsCustomLogoUrl}
                  alt="Custom logo"
                  className="max-w-full max-h-full w-auto h-auto object-contain block"
                  draggable={false}
                />
              ) : (
                <SolarIcon icon={SmartphoneIcon} className="w-4 h-4" />
              )}
            </div>
            <span className="text-xs font-medium truncate">
              {lang === 'bn' ? 'অন্যান্য সেবা' : 'Other Service'}
            </span>
          </div>
          {mfsProvider === 'other' && <SolarIcon icon={CheckCircleIcon} weight="Bold" className="w-3.5 h-3.5 shrink-0" />}
        </button>
      </div>

      {/* Other Custom MFS Name & Custom Logo Upload ONLY (no icon picker) */}
      {mfsProvider === 'other' && (
        <div className="space-y-3 pt-1">
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-slate-600 dark:text-slate-300 block">
              {lang === 'bn' ? 'সেবার নাম *' : 'Service Name *'}
            </label>
            <input
              type="text"
              value={mfsCustomName}
              onChange={(e) => setMfsCustomName(e.target.value)}
              placeholder={lang === 'bn' ? 'সেবার নাম লিখুন' : 'Enter service name'}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-white/75 dark:bg-white/[0.05] border border-slate-900/[0.1] dark:border-white/[0.1] text-sm font-medium text-slate-950 dark:text-white outline-none"
              required
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {mfsCustomLogoUrl && (
                <div className="w-8 h-8 aspect-square flex items-center justify-center shrink-0">
                  <img
                    src={mfsCustomLogoUrl}
                    alt="Custom logo preview"
                    className="max-w-full max-h-full w-auto h-auto object-contain block"
                    draggable={false}
                  />
                </div>
              )}
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                {mfsCustomLogoUrl
                  ? (lang === 'bn' ? 'কাস্টম লোগো যুক্ত আছে' : 'Custom logo uploaded')
                  : (lang === 'bn' ? 'লোগো আপলোড (ঐচ্ছিক)' : 'Custom Logo (Optional)')}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {mfsCustomLogoUrl && (
                <button
                  type="button"
                  onClick={() => setMfsCustomLogoUrl(null)}
                  className="text-[11px] font-medium text-rose-500 cursor-pointer"
                >
                  {lang === 'bn' ? 'সরান' : 'Remove'}
                </button>
              )}
              <button
                type="button"
                onClick={() => mfsLogoInputRef.current?.click()}
                className="px-2.5 py-1 rounded-full bg-white/80 dark:bg-white/[0.08] border border-slate-900/[0.08] dark:border-white/[0.1] text-[11px] font-medium text-slate-800 dark:text-white flex items-center gap-1 cursor-pointer"
              >
                <SolarIcon icon={GalleryAddIcon} className="w-3 h-3" />
                <span>{lang === 'bn' ? 'লোগো আপলোড' : 'Upload Logo'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <input
        ref={mfsLogoInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => handleLogoUpload(e, (url) => setMfsCustomLogoUrl(url))}
        className="hidden"
      />

      {/* Rocket 12-Digit Input Reminder */}
      {mfsProvider === 'rocket' && (
        <div className="p-2.5 rounded-2xl bg-purple-500/10 border border-purple-500/25 text-[11px] text-purple-800 dark:text-purple-200 leading-relaxed">
          {lang === 'bn'
            ? 'রকেট অ্যাকাউন্টের জন্য ১২ ডিজিটের নম্বর দিন (১১ ডিজিটের মোবাইল নম্বর + শেষে অতিরিক্ত ১টি রকেট ডিজিট)।'
            : 'Please enter the full 12-digit Rocket number (your 11-digit mobile number plus the 1 extra Rocket digit).'}
        </div>
      )}

      {/* Phone Number + Contact Picker */}
      <div className="space-y-1">
        <div className="flex items-center justify-between">
          <label className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
            {lang === 'bn' ? 'অ্যাকাউন্ট / মোবাইল নম্বর *' : 'Account / Mobile Number *'}
          </label>
          {mfsProvider !== 'other' && (
            <span
              className={`font-mono text-[10.5px] font-medium ${
                digitLen === (mfsProvider === 'rocket' ? 12 : 11)
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-slate-400'
              }`}
            >
              {digitLen}/{mfsProvider === 'rocket' ? 12 : 11}
            </span>
          )}
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            data-numpad="false"
            value={mfsNumber}
            onChange={(e) => setMfsNumber(cleanMfsNumberInput(e.target.value, mfsProvider))}
            placeholder={lang === 'bn' ? 'মোবাইল নম্বর লিখুন' : 'Enter mobile number'}
            maxLength={mfsProvider === 'rocket' ? 12 : undefined}
            className="flex-1 min-w-0 px-3.5 py-2.5 bg-white/75 dark:bg-white/[0.05] border border-slate-900/[0.1] dark:border-white/[0.1] rounded-2xl text-sm font-mono font-medium text-slate-950 dark:text-white outline-none"
            required
          />
          <button
            type="button"
            onClick={handlePickMfsContact}
            className="px-3.5 bg-white/60 hover:bg-white/90 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-slate-900 dark:text-white border-2 border-slate-900/[0.1] dark:border-white/[0.1] rounded-2xl flex items-center justify-center gap-1.5 cursor-pointer transition-colors shrink-0 font-medium text-xs"
            title={lang === 'bn' ? 'কন্টাক্ট নির্বাচন করুন' : 'Pick Contact'}
          >
            <SolarIcon icon={UserRoundedIcon} className="w-3.5 h-3.5 text-slate-700 dark:text-slate-300" />
            <span className="hidden sm:inline">{lang === 'bn' ? 'কন্টাক্ট' : 'Contacts'}</span>
          </button>
        </div>
      </div>

      <button
        type="submit"
        disabled={isSavingMfs}
        className="w-full py-2.5 rounded-2xl sig-btn-surface border text-xs font-medium cursor-pointer touch-press disabled:opacity-65 flex items-center justify-center gap-1.5"
      >
        {isSavingMfs ? (
          <>
            <SolarIcon icon={RefreshIcon} className="w-3.5 h-3.5 animate-spin" />
            <span>{lang === 'bn' ? 'সংরক্ষণ হচ্ছে...' : 'Saving...'}</span>
          </>
        ) : editingMfsId ? (
          lang === 'bn' ? 'পরিবর্তন সংরক্ষণ করুন' : 'Save Changes'
        ) : (
          lang === 'bn' ? 'অ্যাকাউন্ট যোগ করুন' : 'Save Account'
        )}
      </button>
    </form>
  );

  const renderBankForm = (attached: boolean) => (
    <form
      onSubmit={handleSaveBank}
      className={
        attached
          ? 'border-t border-slate-900/[0.08] dark:border-white/[0.08] bg-slate-900/[0.025] dark:bg-white/[0.025] p-4 space-y-3.5'
          : 'surface-subcard border rounded-2xl p-4 space-y-3.5'
      }
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-950 dark:text-white">
          {editingBankId
            ? lang === 'bn'
              ? 'ব্যাংক তথ্য আপডেট করুন'
              : 'Edit Bank Account'
            : lang === 'bn'
            ? 'নতুন ব্যাংক অ্যাকাউন্ট'
            : 'Add Bank Account'}
        </span>
        <button
          type="button"
          onClick={resetBankForm}
          className="text-xs font-medium text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
        >
          {lang === 'bn' ? 'বাতিল' : 'Cancel'}
        </button>
      </div>

      {/* Auto-Fill from Bank Text (No text preview, ClipboardPenLine icon) */}
      <div
        className={`rounded-2xl border border-slate-900/[0.08] dark:border-white/[0.08] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 transition-colors duration-300 ${
          autoFillCue
            ? 'bg-emerald-500/[0.11] dark:bg-emerald-500/[0.14]'
            : 'bg-slate-900/[0.035] dark:bg-white/[0.04]'
        }`}
      >
        <span
          className={`text-xs font-medium transition-colors duration-300 ${
            autoFillCue
              ? 'text-emerald-700 dark:text-emerald-300'
              : 'text-slate-900 dark:text-white'
          }`}
        >
          {lang === 'bn' ? 'টেক্সট থেকে অটো-ফিল' : 'Auto-Fill from Bank Text'}
        </span>
        <button
          type="button"
          onClick={handlePasteBankFromClipboard}
          className={`px-3 py-1.5 rounded-full border border-slate-900/[0.08] dark:border-white/[0.1] text-xs font-medium flex items-center gap-1.5 cursor-pointer touch-press transition-colors duration-300 ${
            autoFillCue
              ? 'bg-emerald-500/[0.14] text-emerald-700 dark:text-emerald-300'
              : 'bg-white/80 dark:bg-white/[0.08] text-slate-800 dark:text-white'
          }`}
        >
          {autoFillCue ? (
            <>
              <SolarIcon icon={CheckCircleIcon} className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{lang === 'bn' ? 'পূরণ হয়েছে' : 'Filled'}</span>
            </>
          ) : (
            <>
              <SolarIcon icon={PenNewSquareIcon} className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'পেস্ট' : 'Paste'}</span>
            </>
          )}
        </button>
      </div>

      {/* Bank Name Picker (Mandatory) */}
      <div className="space-y-1">
        <label className="text-[11px] font-medium text-slate-600 dark:text-slate-300 block">
          {lang === 'bn' ? 'ব্যাংকের নাম *' : 'Bank Name *'}
        </label>
        <NativeBankPicker
          bankId={bankId}
          bankName={bankName}
          onChange={(id, name) => {
            setBankId(id);
            setBankName(name);
            if (id !== 'custom') setBankLogoUrl(null);
          }}
          lang={lang}
          title={lang === 'bn' ? 'ব্যাংক নির্বাচন করুন' : 'Select Bank'}
          placeholder={lang === 'bn' ? 'ব্যাংক নির্বাচন করুন' : 'Select bank...'}
        />
      </div>

      {/* Custom Bank Name & Bank Logo ONLY for "Other Bank" */}
      {bankId === 'custom' && (
        <>
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-slate-600 dark:text-slate-300 block">
              {lang === 'bn' ? 'অন্যান্য ব্যাংকের নাম *' : 'Bank Name (Other) *'}
            </label>
            <input
              type="text"
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              placeholder={lang === 'bn' ? 'ব্যাংকের পুরো নাম লিখুন' : 'Enter bank name'}
              className={`w-full px-3.5 py-2.5 border border-slate-900/[0.1] dark:border-white/[0.1] rounded-2xl text-sm font-medium text-slate-950 dark:text-white outline-none transition-colors duration-300 ${
                autoFillCue && bankName
                  ? 'bg-emerald-500/[0.09] dark:bg-emerald-500/[0.12]'
                  : 'bg-white/75 dark:bg-white/[0.05]'
              }`}
              required
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {bankLogoUrl && (
                <div className="w-7 h-7 aspect-square flex items-center justify-center shrink-0">
                  <img
                    src={bankLogoUrl}
                    alt="Bank logo"
                    className="max-w-full max-h-full w-auto h-auto object-contain block"
                    draggable={false}
                  />
                </div>
              )}
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                {bankLogoUrl
                  ? (lang === 'bn' ? 'ব্যাংক লোগো যুক্ত আছে' : 'Bank logo uploaded')
                  : (lang === 'bn' ? 'ব্যাংক লোগো (ঐচ্ছিক)' : 'Bank Logo (Optional)')}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {bankLogoUrl && (
                <button
                  type="button"
                  onClick={() => setBankLogoUrl(null)}
                  className="text-[11px] font-medium text-rose-500 cursor-pointer"
                >
                  {lang === 'bn' ? 'সরান' : 'Remove'}
                </button>
              )}
              <button
                type="button"
                onClick={() => bankLogoInputRef.current?.click()}
                className="px-2.5 py-1 rounded-full bg-white/75 dark:bg-white/[0.06] border border-slate-900/[0.08] dark:border-white/[0.1] text-[11px] font-medium text-slate-800 dark:text-white flex items-center gap-1 cursor-pointer"
              >
                <SolarIcon icon={GalleryAddIcon} className="w-3 h-3" />
                <span>{lang === 'bn' ? 'লোগো আপলোড' : 'Upload Logo'}</span>
              </button>
            </div>
          </div>
          <input
            ref={bankLogoInputRef}
            type="file"
            accept="image/*"
            onChange={(e) => handleLogoUpload(e, (url) => setBankLogoUrl(url))}
            className="hidden"
          />
        </>
      )}

      {/* Account Name (Mandatory) */}
      <div className="space-y-1">
        <label className="text-[11px] font-medium text-slate-600 dark:text-slate-300 block">
          {lang === 'bn' ? 'অ্যাকাউন্টের নাম *' : 'Account Name *'}
        </label>
        <input
          type="text"
          value={accountName}
          onChange={(e) => setAccountName(e.target.value)}
          placeholder={lang === 'bn' ? 'অ্যাকাউন্টধারীর নাম লিখুন' : 'Account holder name'}
          className={`w-full px-3.5 py-2.5 border border-slate-900/[0.1] dark:border-white/[0.1] rounded-2xl text-sm font-medium text-slate-950 dark:text-white outline-none transition-colors duration-300 ${
            autoFillCue && accountName
              ? 'bg-emerald-500/[0.09] dark:bg-emerald-500/[0.12]'
              : 'bg-white/75 dark:bg-white/[0.05]'
          }`}
          required
        />
      </div>

      {/* Account Number (Mandatory) */}
      <div className="space-y-1">
        <label className="text-[11px] font-medium text-slate-600 dark:text-slate-300 block">
          {lang === 'bn' ? 'অ্যাকাউন্ট নম্বর *' : 'Account Number *'}
        </label>
        <input
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          data-numpad="false"
          value={accountNumber}
          onChange={(e) => setAccountNumber(e.target.value)}
          placeholder={lang === 'bn' ? 'অ্যাকাউন্ট নম্বর লিখুন' : 'Enter account number'}
          className={`w-full px-3.5 py-2.5 border border-slate-900/[0.1] dark:border-white/[0.1] rounded-2xl text-sm font-mono font-medium text-slate-950 dark:text-white outline-none transition-colors duration-300 ${
            autoFillCue && accountNumber
              ? 'bg-emerald-500/[0.09] dark:bg-emerald-500/[0.12]'
              : 'bg-white/75 dark:bg-white/[0.05]'
          }`}
          required
        />
      </div>

      {/* Optional Branch & Routing (Same uniform text-sm font size) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div className="space-y-1">
          <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
            {lang === 'bn' ? 'শাখার নাম (ঐচ্ছিক)' : 'Branch Name (Optional)'}
          </label>
          <input
            type="text"
            value={branchName}
            onChange={(e) => setBranchName(e.target.value)}
            placeholder={lang === 'bn' ? 'শাখার নাম লিখুন' : 'Branch name'}
            className={`w-full px-3.5 py-2.5 border border-slate-900/[0.08] dark:border-white/[0.08] rounded-2xl text-sm font-medium text-slate-950 dark:text-white outline-none transition-colors duration-300 ${
              autoFillCue && branchName
                ? 'bg-emerald-500/[0.09] dark:bg-emerald-500/[0.12]'
                : 'bg-white/75 dark:bg-white/[0.05]'
            }`}
          />
        </div>
        <div className="space-y-1">
          <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
            {lang === 'bn' ? 'রাউটিং নম্বর (ঐচ্ছিক)' : 'Routing Number (Optional)'}
          </label>
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            data-numpad="false"
            value={routingNumber}
            onChange={(e) => setRoutingNumber(e.target.value)}
            placeholder={lang === 'bn' ? 'রাউটিং নম্বর লিখুন' : 'Enter routing number'}
            className={`w-full px-3.5 py-2.5 border border-slate-900/[0.08] dark:border-white/[0.08] rounded-2xl text-sm font-mono font-medium text-slate-950 dark:text-white outline-none transition-colors duration-300 ${
              autoFillCue && routingNumber
                ? 'bg-emerald-500/[0.09] dark:bg-emerald-500/[0.12]'
                : 'bg-white/75 dark:bg-white/[0.05]'
            }`}
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={isSavingBank}
        className="w-full py-2.5 rounded-2xl sig-btn-surface border text-xs font-medium cursor-pointer touch-press disabled:opacity-65 flex items-center justify-center gap-1.5"
      >
        {isSavingBank ? (
          <>
            <SolarIcon icon={RefreshIcon} className="w-3.5 h-3.5 animate-spin" />
            <span>{lang === 'bn' ? 'সংরক্ষণ হচ্ছে...' : 'Saving...'}</span>
          </>
        ) : editingBankId ? (
          lang === 'bn' ? 'পরিবর্তন সংরক্ষণ করুন' : 'Save Changes'
        ) : (
          lang === 'bn' ? 'ব্যাংক অ্যাকাউন্ট যোগ করুন' : 'Save Bank Account'
        )}
      </button>
    </form>
  );

  return (
    <>
      <ModalPortal lockScroll={false}>
        {isOpen && (
          <div className="payment-details-surface fixed inset-0 z-[142] flex items-end sm:items-center justify-center p-0 sm:p-4 no-select overflow-hidden">
            <div
              className="absolute inset-0 bg-slate-950/30 dark:bg-black/42 animate-backdrop-blur"
              onClick={onClose}
            />
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-slide-up glass-modal w-full sm:max-w-xl rounded-t-[2rem] sm:rounded-[30px] border shadow-2xl overflow-hidden flex flex-col relative z-10 max-h-[92dvh]"
            >
                <div className="flex items-center justify-center pt-3 pb-1 sm:hidden shrink-0">
                  <div className="w-10 h-1 bg-slate-400/40 dark:bg-white/20 rounded-full" />
                </div>

                {/* Modal Header */}
                <div className="px-5 pt-3 sm:pt-5 pb-3.5 border-b border-slate-900/[0.06] dark:border-white/[0.06] flex items-center justify-between gap-2 shrink-0">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-2xl sig-btn-surface border flex items-center justify-center shrink-0">
                      <SolarIcon icon={QrCodeIcon} weight="Bold" className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display text-base font-medium text-slate-950 dark:text-white truncate">
                        {lang === 'bn' ? 'পেমেন্ট তথ্য' : 'Payment Details'}
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {profile.ownerName}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={onClose}
                    className="w-8 h-8 rounded-full bg-slate-900/[0.05] hover:bg-slate-900/[0.1] dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-slate-700 dark:text-white flex items-center justify-center cursor-pointer shrink-0"
                    aria-label="Close"
                  >
                    <SolarIcon icon={CloseCircleIcon} weight="Bold" className="w-4 h-4" />
                  </button>
                </div>

                {/* Top Segmented Tabs */}
                <div className="px-4 sm:px-5 pt-3 shrink-0">
                  <SlidableSegmentedControl
                    value={activeTab}
                    onChange={(next) => setActiveTab(next)}
                    className="bg-slate-900/[0.05] dark:bg-white/[0.06] border-slate-900/[0.06] dark:border-white/[0.07]"
                    buttonClassName="py-2 px-3 text-xs"
                    inactiveTextClassName="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    options={[
                      { value: 'qr', label: lang === 'bn' ? 'আমার QR ও প্যানেল' : 'My QR & Panel' },
                      { value: 'manage', label: lang === 'bn' ? 'সংরক্ষিত অ্যাকাউন্ট' : 'Saved Accounts' },
                    ]}
                  />
                </div>

                {/* Scrollable Body (keep both tabs mounted via CSS for instant 0ms tab switches) */}
                <div className="flex-1 min-h-0 overflow-y-auto hide-scrollbar p-4 sm:p-5 space-y-5">
                  <div className={activeTab === 'qr' ? 'surface-subcard border rounded-3xl p-5 sm:p-6 flex flex-col items-center text-center space-y-4 relative overflow-hidden' : 'hidden'}>
                      {/* Clean QR Box without corner borders or top name badge */}
                      <div className="relative p-4 rounded-[28px] bg-white shadow-[0_14px_34px_-14px_rgba(15,23,42,0.16)] border border-slate-200/85">

                        {qrMatrix ? (
                          <svg
                            viewBox={`-2.5 -2.5 ${qrMatrix.size + 5} ${qrMatrix.size + 5}`}
                            className="w-52 h-52 sm:w-56 sm:h-56 block"
                            role="img"
                            aria-label="Payment QR Code"
                            shapeRendering="geometricPrecision"
                          >
                            <rect
                              x={-2.5}
                              y={-2.5}
                              width={qrMatrix.size + 5}
                              height={qrMatrix.size + 5}
                              fill="#FFFFFF"
                              rx={2}
                            />
                            {/* Single compound SVG path for all circular data modules (1 DOM node instead of 1000+) */}
                            <path d={qrMatrix.pathData} fill="#0D0D0E" />
                            {/* Three cute squircle finder eyes with accent inner pupil */}
                            {[
                              [0, 0],
                              [0, qrMatrix.size - 7],
                              [qrMatrix.size - 7, 0],
                            ].map(([r0, c0], idx) => (
                              <g key={idx}>
                                <rect
                                  x={c0 + 0.48}
                                  y={r0 + 0.48}
                                  width={6.04}
                                  height={6.04}
                                  rx={1.85}
                                  fill="none"
                                  stroke="#0D0D0E"
                                  strokeWidth={0.96}
                                />
                                <rect
                                  x={c0 + 2}
                                  y={r0 + 2}
                                  width={3}
                                  height={3}
                                  rx={1.15}
                                  fill="#8E929B"
                                />
                              </g>
                            ))}
                          </svg>
                        ) : (
                          <div className="w-52 h-52 sm:w-56 sm:h-56 flex items-center justify-center text-slate-400 text-xs">
                            {lang === 'bn' ? 'QR তৈরি হচ্ছে...' : 'Preparing QR...'}
                          </div>
                        )}
                      </div>

                      {/* Tap Anywhere on QR ID to Copy with quiet fade confirmation */}
                      <button
                        type="button"
                        onClick={handleCopyQrId}
                        aria-live="polite"
                        title={lang === 'bn' ? 'QR আইডি কপি করতে ট্যাপ করুন' : 'Tap to copy QR ID'}
                        className={`inline-grid place-items-center overflow-hidden rounded-full py-1.5 px-3 cursor-pointer touch-press transition-colors duration-200 ${
                          copiedId
                            ? 'bg-slate-900/[0.05] text-slate-950 dark:bg-white/[0.1] dark:text-white'
                            : 'text-slate-700 hover:bg-slate-900/[0.04] hover:text-slate-950 dark:text-slate-200 dark:hover:bg-white/[0.06] dark:hover:text-white'
                        }`}
                      >
                        <span
                          aria-hidden={copiedId}
                          className={`col-start-1 row-start-1 inline-flex items-center justify-center gap-2 whitespace-nowrap transition-opacity duration-200 ease-out ${
                            copiedId ? 'opacity-0 pointer-events-none' : 'opacity-100'
                          }`}
                        >
                          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            QR ID
                          </span>
                          <span className="font-mono text-xs font-medium tracking-wider text-slate-950 dark:text-white">
                            {qrId}
                          </span>
                          <SolarIcon icon={CopyIcon} className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        </span>

                        <span
                          aria-hidden={!copiedId}
                          className={`col-start-1 row-start-1 inline-flex items-center justify-center gap-1.5 whitespace-nowrap text-xs font-medium transition-opacity duration-200 ease-out ${
                            copiedId ? 'opacity-100' : 'opacity-0 pointer-events-none'
                          }`}
                        >
                          <SolarIcon icon={CheckCircleIcon} className="w-3.5 h-3.5 opacity-85 shrink-0" />
                          <span>{lang === 'bn' ? 'আইডি কপি হয়েছে' : 'ID Copied'}</span>
                        </span>
                      </button>

                      <div className="space-y-1 max-w-xs">
                        <div className="font-display text-sm font-medium text-slate-950 dark:text-white">
                          {lang === 'bn'
                            ? 'পেমেন্ট তথ্য দেখতে QR স্ক্যান করুন'
                            : 'Scan to view payment details'}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                          {lang === 'bn'
                            ? 'যেকোনো ফোনের ক্যামেরা দিয়ে এই QR কোড স্ক্যান করলে আপনার মোবাইল ব্যাংকিং ও ব্যাংক নম্বর সহজেই দেখা ও কপি করা যাবে।'
                            : 'Anyone can scan this QR code with their phone camera to view and copy your payment information.'}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-center gap-2 w-full">
                        <button
                          type="button"
                          onClick={handleDownloadQrCard}
                          className="px-4 py-2 rounded-full surface-glass-interactive border text-xs font-medium text-slate-900 dark:text-white flex items-center gap-1.5 cursor-pointer touch-press"
                        >
                          <SolarIcon icon={DownloadMinimalisticIcon} className="w-3.5 h-3.5" />
                          <span>{lang === 'bn' ? 'QR সেভ' : 'Save QR'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('tick');
                            setActiveTab('manage');
                          }}
                          className="px-4 py-2 rounded-full sig-btn-surface border text-xs font-medium flex items-center gap-1.5 cursor-pointer touch-press"
                        >
                          <SolarIcon icon={PenIcon} weight="Bold" className="w-3.5 h-3.5" />
                          <span>{lang === 'bn' ? 'তথ্য যোগ / এডিট' : 'Edit Info'}</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('tick');
                          onOpenTarget({
                            ownerUid: profile.ownerUid,
                            inlineProfile: profile,
                            rawUrl: qrUrl,
                          });
                        }}
                        className="text-xs font-medium text-slate-500 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white underline underline-offset-4 cursor-pointer"
                      >
                        {lang === 'bn' ? 'পেমেন্ট প্রোফাইল প্রিভিউ দেখুন' : 'Preview Payment Details Page'}
                      </button>
                    </div>
                    {/* ================= MANAGE TAB ================= */}
                    <div className={activeTab === 'manage' ? 'space-y-6' : 'hidden'}>
                      {/* ---------- MFS SECTION ---------- */}
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2 px-1">
                          <div>
                            <h4 className="font-display text-sm font-medium text-slate-950 dark:text-white">
                              {lang === 'bn' ? 'মোবাইল ব্যাংকিং' : 'Mobile Banking'}
                            </h4>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {lang === 'bn' ? 'আপনার মোবাইল ব্যাংকিং অ্যাকাউন্ট নম্বর যোগ করুন' : 'Add your mobile banking accounts'}
                            </p>
                          </div>
                          {!showMfsForm && (
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic('single');
                                resetBankForm();
                                resetMfsForm();
                                setShowMfsForm(true);
                              }}
                              className="px-3 py-1.5 rounded-full sig-btn-surface border text-xs font-medium flex items-center gap-1 cursor-pointer touch-press shrink-0"
                            >
                              <SolarIcon icon={AddCircleIcon} weight="Bold" className="w-3.5 h-3.5" />
                              <span>{lang === 'bn' ? 'যোগ করুন' : 'Add MFS'}</span>
                            </button>
                          )}
                        </div>

                        {/* Add MFS Form (opens cleanly below section header when adding new) */}
                        {showMfsForm && !editingMfsId && renderMfsForm(false)}

                        {/* Saved MFS List (Press & Hold to Reorder, disabled while editing/adding) */}
                        {profile.mfsAccounts.length > 0 && (
                          <div ref={mfsListRef} className="relative space-y-2">
                            {dragReorder?.kind === 'mfs' && (
                              <div
                                aria-hidden="true"
                                className="pointer-events-none absolute left-0 right-0 top-0 rounded-2xl border-2 border-dashed border-emerald-500/60 dark:border-emerald-400/60 bg-emerald-500/[0.06] dark:bg-emerald-400/[0.08] flex items-center justify-center transition-transform duration-150 ease-out"
                                style={{
                                  height: `${dragReorder.cardHeight}px`,
                                  transform: `translate3d(0, ${dragReorder.slotOffsetTop}px, 0)`,
                                }}
                              >
                                <span className="text-[11px] font-medium text-emerald-700/80 dark:text-emerald-300/85">
                                  {lang === 'bn' ? 'এখানে বসবে' : 'Drop here'}
                                </span>
                              </div>
                            )}

                            {profile.mfsAccounts.map((mfs, idx) => {
                              const preset = getMfsPresetMeta(mfs.provider);
                              const presetLogo = getMfsLogoUrl(mfs.provider);
                              const logoUrl = mfs.provider === 'other' ? (mfs.customLogoUrl || null) : presetLogo;
                              const label = preset ? preset.name : (mfs.customName || 'Mobile Banking');
                              const isEditingThis = showMfsForm && editingMfsId === mfs.id;
                              const isDraggingList = dragReorder?.kind === 'mfs';
                              const isDragged = isDraggingList && dragReorder.id === mfs.id;
                              let shiftY = 0;
                              if (isDraggingList && !isDragged) {
                                if (dragReorder.sourceIndex < idx && idx <= dragReorder.targetIndex) {
                                  shiftY = -dragReorder.stepHeight;
                                } else if (dragReorder.targetIndex <= idx && idx < dragReorder.sourceIndex) {
                                  shiftY = dragReorder.stepHeight;
                                }
                              }

                              return (
                                <div
                                  key={mfs.id}
                                  ref={(el) => {
                                    if (el) mfsCardRefs.current.set(mfs.id, el);
                                    else mfsCardRefs.current.delete(mfs.id);
                                  }}
                                  data-no-sheet-drag={(!isReorderDisabled && profile.mfsAccounts.length > 1) || isDraggingList ? 'true' : undefined}
                                  onPointerDown={(e) => startCardHoldDrag(e, 'mfs', mfs.id, idx)}
                                  style={
                                    isDragged
                                      ? {
                                          transform: `translate3d(0, ${dragReorder.deltaY}px, 0) scale(1.02)`,
                                          touchAction: 'none',
                                        }
                                      : isDraggingList
                                      ? {
                                          transform: `translate3d(0, ${shiftY}px, 0)`,
                                          transition: 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)',
                                        }
                                      : !isReorderDisabled && profile.mfsAccounts.length > 1
                                      ? { touchAction: 'pan-y' }
                                      : undefined
                                  }
                                  className={`surface-subcard border rounded-2xl overflow-hidden select-none ${
                                    isDragged
                                      ? 'relative z-30 shadow-xl ring-2 ring-emerald-500/45 border-emerald-500/50 cursor-grabbing pointer-events-none'
                                      : isEditingThis
                                      ? 'relative z-10 border-slate-900/[0.14] dark:border-white/[0.16] shadow-sm'
                                      : !isReorderDisabled && profile.mfsAccounts.length > 1
                                      ? 'relative z-10 cursor-grab'
                                      : 'relative z-10'
                                  }`}
                                >
                                  <div className="p-3 flex items-center justify-between gap-2.5">
                                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                      <span
                                        data-card-drag-handle="true"
                                        data-no-sheet-drag="true"
                                        aria-hidden="true"
                                        className={`shrink-0 flex items-center justify-center touch-none ${
                                          profile.mfsAccounts.length > 1 && !isReorderDisabled
                                            ? 'text-slate-400 dark:text-slate-500 cursor-grab'
                                            : 'text-slate-300/70 dark:text-slate-600/70'
                                        }`}
                                      >
                                        <GripVertical className="w-4 h-4" />
                                      </span>
                                      <div className="w-10 h-10 aspect-square flex items-center justify-center shrink-0">
                                        {logoUrl ? (
                                          <img
                                            src={logoUrl}
                                            alt={label}
                                            loading="lazy"
                                            decoding="async"
                                            className="max-w-full max-h-full w-auto h-auto object-contain block"
                                            draggable={false}
                                          />
                                        ) : (
                                          <SolarIcon icon={SmartphoneIcon} className="w-5 h-5 text-slate-700 dark:text-slate-200" />
                                        )}
                                      </div>
                                      <div className="min-w-0">
                                        <div className="text-xs font-medium text-slate-950 dark:text-white truncate">{label}</div>
                                        <div className="font-mono text-xs font-medium text-slate-600 dark:text-slate-300 truncate">{mfs.number}</div>
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => (isEditingThis ? resetMfsForm() : openEditMfs(mfs))}
                                        className={`p-2 rounded-xl cursor-pointer transition-colors ${
                                          isEditingThis
                                            ? 'bg-slate-950/10 text-slate-950 dark:bg-white/15 dark:text-white'
                                            : 'hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08] text-slate-500 hover:text-slate-950 dark:hover:text-white'
                                        }`}
                                        title="Edit"
                                      >
                                          <SolarIcon icon={PenIcon} className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            triggerHaptic('tick');
                                            setPendingDelete({ kind: 'mfs', id: mfs.id, label: `${label} (${mfs.number})` });
                                          }}
                                          className="p-2 rounded-xl hover:bg-rose-500/10 text-slate-400 hover:text-rose-500 cursor-pointer"
                                          title="Delete"
                                        >
                                          <SolarIcon icon={TrashBinMinimalisticIcon} className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>

                                  {isEditingThis && renderMfsForm(true)}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* ---------- BANK SECTION ---------- */}
                      <div className="space-y-3 pt-2 border-t border-slate-900/[0.07] dark:border-white/[0.07]">
                        <div className="flex items-center justify-between gap-2 px-1">
                          <div>
                            <h4 className="font-display text-sm font-medium text-slate-950 dark:text-white">
                              {lang === 'bn' ? 'ব্যাংক অ্যাকাউন্ট' : 'Bank Accounts'}
                            </h4>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {lang === 'bn' ? 'ব্যাংক অ্যাকাউন্টের তথ্য যুক্ত করুন' : 'Add your bank account details'}
                            </p>
                          </div>
                          {!showBankForm && (
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic('single');
                                resetMfsForm();
                                resetBankForm();
                                setShowBankForm(true);
                              }}
                              className="px-3 py-1.5 rounded-full sig-btn-surface border text-xs font-medium flex items-center gap-1 cursor-pointer touch-press shrink-0"
                            >
                              <SolarIcon icon={AddCircleIcon} weight="Bold" className="w-3.5 h-3.5" />
                              <span>{lang === 'bn' ? 'ব্যাংক যোগ করুন' : 'Add Bank'}</span>
                            </button>
                          )}
                        </div>

                        {/* Add Bank Form (opens cleanly below section header when adding new) */}
                        {showBankForm && !editingBankId && renderBankForm(false)}

                        {/* Saved Bank List (Press & Hold to Reorder, disabled while editing/adding) */}
                        {profile.bankAccounts.length > 0 && (
                          <div ref={bankListRef} className="relative space-y-2">
                            {dragReorder?.kind === 'bank' && (
                              <div
                                aria-hidden="true"
                                className="pointer-events-none absolute left-0 right-0 top-0 rounded-2xl border-2 border-dashed border-emerald-500/60 dark:border-emerald-400/60 bg-emerald-500/[0.06] dark:bg-emerald-400/[0.08] flex items-center justify-center transition-transform duration-150 ease-out"
                                style={{
                                  height: `${dragReorder.cardHeight}px`,
                                  transform: `translate3d(0, ${dragReorder.slotOffsetTop}px, 0)`,
                                }}
                              >
                                <span className="text-[11px] font-medium text-emerald-700/80 dark:text-emerald-300/85">
                                  {lang === 'bn' ? 'এখানে বসবে' : 'Drop here'}
                                </span>
                              </div>
                            )}

                            {profile.bankAccounts.map((bank, idx) => {
                              const bankLogo = bank.logoUrl || getBankLogoUrl(bank.bankId, bank.bankName);
                              const isEditingThis = showBankForm && editingBankId === bank.id;
                              const isDraggingList = dragReorder?.kind === 'bank';
                              const isDragged = isDraggingList && dragReorder.id === bank.id;
                              let shiftY = 0;
                              if (isDraggingList && !isDragged) {
                                if (dragReorder.sourceIndex < idx && idx <= dragReorder.targetIndex) {
                                  shiftY = -dragReorder.stepHeight;
                                } else if (dragReorder.targetIndex <= idx && idx < dragReorder.sourceIndex) {
                                  shiftY = dragReorder.stepHeight;
                                }
                              }

                              return (
                                <div
                                  key={bank.id}
                                  ref={(el) => {
                                    if (el) bankCardRefs.current.set(bank.id, el);
                                    else bankCardRefs.current.delete(bank.id);
                                  }}
                                  data-no-sheet-drag={(!isReorderDisabled && profile.bankAccounts.length > 1) || isDraggingList ? 'true' : undefined}
                                  onPointerDown={(e) => startCardHoldDrag(e, 'bank', bank.id, idx)}
                                  style={
                                    isDragged
                                      ? {
                                          transform: `translate3d(0, ${dragReorder.deltaY}px, 0) scale(1.02)`,
                                          touchAction: 'none',
                                        }
                                      : isDraggingList
                                      ? {
                                          transform: `translate3d(0, ${shiftY}px, 0)`,
                                          transition: 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)',
                                        }
                                      : !isReorderDisabled && profile.bankAccounts.length > 1
                                      ? { touchAction: 'pan-y' }
                                      : undefined
                                  }
                                  className={`surface-subcard border rounded-2xl overflow-hidden select-none ${
                                    isDragged
                                      ? 'relative z-30 shadow-xl ring-2 ring-emerald-500/45 border-emerald-500/50 cursor-grabbing pointer-events-none'
                                      : isEditingThis
                                      ? 'relative z-10 border-slate-900/[0.14] dark:border-white/[0.16] shadow-sm'
                                      : !isReorderDisabled && profile.bankAccounts.length > 1
                                      ? 'relative z-10 cursor-grab'
                                      : 'relative z-10'
                                  }`}
                                >
                                  <div className="p-3.5 flex items-center justify-between gap-2.5">
                                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                      <span
                                        data-card-drag-handle="true"
                                        data-no-sheet-drag="true"
                                        aria-hidden="true"
                                        className={`shrink-0 flex items-center justify-center touch-none ${
                                          profile.bankAccounts.length > 1 && !isReorderDisabled
                                            ? 'text-slate-400 dark:text-slate-500 cursor-grab'
                                            : 'text-slate-300/70 dark:text-slate-600/70'
                                        }`}
                                      >
                                        <GripVertical className="w-4 h-4" />
                                      </span>
                                      <div className="w-10 h-10 aspect-square flex items-center justify-center shrink-0">
                                        {bankLogo ? (
                                          <img
                                            src={bankLogo}
                                            alt={bank.bankName}
                                            loading="lazy"
                                            decoding="async"
                                            className="max-w-full max-h-full w-auto h-auto object-contain block"
                                            draggable={false}
                                          />
                                        ) : (
                                          <SolarIcon icon={BankIcon} className="w-5 h-5 text-slate-700 dark:text-slate-200" />
                                        )}
                                      </div>
                                      <div className="min-w-0">
                                        <div className="text-xs font-medium text-slate-950 dark:text-white truncate">{bank.bankName}</div>
                                        <div className="text-[11px] text-slate-600 dark:text-slate-300 truncate">{bank.accountName}</div>
                                        <div className="font-mono text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">{bank.accountNumber}</div>
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => (isEditingThis ? resetBankForm() : openEditBank(bank))}
                                        className={`p-2 rounded-xl cursor-pointer transition-colors ${
                                          isEditingThis
                                            ? 'bg-slate-950/10 text-slate-950 dark:bg-white/15 dark:text-white'
                                            : 'hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08] text-slate-500 hover:text-slate-950 dark:hover:text-white'
                                        }`}
                                        title="Edit"
                                      >
                                        <SolarIcon icon={PenIcon} className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          triggerHaptic('tick');
                                          setPendingDelete({ kind: 'bank', id: bank.id, label: `${bank.bankName} (${bank.accountNumber})` });
                                        }}
                                        className="p-2 rounded-xl hover:bg-rose-500/10 text-slate-400 hover:text-rose-500 cursor-pointer"
                                        title="Delete"
                                      >
                                        <SolarIcon icon={TrashBinMinimalisticIcon} className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>

                                  {isEditingThis && renderBankForm(true)}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                </div>

                {/* Always-Visible Bottom Section: Scan QR + Enter QR ID */}
                <div className="px-4 sm:px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-4 border-t border-slate-900/[0.06] dark:border-white/[0.06] bg-white/40 dark:bg-white/[0.02] shrink-0">
                  <div className="grid grid-cols-2 items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('single');
                        onOpenScanner();
                      }}
                      className="min-h-[40px] py-2.5 px-3 rounded-full sig-btn-surface border text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer touch-press shadow-xs"
                    >
                      <SolarIcon icon={ScannerIcon} weight="Bold" className="w-3.5 h-3.5" />
                      <span>{lang === 'bn' ? 'QR স্ক্যান' : 'Scan QR'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('single');
                        setEnteredQrId('');
                        setShowEnterQrIdModal(true);
                      }}
                      className="min-h-[44px] py-3 px-3 rounded-full surface-subcard border hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.08] text-slate-800 dark:text-white text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer touch-press transition-colors"
                    >
                      <SolarIcon icon={MentionCircleIcon} className="w-3.5 h-3.5" />
                      <span>{lang === 'bn' ? 'QR আইডি দিন' : 'Enter QR ID'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
      </ModalPortal>

      {/* Enter QR ID Popup Modal */}
      <ModalPortal lockScroll={false}>
        {showEnterQrIdModal && (
          <div className="payment-details-surface fixed inset-0 z-[162] flex items-end sm:items-center justify-center p-0 sm:p-4 no-select overflow-hidden">
            <div
              className="absolute inset-0 bg-slate-950/30 dark:bg-black/42 animate-backdrop-blur"
              onClick={() => setShowEnterQrIdModal(false)}
            />
            <div
              onClick={(e) => e.stopPropagation()}
              className="glass-modal w-full sm:max-w-sm rounded-t-[2rem] sm:rounded-3xl border p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-6 relative z-10 space-y-4 shadow-2xl animate-slide-up"
            >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-2xl sig-btn-surface border flex items-center justify-center shrink-0">
                      <SolarIcon icon={MentionCircleIcon} weight="Bold" className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="font-display text-base font-medium text-slate-950 dark:text-white">
                        {lang === 'bn' ? 'QR আইডি দিন' : 'Enter QR ID'}
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {lang === 'bn' ? 'পেমেন্ট তথ্য দেখতে আইডি লিখুন' : 'View someone’s payment details'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowEnterQrIdModal(false)}
                    className="w-8 h-8 rounded-full bg-slate-900/[0.05] hover:bg-slate-900/[0.1] dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-slate-700 dark:text-white flex items-center justify-center cursor-pointer"
                  >
                    <SolarIcon icon={CloseCircleIcon} weight="Bold" className="w-4 h-4" />
                  </button>
                </div>

                <form onSubmit={handleOpenByQrId} className="space-y-3">
                  <input
                    type="text"
                    value={enteredQrId}
                    onChange={(e) => setEnteredQrId(e.target.value)}
                    placeholder="CL-XXXX-XXXX"
                    autoFocus
                    className="w-full px-4 py-3 rounded-2xl bg-white/80 dark:bg-white/[0.06] border border-slate-900/[0.1] dark:border-white/[0.1] text-sm font-mono font-medium text-slate-950 dark:text-white outline-none uppercase"
                  />
                  <div className="flex gap-2.5">
                    <button
                      type="button"
                      onClick={() => setShowEnterQrIdModal(false)}
                      className="flex-1 py-2.5 rounded-full surface-subcard border text-xs font-medium text-slate-800 dark:text-white cursor-pointer touch-press"
                    >
                      {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                    </button>
                    <button
                      type="submit"
                      disabled={!enteredQrId.trim() || resolvingQrId}
                      className="flex-1 py-2.5 rounded-full sig-btn-surface border text-xs font-medium disabled:opacity-40 cursor-pointer touch-press"
                    >
                      {resolvingQrId
                        ? (lang === 'bn' ? 'খোঁজা হচ্ছে...' : 'Opening...')
                        : (lang === 'bn' ? 'খুলুন' : 'Open')}
                    </button>
                  </div>
                </form>
            </div>
          </div>
        )}
      </ModalPortal>

      {/* Delete Account Confirmation Modal */}
      <ModalPortal lockScroll={false}>
        {pendingDelete && (
          <div className="fixed inset-0 z-[165] flex items-end sm:items-center justify-center p-0 sm:p-4 no-select overflow-hidden">
            <div
              className="absolute inset-0 bg-slate-950/30 dark:bg-black/42 animate-backdrop-blur"
              onClick={() => setPendingDelete(null)}
            />
            <div
              onClick={(e) => e.stopPropagation()}
              className="glass-modal w-full sm:max-w-sm rounded-t-[2rem] sm:rounded-3xl border p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-6 relative z-10 text-center space-y-4 shadow-2xl animate-slide-up"
            >
                <div className="w-11 h-11 rounded-2xl bg-rose-500/12 text-rose-500 flex items-center justify-center mx-auto">
                  <SolarIcon icon={DangerTriangleIcon} className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h4 className="font-display text-base font-medium text-slate-950 dark:text-white">
                    {lang === 'bn' ? 'অ্যাকাউন্ট মুছে ফেলবেন?' : 'Remove Account?'}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 break-words">
                    {lang === 'bn'
                      ? `আপনি কি নিশ্চিতভাবে "${pendingDelete.label}" মুছে ফেলতে চান?`
                      : `Are you sure you want to remove "${pendingDelete.label}" from your payment details?`}
                  </p>
                </div>
                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPendingDelete(null)}
                    className="flex-1 py-2.5 rounded-full surface-subcard border text-xs font-medium text-slate-800 dark:text-white cursor-pointer touch-press"
                  >
                    {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmDelete}
                    className="flex-1 py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium cursor-pointer touch-press"
                  >
                    {lang === 'bn' ? 'মুছে ফেলুন' : 'Remove'}
                  </button>
                </div>
            </div>
          </div>
        )}
      </ModalPortal>

      {pendingContactChoice && (
        <ContactNumberPickerModal
          isOpen={!!pendingContactChoice}
          contactName={pendingContactChoice.contactName}
          numbers={pendingContactChoice.numbers}
          onSelectNumber={(chosen) => {
            const cleanedNum = cleanMfsNumberInput(chosen, mfsProvider);
            setMfsNumber(cleanedNum);
            setPendingContactChoice(null);
            if (mfsProvider === 'rocket' && cleanedNum.length < 12) {
              toast.info(
                lang === 'bn'
                  ? 'রকেটের শেষ ১ ডিজিট যোগ করুন'
                  : 'Please add the remaining Rocket digit'
              );
            }
          }}
          onClose={() => setPendingContactChoice(null)}
          lang={lang}
        />
      )}
    </>
  );
}
