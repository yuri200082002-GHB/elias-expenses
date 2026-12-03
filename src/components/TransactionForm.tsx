import { useState } from 'react';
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
import { X, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { TransactionType, Recipient } from '@/types';
import { useCreateRecipient } from '@/hooks/useRecipients';

const transactionSchema = z.object({
  type: z.enum(['incoming', 'outgoing']),
  amount: z.string().min(1, 'Amount is required').refine((val) => parseFloat(val) > 0, 'Amount must be positive'),
  date: z.string().min(1, 'Date is required'),
  senderName: z.string().optional(),
  recipientId: z.string().optional(),
  notes: z.string().optional(),
});

type TransactionFormData = z.infer<typeof transactionSchema>;

interface TransactionFormProps {
  onSuccess: () => void;
  onCancel: () => void;
  initialData?: Partial<TransactionFormData> & { id?: string };
  recipients: Recipient[];
  isLoading?: boolean;
}

export function TransactionForm({ onSuccess, onCancel, initialData, recipients, isLoading }: TransactionFormProps) {
  const [showNewRecipient, setShowNewRecipient] = useState(false);
  const [newRecipientName, setNewRecipientName] = useState('');
  const createRecipient = useCreateRecipient();

  const form = useForm<TransactionFormData>({
    resolver: zodResolver(transactionSchema),
    defaultValues: {
      type: 'outgoing',
      amount: '',
      date: format(new Date(), 'yyyy-MM-dd'),
      senderName: '',
      recipientId: '',
      notes: '',
      ...initialData,
    },
  });

  const handleNewRecipientSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRecipientName.trim()) return;
    try {
      await createRecipient.mutateAsync(newRecipientName.trim());
      setNewRecipientName('');
      setShowNewRecipient(false);
    } catch (error) {
      console.error('Failed to create recipient:', error);
    }
  };

  const onSubmit = async (data: TransactionFormData) => {
    onSuccess();
  };

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      <div className="flex gap-2">
        {(['incoming', 'outgoing'] as TransactionType[]).map((type) => (
          <button
            key={type}
            type="button"
            onClick={() => form.setValue('type', type, { shouldValidate: true })}
            className={cn(
              'flex-1 py-2.5 rounded-lg font-medium text-sm transition-colors',
              form.watch('type') === type
                ? 'bg-blue-500 text-white'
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
            Amount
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
                variant="outline"
                className={cn('w-full justify-start bg-navy-800 border-navy-700', form.formState.errors.date && 'border-red-500')}
                {...form.register('date')}
              >
                {form.watch('date') ? format(new Date(form.watch('date')), 'MMM d, yyyy') : 'Select date'}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="bg-navy-900 border-navy-700" align="start">
              <Calendar
                mode="single"
                selected={form.watch('date') ? new Date(form.watch('date')) : undefined}
                onSelect={(date) => form.setValue('date', format(date, 'yyyy-MM-dd'), { shouldValidate: true })}
                initialFocus
              />
            </PopoverContent>
          </Popover>
          {form.formState.errors.date && (
            <p className="text-red-400 text-xs mt-1">{form.formState.errors.date.message}</p>
          )}
        </div>
      </div>

      {form.watch('type') === 'incoming' && (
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

      {form.watch('type') === 'outgoing' && (
        <div>
          <Label className="block text-sm font-medium mb-1">
            Recipient <span className="text-blue-400">*</span>
          </Label>
          <div className="flex gap-2">
            <Select
              onValueChange={(value) => {
                form.setValue('recipientId', value);
                setShowNewRecipient(false);
              }}
            >
              <SelectTrigger className="bg-navy-800 border-navy-700">
                <SelectValue placeholder="Select or create recipient" />
              </SelectTrigger>
              <SelectContent className="bg-navy-900 border-navy-700">
                {recipients.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.name}
                  </SelectItem>
                ))}
                <SelectItem value="__new__">+ Create new recipient</SelectItem>
              </SelectContent>
            </Select>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => {
                setShowNewRecipient(true);
                form.setValue('recipientId', '');
              }}
              className="bg-navy-800 border-navy-700"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
          {form.formState.errors.recipientId && (
            <p className="text-red-400 text-xs mt-1">{form.formState.errors.recipientId.message}</p>
          )}
          
          {showNewRecipient && (
            <form onSubmit={handleNewRecipientSubmit} className="mt-2 flex gap-2">
              <Input
                placeholder="New recipient name"
                value={newRecipientName}
                onChange={(e) => setNewRecipientName(e.target.value)}
                className="flex-1 bg-navy-800 border-navy-700"
                autoFocus
              />
              <Button type="submit" disabled={createRecipient.isPending} className="bg-blue-500 hover:bg-blue-600">
                {createRecipient.isPending ? 'Creating...' : 'Add'}
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setShowNewRecipient(false)}>
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </form>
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
        <Button type="button" variant="outline" onClick={onCancel} className="flex-1 bg-navy-800 border-navy-700">
          Cancel
        </Button>
        <Button type="submit" disabled={isLoading} className="flex-1 bg-blue-500 hover:bg-blue-600">
          {isLoading ? 'Saving...' : initialData?.id ? 'Update' : 'Add Transaction'}
        </Button>
      </div>
    </form>
  );
}