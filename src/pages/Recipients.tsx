import { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRecipients, useRecipientSummary, useCreateRecipient, useUpdateRecipient, useDeleteRecipient, useRecipientOutgoingTotals } from '@/hooks/useRecipients';
import { useSettings } from '@/hooks/useSettings';
import { formatCurrency } from '@/lib/currency';
import { formatDate } from '@/lib/date';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { format } from 'date-fns';
import { Plus, Search, X, Trash2, Edit2, Loader2, Eye, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { showSuccess, showError } from '@/utils/toast';
import { Recipient } from '@/types';

export function Recipients() {
  const { user, profile } = useAuth();
  const { data: settings } = useSettings();
  const isAdmin = profile?.role === 'admin' && profile?.approval_status === 'approved';

  const [search, setSearch] = useState('');
  const [selectedRecipient, setSelectedRecipient] = useState<Recipient | null>(null);
  const [detailDateFrom, setDetailDateFrom] = useState<string>('');
  const [detailDateTo, setDetailDateTo] = useState<string>('');

  const { data: recipients, isLoading, error, refetch } = useRecipients(search || undefined);
  const { data: recipientSummary, isLoading: summaryLoading } = useRecipientSummary(
    selectedRecipient?.id || '',
    detailDateFrom || undefined,
    detailDateTo || undefined
  );
  const { data: outgoingTotals } = useRecipientOutgoingTotals();

  const createMutation = useCreateRecipient();
  const updateMutation = useUpdateRecipient();
  const deleteMutation = useDeleteRecipient();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRecipient, setEditingRecipient] = useState<Recipient | null>(null);
  const [deletingRecipientId, setDeletingRecipientId] = useState<string | null>(null);
  const [newRecipientName, setNewRecipientName] = useState('');

  const handleOpenCreate = () => {
    setEditingRecipient(null);
    setNewRecipientName('');
    setDialogOpen(true);
  };

  const handleEdit = (recipient: Recipient) => {
    setEditingRecipient(recipient);
    setNewRecipientName(recipient.name);
    setDialogOpen(true);
  };

  const handleDeleteClick = (id: string) => {
    setDeletingRecipientId(id);
  };

  const handleConfirmDelete = async () => {
    if (!deletingRecipientId) return;
    try {
      await deleteMutation.mutateAsync(deletingRecipientId);
      showSuccess('Recipient deleted');
      if (selectedRecipient?.id === deletingRecipientId) {
        setSelectedRecipient(null);
      }
      setDeletingRecipientId(null);
    } catch (err) {
      showError('Failed to delete recipient');
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRecipientName.trim()) return;

    if (!editingRecipient && !user) {
      showError('You must be signed in to create a recipient');
      return;
    }

    try {
      if (editingRecipient) {
        await updateMutation.mutateAsync({ id: editingRecipient.id, name: newRecipientName.trim() });
        showSuccess('Recipient updated');
      } else {
        await createMutation.mutateAsync({ name: newRecipientName.trim(), createdBy: user!.id });
        showSuccess('Recipient created');
      }
      setDialogOpen(false);
      setEditingRecipient(null);
      setNewRecipientName('');
      refetch();
    } catch (err: any) {
      showError(err?.message || (editingRecipient ? 'Failed to update recipient' : 'Failed to create recipient'));
    }
  };

  const clearDetailFilters = () => {
    setDetailDateFrom('');
    setDetailDateTo('');
  };

  const hasDetailFilters = detailDateFrom || detailDateTo;

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-50">Recipients</h1>
          <p className="text-navy-400 mt-1">Manage recipients and view transfer history</p>
        </div>
        {isAdmin && (
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2 bg-blue-500 hover:bg-blue-600">
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add Recipient
              </Button>
            </DialogTrigger>
            <DialogContent className="bg-navy-900 border-navy-700 max-w-md">
              <DialogHeader>
                <DialogTitle>{editingRecipient ? 'Edit Recipient' : 'Add Recipient'}</DialogTitle>
                <DialogDescription>
                  {editingRecipient
                    ? 'Modify the recipient name below.'
                    : 'Create a new recipient for outgoing transactions.'}
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleFormSubmit} className="space-y-4">
                <div>
                  <Label htmlFor="recipientName" className="block text-sm font-medium mb-1">
                    Name
                  </Label>
                  <Input
                    id="recipientName"
                    placeholder="Recipient name"
                    value={newRecipientName}
                    onChange={(e) => setNewRecipientName(e.target.value)}
                    className="bg-navy-800 border-navy-700"
                    autoFocus
                    disabled={createMutation.isPending || updateMutation.isPending}
                  />
                </div>
                <div className="flex gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => { setDialogOpen(false); setEditingRecipient(null); setNewRecipientName(''); }} className="flex-1 bg-navy-800 border-navy-700">
                    Cancel
                  </Button>
                  <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending} className="flex-1 bg-blue-500 hover:bg-blue-600">
                    {createMutation.isPending || updateMutation.isPending ? 'Saving...' : editingRecipient ? 'Update' : 'Add Recipient'}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {/* Recipients List */}
      <Card className="bg-navy-900 border-navy-700">
        <CardContent className="pt-6">
          <div className="flex gap-4 mb-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-navy-400" aria-hidden="true" />
              <Input
                placeholder="Search recipients..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 bg-navy-800 border-navy-700"
              />
            </div>
          </div>

          {isLoading ? (
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : error ? (
            <Alert variant="destructive" className="bg-red-500/10 border-red-500/20 text-red-400">
              <AlertDescription>Failed to load recipients</AlertDescription>
            </Alert>
          ) : recipients && recipients.length === 0 ? (
            <div className="text-center py-8 text-navy-400">
              <p className="text-lg font-medium">No recipients found</p>
              {isAdmin && (
                <p className="mt-2 text-sm">Create your first recipient to get started</p>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-navy-800/50">
                  <TableRow>
                    <TableHead className="text-left">Name</TableHead>
                    <TableHead className="text-right">Total Outgoing</TableHead>
                    <TableHead className="text-right">Transactions</TableHead>
                    {isAdmin && <TableHead className="text-right w-[100px]">Actions</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recipients?.map((recipient) => (
                    <TableRow
                      key={recipient.id}
                      className={cn(
                        'hover:bg-navy-800/50 border-t border-navy-700 cursor-pointer',
                        selectedRecipient?.id === recipient.id && 'bg-blue-500/10'
                      )}
                      onClick={() => setSelectedRecipient(
                        selectedRecipient?.id === recipient.id ? null : recipient
                      )}
                    >
                      <TableCell className="text-navy-50 font-medium">{recipient.name}</TableCell>
                      <TableCell className="text-right text-navy-300">
                        {formatCurrency(outgoingTotals?.[recipient.id]?.totalOutgoing || 0, settings || { id: 1, currency_code: 'USD', currency_symbol: '$', updated_at: '' })}
                      </TableCell>
                      <TableCell className="text-right text-navy-400">
                        {outgoingTotals?.[recipient.id]?.transactionCount || 0}
                      </TableCell>
                      {isAdmin && (
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={(e) => { e.stopPropagation(); handleEdit(recipient); }}
                              className="text-navy-400 hover:text-blue-400 hover:bg-navy-800"
                              aria-label="Edit recipient"
                            >
                              <Edit2 className="h-4 w-4" aria-hidden="true" />
                            </Button>
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={(e) => { e.stopPropagation(); handleDeleteClick(recipient.id); }}
                                  className="text-navy-400 hover:text-red-400 hover:bg-navy-800"
                                  aria-label="Delete recipient"
                                >
                                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent className="bg-navy-900 border-navy-700">
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Delete Recipient</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    Are you sure you want to delete this recipient? This action cannot be undone.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={handleConfirmDelete}
                                    className="bg-red-500 hover:bg-red-600"
                                  >
                                    Delete
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recipient Detail View */}
      {selectedRecipient && (
        <Card className="bg-navy-900 border-navy-700">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-navy-50">{selectedRecipient.name}</CardTitle>
                <p className="text-navy-400 text-sm">Transfer history</p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setSelectedRecipient(null)} className="text-navy-400">
                <X className="h-5 w-5" aria-hidden="true" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="pt-0 space-y-4">
            {/* Detail Filters */}
            <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
              <div className="flex items-center gap-2 text-sm text-navy-400">
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
                <span className="font-medium">Date Filter</span>
              </div>

              <div className="flex flex-wrap gap-3 flex-1">
                <div className="flex items-center gap-2">
                  <Label htmlFor="detailDateFrom" className="text-xs text-navy-400 whitespace-nowrap">
                    From
                  </Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className="h-9 px-3 text-sm bg-navy-800 border-navy-700"
                      >
                        {detailDateFrom ? format(new Date(detailDateFrom), 'MMM d, yyyy') : 'Start date'}
                        <ChevronDown className="ml-1 h-3 w-3" aria-hidden="true" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto max-w-[calc(100vw-2rem)] bg-navy-900 border-navy-700 p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={detailDateFrom ? new Date(detailDateFrom) : undefined}
                        onSelect={(date) => date && setDetailDateFrom(format(date, 'yyyy-MM-dd'))}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>

                <div className="flex items-center gap-2">
                  <Label htmlFor="detailDateTo" className="text-xs text-navy-400 whitespace-nowrap">
                    To
                  </Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className="h-9 px-3 text-sm bg-navy-800 border-navy-700"
                      >
                        {detailDateTo ? format(new Date(detailDateTo), 'MMM d, yyyy') : 'End date'}
                        <ChevronDown className="ml-1 h-3 w-3" aria-hidden="true" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto max-w-[calc(100vw-2rem)] bg-navy-900 border-navy-700 p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={detailDateTo ? new Date(detailDateTo) : undefined}
                        onSelect={(date) => date && setDetailDateTo(format(date, 'yyyy-MM-dd'))}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>

                {hasDetailFilters && (
                  <Button variant="ghost" size="sm" onClick={clearDetailFilters} className="text-navy-400 hover:text-navy-200">
                    <X className="h-4 w-4 mr-1" aria-hidden="true" />
                    Clear
                  </Button>
                )}
              </div>
            </div>

            {/* Summary */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="text-center p-4 bg-red-500/10 rounded-lg border border-red-500/20">
                <p className="text-xs text-red-400 uppercase tracking-wider">Total Outgoing</p>
                <p className="text-2xl font-bold text-red-400 mt-1">
                  {summaryLoading ? <Skeleton className="h-8 w-28 mx-auto" /> : formatCurrency(recipientSummary?.totalOutgoing || 0, settings || { id: 1, currency_code: 'USD', currency_symbol: '$', updated_at: '' })}
                </p>
              </div>
              <div className="text-center p-4 bg-blue-500/10 rounded-lg border border-blue-500/20">
                <p className="text-xs text-blue-400 uppercase tracking-wider">Transactions</p>
                <p className="text-2xl font-bold text-blue-400 mt-1">
                  {summaryLoading ? <Skeleton className="h-8 w-16 mx-auto" /> : recipientSummary?.transactionCount || 0}
                </p>
              </div>
            </div>

            {/* Transactions List */}
            <div>
              <h3 className="text-sm font-medium text-navy-300 mb-3">Transfers</h3>
              {summaryLoading ? (
                <div className="space-y-3">
                  {[...Array(3)].map((_, i) => (
                    <Skeleton key={i} className="h-14 w-full" />
                  ))}
                </div>
              ) : recipientSummary?.transactions && recipientSummary.transactions.length > 0 ? (
                <div className="space-y-2">
                  {recipientSummary.transactions.map((t) => {
                    const tx = t as { date: string; amount_cents: number; notes: string | null };
                    return (
                      <div key={`${selectedRecipient.id}-${tx.date}-${tx.amount_cents}`} className="flex items-center justify-between p-3 rounded-lg bg-navy-800/50 border border-navy-700">
                        <div className="flex items-center gap-3">
                          <div className="p-2 rounded-lg bg-red-500/20">
                            <Eye className="h-5 w-5 text-red-400" aria-hidden="true" />
                          </div>
                          <div>
                            <p className="text-sm font-medium text-navy-50">{formatDate(tx.date)}</p>
                            <p className="text-xs text-navy-400 truncate max-w-xs">{tx.notes || 'No notes'}</p>
                          </div>
                        </div>
                        <span className="text-sm font-semibold text-red-400">
                          -{formatCurrency(tx.amount_cents, settings || { id: 1, currency_code: 'USD', currency_symbol: '$', updated_at: '' })}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-8 text-navy-400">
                  <p className="text-lg font-medium">No transfers found</p>
                  <p className="text-sm mt-1">Try adjusting the date filter</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}