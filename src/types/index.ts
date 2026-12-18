export type UserRole = 'admin' | 'viewer';
export type ApprovalStatus = 'pending' | 'approved';
export type TransactionType = 'incoming' | 'outgoing';

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  role: UserRole;
  approval_status: ApprovalStatus;
  created_at: string;
  updated_at: string;
  invited_by: string | null;
  invitation_token: string | null;
  invitation_expires: string | null;
  deleted_at: string | null;
}

export interface Recipient {
  id: string;
  name: string;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amount_cents: number;
  date: string;
  sender_name: string | null;
  recipient_id: string | null;
  notes: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  recipient?: Recipient | null;
}

export interface Settings {
  id: number;
  currency_code: string;
  currency_symbol: string;
  updated_at: string;
}

export interface TransactionFilters {
  dateFrom?: string;
  dateTo?: string;
  type?: TransactionType;
  recipientId?: string;
}

export interface LedgerSummary {
  currentBalance: number;
  totalIncoming: number;
  totalOutgoing: number;
}

export interface RecipientSummary {
  recipient: Recipient;
  totalOutgoing: number;
  transactionCount: number;
}