import { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { loadDraft, clearDraft, hasDraftContent } from '@/lib/transactionDraft';
import {
  useTransactions,
  useFilteredTotals,
  useDeleteTransaction,
  useLedgerSummary,
} from '@/hooks/useTransactions';
import { useRecipients } from '@/hooks/useRecipients';
import { useSettings } from '@/hooks/useSettings';
import { formatCurrency } from '@/lib/currency';
import { formatDate } from '@/lib/date';
import { TransactionForm } from '@/components/TransactionForm';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { format } from 'date-fns';
import { Plus, Filter, X, Trash2, Edit2, ChevronDown, Calendar as CalendarIcon, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { showSuccess, showError } from '@/utils/toast';
import { Transaction, TransactionFilters } from '@/types';

export function Transactions() {
  const { user, profile } = useAuth();
  const { data: settings } = useSettings();
  const { data: recipients } = useRecipients();
  const isAdmin = profile?.role === 'admin' && profile?.approval_status === 'approved';

  // Filters
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  const [type, setType] = useState<string>('all');
  const [recipientId, setRecipientId] = useState<string>('all');

  const filters: TransactionFilters = {
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
    type: type !== 'all' ? (type as 'incoming' | 'outgoing') : undefined,
    recipientId: recipientId !== 'all' ? recipientId : undefined,
  };

  const hasFilters = Boolean(dateFrom || dateTo || type !== 'all' || recipientId !== 'all');

  const { data: transactions, isLoading, error, refetch } = useTransactions(filters);
  const { data: filteredTotalsRaw, isLoading: totalsLoading } = useFilteredTotals(filters);
  const filteredTotals = filteredTotalsRaw as { incoming: number; outgoing: number; net: number } | undefined;

  const deleteMutation = useDeleteTransaction();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [deletingTransaction, setDeletingTransaction] = useState<Transaction | null>(null);

  // Restore an unfinished draft on mount (e.g., after a page refresh)
  useEffect(() => {
    if (!user) return;
    const draft = loadDraft(user.id);
    if (draft && hasDraftContent(draft)) {
      setEditingTransaction(null);
      setDialogOpen(true);
    }
  }, [user]);

  const handleOpenCreate = () => {
    setEditingTransaction(null);
    setDialogOpen(true);
  };

  const handleDialogOpenChange = (open: boolean) => {
    if (!open && !editingTransaction && user) {
      // Explicit close (X button, Escape, overlay click) — clear the draft
      clearDraft(user.id);
    }
    setDialogOpen(open);
    if (!open) {
      setEditingTransaction(null);
    }
  };

  const handleEdit = (transaction: Transaction) => {
    setEditingTransaction(transaction);
    setDialogOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deletingTransaction) return;
    try {
      await deleteMutation.mutateAsync(deletingTransaction.id);
      showSuccess('Transaction deleted successfully');
      setDeletingTransaction(null);
      refetch();
    } catch (err: any) {
      showError(err?.message || 'Failed to delete transaction');
    }
  };

  const handleFormSuccess = () => {
    setDialogOpen(false);
    setEditingTransaction(null);
    refetch();
  };

  const clearFilters = () => {
    setDateFrom('');
    setDateTo('');
    setType('all');
    setRecipientId('all');
  };

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-50">Transactions</h1>
          <p className="text-navy-400 mt-1">View, filter, and manage all ledger transactions</p>
        </div>
        {isAdmin && (
          <Dialog open={dialogOpen} onOpenChange={handleDialogOpenChange}>
            <DialogTrigger asChild>
              <Button onClick={handleOpenCreate} className="gap-2 bg-blue-500 hover:bg-blue-600 text-white shadow-sm">
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add Transaction
              </Button>
            </DialogTrigger>
            <DialogContent className="bg-navy-900 border-navy-700 max-w-lg text-navy-50">
              <DialogHeader>
                <DialogTitle className="text-navy-50">
                  {editingTransaction ? 'Edit Transaction' : 'Add New Transaction'}
                </DialogTitle>
                <DialogDescription className="text-navy-400">
                  {editingTransaction
                    ? 'Update the transaction amount, date, notes or parties below.'
                    : 'Record a new incoming or outgoing transaction in the shared ledger.'}
                </DialogDescription>
              </DialogHeader>
              <TransactionForm
                onSuccess={handleFormSuccess}
                onCancel={() => {
                  setDialogOpen(false);
                  setEditingTransaction(null);
                }}
                initialData={editingTransaction}
                recipients={recipients || []}
              />
            </DialogContent>
          </Dialog>
        )}
      </div>

      {/* Filters Card */}
      <Card className="bg-navy-900 border-navy-700">
        <CardContent className="pt-6">
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm text-navy-300 font-medium">
                <Filter className="h-4 w-4 text-blue-400" aria-hidden="true" />
                <span>Filters</span>
              </div>
              {hasFilters && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearFilters}
                  className="text-xs text-navy-400 hover:text-navy-200 hover:bg-navy-800 h-8 px-2"
                >
                  <X className="h-3.5 w-3.5 mr-1" aria-hidden="true" />
                  Reset filters
                </Button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              {/* Date From */}
              <div>
                <Label className="text-xs text-navy-400 mb-1 block">From Date</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className="w-full justify-between h-9 px-3 text-sm bg-navy-800 border-navy-700 text-navy-200 hover:bg-navy-700 hover:text-white"
                    >
                      <span className="truncate">
                        {dateFrom ? format(new Date(dateFrom), 'MMM d, yyyy') : 'Start date'}
                      </span>
                      <CalendarIcon className="h-3.5 w-3.5 text-navy-400 shrink-0" aria-hidden="true" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto max-w-[calc(100vw-2rem)] bg-navy-900 border-navy-700 p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={dateFrom ? new Date(dateFrom) : undefined}
                      onSelect={(date) => setDateFrom(date ? format(date, 'yyyy-MM-dd') : '')}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>

              {/* Date To */}
              <div>
                <Label className="text-xs text-navy-400 mb-1 block">To Date</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className="w-full justify-between h-9 px-3 text-sm bg-navy-800 border-navy-700 text-navy-200 hover:bg-navy-700 hover:text-white"
                    >
                      <span className="truncate">
                        {dateTo ? format(new Date(dateTo), 'MMM d, yyyy') : 'End date'}
                      </span>
                      <CalendarIcon className="h-3.5 w-3.5 text-navy-400 shrink-0" aria-hidden="true" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto max-w-[calc(100vw-2rem)] bg-navy-900 border-navy-700 p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={dateTo ? new Date(dateTo) : undefined}
                      onSelect={(date) => setDateTo(date ? format(date, 'yyyy-MM-dd') : '')}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>

              {/* Transaction Type */}
              <div>
                <Label className="text-xs text-navy-400 mb-1 block">Type</Label>
                <Select value={type} onValueChange={setType}>
                  <SelectTrigger className="w-full h-9 bg-navy-800 border-navy-700 text-navy-200">
                    <SelectValue placeholder="All types" />
                  </SelectTrigger>
                  <SelectContent className="bg-navy-900 border-navy-700 text-navy-200">
                    <SelectItem value="all">All Types</SelectItem>
                    <SelectItem value="incoming">Incoming (+)</SelectItem>
                    <SelectItem value="outgoing">Outgoing (-)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Recipient Filter */}
              <div>
                <Label className="text-xs text-navy-400 mb-1 block">Recipient</Label>
                <Select value={recipientId} onValueChange={setRecipientId}>
                  <SelectTrigger className="w-full h-9 bg-navy-800 border-navy-700 text-navy-200">
                    <SelectValue placeholder="All recipients" />
                  </SelectTrigger>
                  <SelectContent className="bg-navy-900 border-navy-700 text-navy-200">
                    <SelectItem value="all">All Recipients</SelectItem>
                    {recipients?.map((r) => (
                      <SelectItem key={r.id} value={r.id}>
                        {r.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Filtered Totals Card */}
      {hasFilters && (
        <Card className="bg-navy-900 border-navy-700">
          <CardHeader className="pb-2">
            <CardTitle className="text-navy-300 text-sm font-medium">Filtered Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3 bg-green-500/10 rounded-lg border border-green-500/20">
                <p className="text-xs font-medium text-green-400 uppercase tracking-wider">Incoming</p>
                <p className="text-xl font-bold text-green-400 mt-1">
                  {totalsLoading ? <Skeleton className="h-6 w-24" /> : formatCurrency(filteredTotals?.incoming || 0, settings || { id: 1, currency_code: 'USD', currency_symbol: '$', updated_at: '' })}
                </p>
              </div>
              <div className="p-3 bg-red-500/10 rounded-lg border border-red-500/20">
                <p className="text-xs font-medium text-red-400 uppercase tracking-wider">Outgoing</p>
                <p className="text-xl font-bold text-red-400 mt-1">
                  {totalsLoading ? <Skeleton className="h-6 w-24" /> : formatCurrency(filteredTotals?.outgoing || 0, settings || { id: 1, currency_code: 'USD', currency_symbol: '$', updated_at: '' })}
                </p>
              </div>
              <div className="p-3 bg-blue-500/10 rounded-lg border border-blue-500/20">
                <p className="text-xs font-medium text-blue-400 uppercase tracking-wider">Net Change</p>
                <p className="text-xl font-bold text-blue-400 mt-1">
                  {totalsLoading ? <Skeleton className="h-6 w-24" /> : formatCurrency(filteredTotals?.net || 0, settings || { id: 1, currency_code: 'USD', currency_symbol: '$', updated_at: '' })}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Transactions Table Card */}
      <Card className="bg-navy-900 border-navy-700">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-4">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-12 w-full bg-navy-800" />
              ))}
            </div>
          ) : error ? (
            <div className="p-6">
              <Alert variant="destructive" className="bg-red-500/10 border-red-500/20 text-red-400">
                <AlertDescription>Failed to load transactions. Please try refreshing.</AlertDescription>
              </Alert>
            </div>
          ) : !transactions || transactions.length === 0 ? (
            <div className="text-center py-12 px-4 text-navy-400">
              <p className="text-lg font-medium text-navy-300">No transactions found</p>
              <p className="text-sm mt-1 text-navy-400">
                {hasFilters ? 'Try adjusting or clearing your filters.' : 'Get started by creating your first transaction.'}
              </p>
              {isAdmin && !hasFilters && (
                <Button onClick={handleOpenCreate} className="mt-4 bg-blue-500 hover:bg-blue-600 text-white">
                  <Plus className="h-4 w-4 mr-1.5" />
                  Add Transaction
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-navy-800/60">
                  <TableRow className="border-navy-700 hover:bg-transparent">
                    <TableHead className="text-navy-300 font-semibold">Date</TableHead>
                    <TableHead className="text-navy-300 font-semibold">Type</TableHead>
                    <TableHead className="text-navy-300 font-semibold">Sender / Recipient</TableHead>
                    <TableHead className="text-navy-300 font-semibold">Notes</TableHead>
                    <TableHead className="text-right text-navy-300 font-semibold">Amount</TableHead>
                    {isAdmin && <TableHead className="text-right text-navy-300 font-semibold w-[100px]">Actions</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {transactions.map((transaction) => {
                    const isIncoming = transaction.type === 'incoming';
                    return (
                      <TableRow key={transaction.id} className="border-t border-navy-800 hover:bg-navy-800/40 transition-colors">
                        <TableCell className="text-sm text-navy-200 whitespace-nowrap">
                          {formatDate(transaction.date)}
                        </TableCell>
                        <TableCell>
                          <span
                            className={cn(
                              'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium',
                              isIncoming
                                ? 'bg-green-500/15 text-green-400 border border-green-500/30'
                                : 'bg-red-500/15 text-red-400 border border-red-500/30'
                            )}
                          >
                            {isIncoming ? (
                              <ArrowUpRight className="h-3 w-3" />
                            ) : (
                              <ArrowDownRight className="h-3 w-3" />
                            )}
                            {isIncoming ? 'Incoming' : 'Outgoing'}
                          </span>
                        </TableCell>
                        <TableCell className="text-sm text-navy-100 font-medium">
                          {isIncoming
                            ? transaction.sender_name || '—'
                            : transaction.recipient?.name || '—'}
                        </TableCell>
                        <TableCell className="text-sm text-navy-400 max-w-xs truncate">
                          {transaction.notes || '—'}
                        </TableCell>
                        <TableCell className="text-right whitespace-nowrap font-semibold">
                          <span className={cn(isIncoming ? 'text-green-400' : 'text-red-400')}>
                            {isIncoming ? '+' : '-'}{formatCurrency(transaction.amount_cents, settings || { id: 1, currency_code: 'USD', currency_symbol: '$', updated_at: '' })}
                          </span>
                        </TableCell>
                        {isAdmin && (
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleEdit(transaction)}
                                className="h-8 w-8 text-navy-400 hover:text-blue-400 hover:bg-navy-800"
                                title="Edit transaction"
                                aria-label="Edit transaction"
                              >
                                <Edit2 className="h-4 w-4" aria-hidden="true" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => setDeletingTransaction(transaction)}
                                className="h-8 w-8 text-navy-400 hover:text-red-400 hover:bg-navy-800"
                                title="Delete transaction"
                                aria-label="Delete transaction"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </Button>
                            </div>
                          </TableCell>
                        )}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Delete Confirmation Alert Dialog */}
      <AlertDialog
        open={Boolean(deletingTransaction)}
        onOpenChange={(open) => !open && setDeletingTransaction(null)}
      >
        <AlertDialogContent className="bg-navy-900 border-navy-700 text-navy-50">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-navy-50">Confirm Deletion</AlertDialogTitle>
            <AlertDialogDescription className="text-navy-400">
              Are you sure you want to delete this transaction of{' '}
              <strong className="text-navy-200">
                {deletingTransaction
                  ? formatCurrency(deletingTransaction.amount_cents, settings || { id: 1, currency_code: 'USD', currency_symbol: '$', updated_at: '' })
                  : ''}
              </strong>
              ? This action cannot be undone and will update the shared ledger balance.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              onClick={() => setDeletingTransaction(null)}
              className="bg-navy-800 border-navy-700 text-navy-300 hover:bg-navy-700 hover:text-white"
            >
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              Delete Transaction
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}