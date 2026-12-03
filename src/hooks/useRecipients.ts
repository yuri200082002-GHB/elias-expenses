import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { Recipient, RecipientSummary } from '@/types';

export function useRecipients(search?: string) {
  return useQuery({
    queryKey: ['recipients', search],
    queryFn: async () => {
      let query = supabase.from('recipients').select('*').order('name');
      if (search) {
        query = query.ilike('name', `%${search}%`);
      }
      const { data, error } = await query;
      if (error) throw error;
      return data as Recipient[];
    },
  });
}

export function useRecipientSummary(recipientId: string, dateFrom?: string, dateTo?: string) {
  return useQuery({
    queryKey: ['recipientSummary', recipientId, dateFrom, dateTo],
    queryFn: async () => {
      let query = supabase
        .from('transactions')
        .select('amount_cents, date, notes, recipient_id')
        .eq('type', 'outgoing')
        .eq('recipient_id', recipientId)
        .order('date', { ascending: false });

      if (dateFrom) query = query.gte('date', dateFrom);
      if (dateTo) query = query.lte('date', dateTo);

      const { data, error } = await query;
      if (error) throw error;

      const totalOutgoing = data.reduce((sum, t) => sum + t.amount_cents, 0);
      return {
        transactions: data,
        totalOutgoing,
        transactionCount: data.length,
      };
    },
    enabled: !!recipientId,
  });
}

export function useCreateRecipient() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (name: string) => {
      const { data, error } = await supabase
        .from('recipients')
        .insert({ name })
        .select()
        .single();
      if (error) throw error;
      return data as Recipient;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recipients'] });
    },
  });
}

export function useUpdateRecipient() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) => {
      const { data, error } = await supabase
        .from('recipients')
        .update({ name })
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data as Recipient;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recipients'] });
    },
  });
}

export function useDeleteRecipient() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('recipients').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recipients'] });
    },
  });
}