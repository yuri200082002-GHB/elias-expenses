export interface TransactionDraft {
  type: 'incoming' | 'outgoing';
  amount: string;
  date: string;
  senderName?: string;
  recipientId?: string;
  notes?: string;
  newRecipientName?: string;
}

const DRAFT_PREFIX = 'transaction-draft:';

export function draftKey(userId: string): string {
  return `${DRAFT_PREFIX}${userId}`;
}

export function loadDraft(userId: string): TransactionDraft | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(draftKey(userId));
    if (!raw) return null;
    return JSON.parse(raw) as TransactionDraft;
  } catch {
    return null;
  }
}

export function saveDraft(userId: string, draft: TransactionDraft): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(draftKey(userId), JSON.stringify(draft));
  } catch {
    // ignore quota errors
  }
}

export function clearDraft(userId: string): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(draftKey(userId));
  } catch {
    // ignore
  }
}

export function hasDraftContent(draft: TransactionDraft | null): boolean {
  if (!draft) return false;
  return (
    (draft.amount?.trim() ?? '') !== '' ||
    (draft.senderName?.trim() ?? '') !== '' ||
    (draft.recipientId?.trim() ?? '') !== '' ||
    (draft.notes?.trim() ?? '') !== '' ||
    (draft.newRecipientName?.trim() ?? '') !== ''
  );
}