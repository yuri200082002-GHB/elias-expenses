import { useState, useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { format } from 'date-fns';
import { X, Plus, Calendar as CalendarIcon, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { TransactionType, Recipient, Transaction } from '@/types';
import { useCreateRecipient } from '@/hooks/useRecipients';
import { useCreateTransaction, useUpdateTransaction } from '@/hooks/useTransactions';
import { useAuth } from '@/context/AuthContext';
import { showSuccess, showError } from '@/utils/toast';
import {
  loadDraft,
  saveDraft,
  clearDraft,
  hasDraftContent,
  type TransactionDraft,
} from '@/lib/transactionDraft';

const transactionSchema = z.object({
  type: z.enum(['incoming', 'outgoing']),
  amount: z.string().min(1, 'Amount is required').refine(
    (val) => !isNaN(parseFloat(val)) && parseFloat(val) > 0,
    'Amount must be a positive number'
  ),
  date: z.string().min(1, 'Date is required'),
  senderName: z.string().optional(),
  recipientId: z.string().optional(),
  notes: z.string().optional(),
}).refine((data) => {
  if (data.type === 'outgoing') {
    return !!data.recipientId && data.recipientId.trim().length > 0;
  }
  return true;
}, {
  message: 'Recipient is required for outgoing transactions',
  path: ['recipientId'],
});

type TransactionFormData = z.infer<typeof transactionSchema>;

interface TransactionFormProps {
  onSuccess: () => void;
  onCancel: () => void;
  initialData?: Transaction | null;
  recipients: Recipient[];
  isLoading?: boolean;
}

export function TransactionForm({ onSuccess, onCancel, initialData, recipients, isLoading }: TransactionFormProps) {
  const { user } = useAuth();
  const [showNewRecipient, setShowNewRecipient] = useState(false);
  const [newRecipientName, setNewRecipientName] = useState('');
  const newRecipientNameRef = useRef('');
  const createRecipient = useCreateRecipient();
  const createTransaction = useCreateTransaction();
  const updateTransaction = useUpdateTransaction();

  const form = useForm<TransactionFormData>({
    resolver: zodResolver(transactionSchema),
    defaultValues: {
      type: initialData?.type || 'outgoing',
      amount: initialData?.amount_cents ? (initialData.amount_cents / 100).toFixed(2) : '',
      date: initialData?.date || format(new Date(), 'yyyy-MM-dd'),
      senderName: initialData?.sender_name || '',
      recipientId: initialData?.recipient_id || '',
      notes: initialData?.notes || '',
    },
  });

  useEffect(() => {
    if (initialData) {
      form.reset({
        type: initialData.type,
        amount: (initialData.amount_cents / 100).toFixed(2),
        date: initialData.date,
        senderName: initialData.sender_name || '',
        recipientId: initialData.recipient_id || '',
        notes: initialData.notes || '',
      });
    } else {
      // Restore an unfinished draft (create mode only)
      const draft = user ? loadDraft(user.id) : null;
      if (draft && hasDraftContent(draft)) {
        form.reset({
          type: draft.type,
          amount: draft.amount,
          date: draft.date,
          senderName: draft.senderName || '',
          recipientId: draft.recipientId || '',
          notes: draft.notes || '',
        });
        if (draft.newRecipientName) {
          setNewRecipientName(draft.newRecipientName);
          setShowNewRecipient(true);
        }
      } else {
        form.reset({
          type: 'outgoing',
          amount: '',
          date: format(new Date(), 'yyyy-MM-dd'),
          senderName: '',
          recipientId: '',
          notes: '',
        });
      }
    }
  }, [initialData, form, user]);

  // Sync newRecipientName into a ref for use in draft persistence
  useEffect(() => { newRecipientNameRef.current = newRecipientName; }, [newRecipientName]);

  // Persist draft on every field change (create mode only)
  useEffect(() => {
    if (initialData || !user) return;
    const subscription = form.watch((values) => {
      const draft: TransactionDraft = {
        type: values.type as 'incoming' | 'outgoing',
        amount: values.amount || '',
        date: values.date || '',
        senderName: values.senderName || '',
        recipientId: values.recipientId || '',
        notes: values.notes || '',
        newRecipientName: newRecipientNameRef.current,
      };
      if (hasDraftContent(draft)) {
        saveDraft(user.id, draft);
      } else {
        clearDraft(user.id);
      }
    });
    return () => subscription.unsubscribe();
  }, [form, user, initialData]);

  // Persist draft when the new-recipient name changes
  useEffect(() => {
    if (initialData || !user) return;
    const values = form.getValues();
    const draft: TransactionDraft = {
      type: values.type,
      amount: values.amount || '',
      date: values.date || '',
      senderName: values.senderName || '',
      recipientId: values.recipientId || '',
      notes: values.notes || '',
      newRecipientName,
    };
    if (hasDraftContent(draft)) {
      saveDraft(user.id, draft);
    } else {
      clearDraft(user.id);
    }
  }, [newRecipientName, form, user, initialData]);

  // Flush draft on visibility change / page hide so a refresh or tab switch
  // never loses the latest keystrokes
  useEffect(() => {
    if (initialData || !user) return;
    const flush = () => {
      const values = form.getValues();
      const draft: TransactionDraft = {
        type: values.type,
        amount: values.amount || '',
        date: values.date || '',
        senderName: values.senderName || '',
        recipientId: values.recipientId || '',
        notes: values.notes || '',
        newRecipientName: newRecipientNameRef.current,
      };
      if (hasDraftContent(draft)) {
        saveDraft(user.id, draft);
      }
    };
    const onVisibility = () => { if (document.visibilityState === 'hidden') flush(); };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', flush);
    };
  }, [form, user, initialData]);

  const handleNewRecipientSubmit = async () => {
    if (!newRecipientName.trim()) return;
    if (!user) {
      showError('You must be signed in to create a recipient');
      return;
    }
    try {
      const created = await createRecipient.mutateAsync({
        name: newRecipientName.trim(),
        createdBy: user.id,
      });
      setNewRecipientName('');
      setShowNewRecipient(false);
      form.setValue('recipientId', created.id, { shouldValidate: true });
      showSuccess(`Recipient "${created.name}" created`);
    } catch (error: any) {
      showError(error?.message || 'Failed to create recipient');
    }
  };

  const onSubmit = async (data: TransactionFormData) => {
    if (!user) {
      showError('You must be signed in to perform this action');
      return;
    }

    const amount_cents = Math.round(parseFloat(data.amount) * 100);

    try {
      if (initialData?.id) {
        await updateTransaction.mutateAsync({
          id: initialData.id,
          type: data.type,
          amount_cents,
          date: data.date,
          sender_name: data.type === 'incoming' ? (data.senderName?.trim() || null) : null,
          recipient_id: data.type === 'outgoing' ? (data.recipientId || null) : null,
          notes: data.notes?.trim() || null,
        });
        showSuccess('Transaction updated successfully');
      } else {
        await createTransaction.mutateAsync({
          type: data.type,
          amount_cents,
          date: data.date,
          sender_name: data.type === 'incoming' ? (data.senderName?.trim() || null) : null,
          recipient_id: data.type === 'outgoing' ? (data.recipientId || null) : null,
          notes: data.notes?.trim() || null,
          created_by: user.id,
        });
        showSuccess('Transaction added successfully');
        // Clear the draft only after a successful save
        if (user) {
          clearDraft(user.id);
        }
      }
      onSuccess();
    } catch (err: any) {
      // Keep the draft if save fails
      showError(err?.message || 'Failed to save transaction');
    }
  };

  const currentType = form.watch('type');
  const isSaving = isLoading || createTransaction.isPending || updateTransaction.isPending;

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      {/* Type toggle */}
      <div className="flex gap-2">
        {(['incoming', 'outgoing'] as TransactionType[]).map((type) => (
          <button
            key={type}
            type="button"
            onClick={() => {
              form.setValue('type', type, { shouldValidate: true });
              if (type === 'incoming') {
                form.setValue('recipientId', '');
              }
            }}
            className={cn(
              'flex-1 py-2.5 rounded-lg font-medium text-sm transition-colors',
              currentType === type
                ? type === 'incoming'
                  ? 'bg-green-600 text-white'
                  : 'bg-red-600 text-white'
                : 'bg-navy-800 text-navy-300 hover:bg-navy-700'
            )}
          >
            {type.charAt(0).toUpperCase() + type.slice(1)}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="amount" className="block text-sm font-medium mb-1">
            Amount ($)
          </Label>
          <Input
            id="amount"
            type="number"
            step="0.01"
            min="0.01"
            placeholder="0.00"
            {...form.register('amount')}
            className={cn('bg-navy-800 border-navy-700', form.formState.errors.amount && 'border-red-500')}
          />
          {form.formState.errors.amount && (
            <p className="text-red-400 text-xs mt-1">{form.formState.errors.amount.message}</p>
          )}
        </div>
        <div>
          <Label htmlFor="date" className="block text-sm font-medium mb-1">
            Date
          </Label>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="outline"
                className={cn('w-full justify-start text-left bg-navy-800 border-navy-700', form.formState.errors.date && 'border-red-500')}
              >
                <CalendarIcon className="mr-2 h-4 w-4 text-navy-400" />
                {form.watch('date') ? format(new Date(form.watch('date')), 'MMM d, yyyy') : 'Select date'}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto max-w-[calc(100vw-2rem)] bg-navy-900 border-navy-700 p-0" align="start">
              <Calendar
                mode="single"
                selected={form.watch('date') ? new Date(form.watch('date')) : undefined}
                onSelect={(date) => {
                  if (date) {
                    form.setValue('date', format(date, 'yyyy-MM-dd'), { shouldValidate: true });
                  }
                }}
                initialFocus
              />
            </PopoverContent>
          </Popover>
          {form.formState.errors.date && (
            <p className="text-red-400 text-xs mt-1">{form.formState.errors.date.message}</p>
          )}
        </div>
      </div>

      {currentType === 'incoming' && (
        <div>
          <Label htmlFor="senderName" className="block text-sm font-medium mb-1">
            Sender Name (optional)
          </Label>
          <Input
            id="senderName"
            placeholder="Who sent this?"
            {...form.register('senderName')}
            className="bg-navy-800 border-navy-700"
          />
        </div>
      )}

      {currentType === 'outgoing' && (
        <div>
          <Label className="block text-sm font-medium mb-1">
            Recipient <span className="text-blue-400">*</span>
          </Label>
          <div className="flex gap-2">
            <Select
              value={form.watch('recipientId') || undefined}
              onValueChange={(value) => {
                form.setValue('recipientId', value, { shouldValidate: true });
                setShowNewRecipient(false);
              }}
            >
              <SelectTrigger className="bg-navy-800 border-navy-700">
                <SelectValue placeholder="Select a recipient" />
              </SelectTrigger>
              <SelectContent className="bg-navy-900 border-navy-700">
                {recipients.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              type="button"
              variant="outline"
              size="icon"
              title="Add new recipient"
              onClick={() => {
                setShowNewRecipient(!showNewRecipient);
              }}
              className="bg-navy-800 border-navy-700 hover:bg-navy-700"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
          {form.formState.errors.recipientId && (
            <p className="text-red-400 text-xs mt-1">{form.formState.errors.recipientId.message}</p>
          )}

          {showNewRecipient && (
            <div className="mt-2 flex gap-2 p-2 bg-navy-800/60 rounded-lg border border-navy-700">
              <Input
                placeholder="New recipient name"
                value={newRecipientName}
                onChange={(e) => setNewRecipientName(e.target.value)}
                className="flex-1 bg-navy-800 border-navy-700"
                autoFocus
              />
              <Button
                type="button"
                onClick={handleNewRecipientSubmit}
                disabled={createRecipient.isPending || !newRecipientName.trim()}
                className="bg-blue-500 hover:bg-blue-600"
              >
                {createRecipient.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Add'}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setShowNewRecipient(false)}
                className="text-navy-400"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          )}
        </div>
      )}

      <div>
        <Label htmlFor="notes" className="block text-sm font-medium mb-1">
          Notes (optional)
        </Label>
        <Textarea
          id="notes"
          placeholder="Add any notes..."
          rows={3}
          {...form.register('notes')}
          className="bg-navy-800 border-navy-700"
        />
      </div>

      <div className="flex gap-2 pt-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            // Explicit discard: clear the draft
            if (user && !initialData) {
              clearDraft(user.id);
            }
            onCancel();
          }}
          disabled={isSaving}
          className="flex-1 bg-navy-800 border-navy-700"
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={isSaving}
          className="flex-1 bg-blue-500 hover:bg-blue-600 text-white"
        >
          {isSaving ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Saving...
            </>
          ) : initialData?.id ? (
            'Update Transaction'
          ) : (
            'Add Transaction'
          )}
        </Button>
      </div>
    </form>
  );
}