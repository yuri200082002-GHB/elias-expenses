import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { Transaction, TransactionFilters, LedgerSummary } from '@/types';

export function useTransactions(filters?: TransactionFilters) {
  return useQuery({
    queryKey: ['transactions', filters],
    queryFn: async () => {
      let query = supabase
        .from('transactions')
        .select(`
          *,
          recipient:recipients(*)
        `)
        .order('date', { ascending: false })
        .order('created_at', { ascending: false });

      if (filters?.dateFrom) {
        query = query.gte('date', filters.dateFrom);
      }
      if (filters?.dateTo) {
        query = query.lte('date', filters.dateTo);
      }
      if (filters?.type) {
        query = query.eq('type', filters.type);
      }
      if (filters?.recipientId) {
        query = query.eq('recipient_id', filters.recipientId);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as Transaction[];
    },
  });
}

export function useLedgerSummary() {
  return useQuery({
    queryKey: ['ledgerSummary'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('transactions')
        .select('type, amount_cents');

      if (error) throw error;

      const rows = data as { type: 'incoming' | 'outgoing'; amount_cents: number }[];
      const summary: LedgerSummary = {
        currentBalance: 0,
        totalIncoming: 0,
        totalOutgoing: 0,
      };

      rows.forEach((t) => {
        if (t.type === 'incoming') {
          summary.totalIncoming += t.amount_cents;
          summary.currentBalance += t.amount_cents;
        } else {
          summary.totalOutgoing += t.amount_cents;
          summary.currentBalance -= t.amount_cents;
        }
      });

      return summary;
    },
  });
}

export function useFilteredTotals(filters?: TransactionFilters) {
  return useQuery({
    queryKey: ['filteredTotals', filters],
    queryFn: async () => {
      let query = supabase
        .from('transactions')
        .select('type, amount_cents');

      if (filters?.dateFrom) {
        query = query.gte('date', filters.dateFrom);
      }
      if (filters?.dateTo) {
        query = query.lte('date', filters.dateTo);
      }
      if (filters?.type) {
        query = query.eq('type', filters.type);
      }
      if (filters?.recipientId) {
        query = query.eq('recipient_id', filters.recipientId);
      }

      const { data, error } = await query;
      if (error) throw error;

      const rows = data as { type: 'incoming' | 'outgoing'; amount_cents: number }[];
      const totals = { incoming: 0, outgoing: 0, net: 0 };
      rows.forEach((t) => {
        if (t.type === 'incoming') {
          totals.incoming += t.amount_cents;
          totals.net += t.amount_cents;
        } else {
          totals.outgoing += t.amount_cents;
          totals.net -= t.amount_cents;
        }
      });
      return totals;
    },
    enabled: Boolean(
      filters &&
        (filters.dateFrom || filters.dateTo || filters.type || filters.recipientId)
    ),
  });
}

export function useCreateTransaction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (transaction: Omit<Transaction, 'id' | 'created_at' | 'updated_at' | 'recipient'>) => {
      const { data, error } = await supabase
        .from('transactions')
        .insert(transaction as any)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['ledgerSummary'] });
      queryClient.invalidateQueries({ queryKey: ['filteredTotals'] });
      queryClient.invalidateQueries({ queryKey: ['recipients'] });
    },
  });
}

export function useUpdateTransaction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...updates }: Partial<Transaction> & { id: string }) => {
      const { data, error } = await supabase
        .from('transactions')
        .update(updates as any)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['ledgerSummary'] });
      queryClient.invalidateQueries({ queryKey: ['filteredTotals'] });
      queryClient.invalidateQueries({ queryKey: ['recipients'] });
    },
  });
}

export function useDeleteTransaction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('transactions').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['ledgerSummary'] });
      queryClient.invalidateQueries({ queryKey: ['filteredTotals'] });
      queryClient.invalidateQueries({ queryKey: ['recipients'] });
    },
  });
}
