import { useAuth } from '@/context/AuthContext';
import { useLedgerSummary, useTransactions } from '@/hooks/useTransactions';
import { useSettings } from '@/hooks/useSettings';
import { formatCurrency } from '@/lib/currency';
import { formatDate } from '@/lib/date';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { TrendingUp, TrendingDown, ArrowUpRight, ArrowDownRight, Loader2 } from 'lucide-react';

export default function Index() {
  const { profile, loading: authLoading } = useAuth();
  const { data: summary, isLoading: summaryLoading, error: summaryError } = useLedgerSummary();
  const { data: transactions, isLoading: transactionsLoading, error: transactionsError } = useTransactions();
  const { data: settings } = useSettings();

  const recentTransactions = transactions?.slice(0, 5) || [];

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-navy-950">
        <Loader2 className="h-8 w-8 animate-spin text-blue-500" aria-label="Loading" />
      </div>
    );
  }

  if (!profile || profile.approval_status === 'pending') {
    return null;
  }

  const isAdmin = profile?.role === 'admin';

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-navy-50">Dashboard</h1>
          <p className="text-navy-400 mt-1">Welcome back, {profile?.full_name || profile?.email}</p>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="bg-navy-900 border-navy-700">
          <CardHeader className="pb-2">
            <CardTitle className="text-navy-300 text-sm font-medium">Current Balance</CardTitle>
          </CardHeader>
          <CardContent>
            {summaryLoading ? (
              <Skeleton className="h-10 w-32" />
            ) : summaryError ? (
              <Alert variant="destructive" className="bg-red-500/10 border-red-500/20 text-red-400">
                <AlertDescription>Failed to load balance</AlertDescription>
              </Alert>
            ) : (
              <div className="flex items-baseline gap-2">
                <span className={`text-3xl font-bold ${summary.currentBalance >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                  {formatCurrency(summary.currentBalance, settings)}
                </span>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="bg-navy-900 border-navy-700">
          <CardHeader className="pb-2">
            <CardTitle className="text-navy-300 text-sm font-medium flex items-center gap-1.5">
              <TrendingUp className="h-4 w-4 text-green-400" aria-hidden="true" />
              Total Incoming
            </CardTitle>
          </CardHeader>
          <CardContent>
            {summaryLoading ? (
              <Skeleton className="h-10 w-32" />
            ) : summaryError ? (
              <Alert variant="destructive" className="bg-red-500/10 border-red-500/20 text-red-400">
                <AlertDescription>Failed to load incoming</AlertDescription>
              </Alert>
            ) : (
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-bold text-green-400">
                  {formatCurrency(summary.totalIncoming, settings)}
                </span>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="bg-navy-900 border-navy-700">
          <CardHeader className="pb-2">
            <CardTitle className="text-navy-300 text-sm font-medium flex items-center gap-1.5">
              <TrendingDown className="h-4 w-4 text-red-400" aria-hidden="true" />
              Total Outgoing
            </CardTitle>
          </CardHeader>
          <CardContent>
            {summaryLoading ? (
              <Skeleton className="h-10 w-32" />
            ) : summaryError ? (
              <Alert variant="destructive" className="bg-red-500/10 border-red-500/20 text-red-400">
                <AlertDescription>Failed to load outgoing</AlertDescription>
              </Alert>
            ) : (
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-bold text-red-400">
                  {formatCurrency(summary.totalOutgoing, settings)}
                </span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Transactions */}
      <Card className="bg-navy-900 border-navy-700">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-navy-50">Recent Transactions</CardTitle>
            {isAdmin && (
              <a
                href="/transactions"
                className="text-sm text-blue-400 hover:underline"
              >
                View all
              </a>
            )}
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          {transactionsLoading ? (
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : transactionsError ? (
            <Alert variant="destructive" className="bg-red-500/10 border-red-500/20 text-red-400">
              <AlertDescription>Failed to load transactions</AlertDescription>
            </Alert>
          ) : recentTransactions.length === 0 ? (
            <div className="text-center py-8 text-navy-400">
              <p className="text-lg font-medium">No transactions yet</p>
              {isAdmin && (
                <p className="mt-2 text-sm">Add your first transaction from the Transactions page</p>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {recentTransactions.map((transaction) => (
                <TransactionRow
                  key={transaction.id}
                  transaction={transaction}
                  settings={settings}
                />
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function TransactionRow({
  transaction,
  settings,
}: {
  transaction: {
    id: string;
    type: 'incoming' | 'outgoing';
    amount_cents: number;
    date: string;
    sender_name: string | null;
    recipient_id: string | null;
    notes: string | null;
    recipient?: { name: string } | null;
  };
  settings?: { currency_code: string; currency_symbol: string };
}) {
  const isIncoming = transaction.type === 'incoming';

  return (
    <div className="flex items-center justify-between p-3 rounded-lg bg-navy-800/50 border border-navy-700 hover:border-navy-600 transition-colors">
      <div className="flex items-center gap-3 min-w-0">
        <div
          className={`flex-shrink-0 p-2 rounded-lg ${
            isIncoming ? 'bg-green-500/20' : 'bg-red-500/20'
          }`}
        >
          {isIncoming ? (
            <ArrowUpRight className="h-5 w-5 text-green-400" aria-hidden="true" />
          ) : (
            <ArrowDownRight className="h-5 w-5 text-red-400" aria-hidden="true" />
          )}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium text-navy-50 truncate">
            {isIncoming
              ? transaction.sender_name || 'Unknown sender'
              : transaction.recipient?.name || 'Unknown recipient'}
          </p>
          <p className="text-xs text-navy-400 truncate">
            {formatDate(transaction.date)}
            {transaction.notes && ` · ${transaction.notes}`}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-4 min-w-[140px] text-right">
        <span
          className={`text-sm font-semibold ${
            isIncoming ? 'text-green-400' : 'text-red-400'
          }`}
        >
          {isIncoming ? '+' : '-'}{formatCurrency(transaction.amount_cents, settings || { id: 1, currency_code: 'USD', currency_symbol: '$', updated_at: '' })}
        </span>
      </div>
    </div>
  );
}