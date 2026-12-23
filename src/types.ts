export interface UserSettings {
  uid: string;
  email: string;
  theme: 'light' | 'dark';
  dailyReminderTime: string; // e.g. "09:00"
  createdAt: any; // Firestore Timestamp or ISO string
  updatedAt: any;
  transactionsCount?: number;
  autoMergeStatements?: boolean;
  statementKeepCount?: number;
  biometricEnabled?: boolean;
}

export interface Customer {
  id: string;
  userId: string;
  name: string;
  phone: string;
  photoUrl?: string | null;
  outstandingDue: number; // calculated balance sum
  createdAt: any;
  updatedAt: any;
  isDeleted?: boolean;
  deletedAt?: any;
  isPinned?: boolean;
  accountType?: 'standard' | 'credit_card';
  billingDay?: number; // 1-31 day of month for credit card statement cycle
  linkedSmsSender?: string | null; // Optional bank SMS sender ID for auto-recording card expenses
}

export interface TransactionAuditEntry {
  amount: number;
  date: any;
  description?: string;
  editedAt: any;
}

export interface Transaction {
  id: string;
  userId: string;
  customerId: string;
  customerName: string;
  type: 'due' | 'payment';
  amount: number;
  description: string;
  tag?: string;
  customIcon?: string;
  date: any;
  createdAt: any;
  isEdited?: boolean;
  editedAt?: any;
  promisedDate?: string | null;
  voiceNoteUrl?: string | null;
  voiceDuration?: number | null;
  auditHistory?: TransactionAuditEntry[];
  archivedAt?: any;
}

export interface Reminder {
 id: string;
 userId: string;
 customerId: string;
 customerName: string;
 notes: string;
 dueDate: any; // Target pay date
 active: boolean;
 createdAt: any;
 type?: 'customer' | 'emi';
 goalId?: string;
 emiDayOfMonth?: number;
 installmentAmount?: number;
}

export interface FirestoreErrorInfo {
 error: string;
 operationType: 'create' | 'update' | 'delete' | 'list' | 'get' | 'write';
 path: string | null;
 authInfo: {
 userId?: string | null;
 email?: string | null;
 emailVerified?: boolean | null;
 isAnonymous?: boolean | null;
 };
}

export interface GoalContribution {
  id: string;
  amount: number;
  date: string; // ISO string
  note?: string;
  type?: 'deposit' | 'withdrawal';
}

export interface SavingGoal {
  id: string;
  userId: string;
  customerId?: string;
  customerName?: string;
  title: string;
  targetAmount: number;
  savedAmount: number;
  frequency: 'daily' | 'weekly' | 'monthly' | 'flexible';
  installmentAmount?: number;
  notes?: string;
  status: 'active' | 'completed' | 'cancelled';
  createdAt: any;
  updatedAt: any;
  type: 'savings' | 'deposit';
  isOpenEnded?: boolean;
  principalAmount?: number;
  interestRate?: number;
  interestAmount?: number;
  tenure?: number;
  contributions: GoalContribution[];
}

export interface ImportProgress {
  stage: 'parsing' | 'saving' | 'summaries' | 'done';
  percent: number;
  currentBatch?: number;
  totalBatches?: number;
  processedCount?: number;
  totalCount?: number;
  message: string;
}

export interface CustomTagDefinition {
  id: string;
  type: 'due' | 'payment';
  name: string;
  color: string;
  iconName?: string | null;
  logoDataUrl?: string | null;
  imageOnly?: boolean;
  shared?: boolean;
  enabled: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface UserTagConfig {
  disabledDueTags: string[];
  disabledPaymentTags: string[];
  sharedDefaultTags?: string[];
  customTags: CustomTagDefinition[];
  updatedAt?: string;
}

export type MfsPresetProviderId = 'bkash' | 'mcash' | 'nagad' | 'upay' | 'rocket' | 'gpay' | 'other';

export interface MfsAccountEntry {
  id: string;
  provider: MfsPresetProviderId;
  customName?: string;
  customIcon?: string;
  customLogoUrl?: string | null;
  number: string;
  accountType?: 'personal' | 'agent' | 'merchant';
}

export interface BankAccountEntry {
  id: string;
  bankId: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
  branchName?: string;
  routingNumber?: string;
  logoUrl?: string | null;
}

export interface PaymentStashProfile {
  ownerUid: string;
  qrId?: string;
  ownerName: string;
  ownerPhotoUrl?: string | null;
  mfsAccounts: MfsAccountEntry[];
  bankAccounts: BankAccountEntry[];
  updatedAt: string;
}


