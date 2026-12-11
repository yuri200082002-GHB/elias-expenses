import { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useUsers, useApproveUser, useUpdateUserRole } from '@/hooks/useUsers';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, UserCheck, UserX, Shield, User, Mail, Plus, X, Loader2 as LoaderIcon } from 'lucide-react';
import { showSuccess, showError } from '@/utils/toast';
import { Profile, ApprovalStatus, UserRole } from '@/types';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

export function AdminUsers() {
  const { profile } = useAuth();
  const { data: users, isLoading, error, refetch } = useUsers();
  const approveMutation = useApproveUser();
  const updateRoleMutation = useUpdateUserRole();
  const queryClient = useQueryClient();

  const [changingRoleId, setChangingRoleId] = useState<string | null>(null);
  const [newRole, setNewRole] = useState<UserRole>('viewer');
  const [confirmingRoleChange, setConfirmingRoleChange] = useState<{ userId: string; role: UserRole; userName: string } | null>(null);

  // Invite User dialog state
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteResult, setInviteResult] = useState<string | null>(null);
  const [isInviting, setIsInviting] = useState(false);

  // Invite mutation - calls the Edge Function
  const inviteMutation = useMutation({
    mutationFn: async (email: string) => {
      // Call the Edge Function via fetch
      // The Edge Function is deployed at /functions/v1/invite-user
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      if (!supabaseUrl) {
        throw new Error('Supabase URL not configured');
      }
      
      // Get the current session token for authentication
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('You must be signed in to send invitations');
      }
      
      const response = await fetch(`${supabaseUrl}/functions/v1/invite-user`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ email }),
      });

      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || 'Failed to send invitation');
      }
      
      return data;
    },
    onSuccess: (data) => {
      setInviteResult(data.message || 'Invitation sent successfully');
      setInviteEmail('');
      setInviteDialogOpen(false);
      // Refresh users list to show any new pending accounts
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err: any) => {
      setInviteError(err?.message || 'Failed to send invitation');
    },
  });

  // Filter pending users
  const pendingUsers = users?.filter(u => u.approval_status === 'pending') || [];
  const approvedUsers = users?.filter(u => u.approval_status === 'approved') || [];

  const isCurrentUser = (id: string) => profile?.id === id;

  const handleApprove = async (userId: string) => {
    try {
      await approveMutation.mutateAsync(userId);
      showSuccess('User approved successfully');
      refetch();
    } catch (err) {
      showError('Failed to approve user');
    }
  };

  const handleRoleChange = async (userId: string, role: UserRole) => {
    try {
      // Check if this would demote the last admin
      if (role === 'viewer') {
        const adminCount = approvedUsers.filter(u => u.role === 'admin').length;
        if (adminCount <= 1 && users?.some(u => u.id === userId && u.role === 'admin')) {
          showError('Cannot demote the last approved Admin. At least one Admin must remain.');
          setChangingRoleId(null);
          return;
        }
      }

      await updateRoleMutation.mutateAsync({ id: userId, role });
      showSuccess(`Role updated to ${role}`);
      setChangingRoleId(null);
      refetch();
    } catch (err) {
      showError('Failed to update role');
    }
  };

  const handleRoleSelect = (userId: string, role: UserRole) => {
    const user = users?.find(u => u.id === userId);
    const userName = user?.full_name || user?.email || 'this user';
    
    // Show confirmation for Admin role changes
    if (role === 'admin') {
      setConfirmingRoleChange({ userId, role, userName });
    } else {
      // For demotion, check if it's the last admin
      const adminCount = approvedUsers.filter(u => u.role === 'admin').length;
      if (adminCount <= 1 && user?.role === 'admin') {
        showError('Cannot demote the last approved Admin. At least one Admin must remain.');
        return;
      }
      setChangingRoleId(userId);
      setNewRole(role);
    }
  };

  if (!profile || profile.role !== 'admin' || profile.approval_status !== 'approved') {
    return (
      <div className="p-4 md:p-6">
        <Card className="bg-navy-900 border-navy-700">
          <CardContent className="pt-6 pb-6 text-center">
            <Shield className="h-12 w-12 mx-auto text-navy-400 mb-4" aria-hidden="true" />
            <h2 className="text-xl font-bold text-navy-50 mb-2">Access Denied</h2>
            <p className="text-navy-400">You need admin privileges to access this page.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-50">User Management</h1>
          <p className="text-navy-400 mt-1">Approve pending accounts and manage user roles</p>
        </div>
        <Dialog open={inviteDialogOpen} onOpenChange={setInviteDialogOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2 bg-blue-500 hover:bg-blue-600">
              <Mail className="h-4 w-4" aria-hidden="true" />
              Invite User
            </Button>
          </DialogTrigger>
          <DialogContent className="bg-navy-900 border-navy-700 max-w-md">
            <DialogHeader>
              <DialogTitle>Invite User</DialogTitle>
              <DialogDescription>
                Send an invitation email to a new user. They'll receive an email with a link to accept the invitation and set up their account.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              {inviteError && (
                <Alert variant="destructive" className="bg-red-500/10 border-red-500/20 text-red-400">
                  <AlertDescription>{inviteError}</AlertDescription>
                </Alert>
              )}
              {inviteResult && (
                <Alert className="bg-green-500/10 border-green-500/20 text-green-400">
                  <AlertDescription>{inviteResult}</AlertDescription>
                </Alert>
              )}
              <div>
                <Label htmlFor="inviteEmail" className="block text-sm font-medium mb-1">
                  Email Address
                </Label>
                <Input
                  id="inviteEmail"
                  type="email"
                  placeholder="user@example.com"
                  value={inviteEmail}
                  onChange={(e) => {
                    setInviteEmail(e.target.value);
                    setInviteError(null);
                    setInviteResult(null);
                  }}
                  className="bg-navy-800 border-navy-700"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setInviteDialogOpen(false)}
                  className="flex-1 bg-navy-800 border-navy-700"
                >
                  Cancel
                </Button>
                <Button
                  onClick={() => inviteMutation.mutate(inviteEmail)}
                  disabled={inviteMutation.isPending || !inviteEmail.trim()}
                  className="flex-1 bg-blue-500 hover:bg-blue-600"
                >
                  {inviteMutation.isPending ? (
                    <>
                      <LoaderIcon className="h-4 w-4 mr-2 animate-spin" aria-hidden="true" />
                      Sending...
                    </>
                  ) : (
                    'Send Invitation'
                  )}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Pending Users */}
      <Card className="bg-navy-900 border-navy-700">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-navy-50 flex items-center gap-2">
              <User className="h-5 w-5 text-amber-400" aria-hidden="true" />
              Pending Approval ({pendingUsers.length})
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          {isLoading ? (
            <div className="space-y-3">
              {[...Array(3)].map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : error ? (
            <Alert variant="destructive" className="bg-red-500/10 border-red-500/20 text-red-400">
              <AlertDescription>Failed to load users</AlertDescription>
            </Alert>
          ) : pendingUsers.length === 0 ? (
            <div className="text-center py-8 text-navy-400">
              <p className="text-lg font-medium">No pending accounts</p>
              <p className="text-sm mt-1">All accounts have been approved</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-navy-800/50">
                  <TableRow>
                    <TableHead className="text-left">Name</TableHead>
                    <TableHead className="text-left">Email</TableHead>
                    <TableHead className="text-left">Role</TableHead>
                    <TableHead className="text-left">Created</TableHead>
                    <TableHead className="text-right w-[140px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pendingUsers.map((user) => (
                    <TableRow key={user.id} className="hover:bg-navy-800/50 border-t border-navy-700">
                      <TableCell className="text-navy-50 font-medium">{user.full_name || '—'}</TableCell>
                      <TableCell className="text-navy-300">{user.email}</TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="bg-navy-800 text-navy-300 border-navy-700">
                          {user.role}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-navy-400 text-sm">
                        {new Date(user.created_at).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            size="sm"
                            variant="default"
                            onClick={() => handleApprove(user.id)}
                            disabled={approveMutation.isPending}
                            className="bg-green-500 hover:bg-green-600 gap-1"
                          >
                            <UserCheck className="h-3 w-3" aria-hidden="true" />
                            Approve
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Approved Users */}
      <Card className="bg-navy-900 border-navy-700">
        <CardHeader>
          <CardTitle className="text-navy-50 flex items-center gap-2">
            <Shield className="h-5 w-5 text-green-400" aria-hidden="true" />
            Approved Users ({approvedUsers.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          {isLoading ? (
            <div className="space-y-3">
              {[...Array(3)].map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : approvedUsers.length === 0 ? (
            <div className="text-center py-8 text-navy-400">
              <p className="text-lg font-medium">No approved users yet</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-navy-800/50">
                  <TableRow>
                    <TableHead className="text-left">Name</TableHead>
                    <TableHead className="text-left">Email</TableHead>
                    <TableHead className="text-left">Role</TableHead>
                    <TableHead className="text-left">Status</TableHead>
                    <TableHead className="text-left">Created</TableHead>
                    <TableHead className="text-right w-[160px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {approvedUsers.map((user) => (
                    <TableRow key={user.id} className="hover:bg-navy-800/50 border-t border-navy-700">
                      <TableCell className="text-navy-50 font-medium">{user.full_name || '—'}</TableCell>
                      <TableCell className="text-navy-300">{user.email}</TableCell>
                      <TableCell>
                        {changingRoleId === user.id ? (
                          <select
                            value={newRole}
                            onChange={(e) => handleRoleChange(user.id, e.target.value as UserRole)}
                            className="bg-navy-800 border-navy-700 text-navy-50 text-sm px-2 py-1 rounded"
                          >
                            <option value="viewer">Viewer</option>
                            <option value="admin">Admin</option>
                          </select>
                        ) : (
                          <Badge variant={user.role === 'admin' ? 'default' : 'secondary'} className={user.role === 'admin' ? 'bg-blue-500/20 text-blue-400 border-blue-500/20' : 'bg-navy-800 text-navy-300 border-navy-700'}>
                            {user.role}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="default" className="bg-green-500/20 text-green-400 border-green-500/20">
                          {user.approval_status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-navy-400 text-sm">
                        {new Date(user.created_at).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          {changingRoleId === user.id ? (
                            <>
                              <Button
                                size="sm"
                                variant="default"
                                onClick={() => handleRoleChange(user.id, newRole)}
                                disabled={updateRoleMutation.isPending}
                                className="bg-blue-500 hover:bg-blue-600"
                              >
                                Save
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setChangingRoleId(null)}
                                className="text-navy-400"
                              >
                                Cancel
                              </Button>
                            </>
                          ) : (
                            <>
                              {!isCurrentUser(user.id) && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => handleRoleSelect(user.id, user.role === 'admin' ? 'viewer' : 'admin')}
                                  className="text-navy-400 hover:text-blue-400 hover:bg-navy-800"
                                >
                                  {user.role === 'admin' ? 'Make Viewer' : 'Make Admin'}
                                </Button>
                              )}
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>

      {/* Confirm Admin Role Change Dialog */}
      <AlertDialog
        open={Boolean(confirmingRoleChange)}
        onOpenChange={(open) => !open && setConfirmingRoleChange(null)}
      >
        <AlertDialogContent className="bg-navy-900 border-navy-700 text-navy-50">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-navy-50">Confirm Admin Access</AlertDialogTitle>
            <AlertDialogDescription className="text-navy-400">
              Are you sure you want to grant Admin access to <strong className="text-navy-200">{confirmingRoleChange?.userName}</strong>?
              <br /><br />
              Admins can:
              <ul className="list-disc list-inside mt-2 space-y-1 text-sm">
                <li>Create, edit, and delete transactions</li>
                <li>Manage recipients</li>
                <li>Approve pending accounts</li>
                <li>Change other users' roles</li>
              </ul>
              This action can be reversed later, but at least one approved Admin must always remain.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              onClick={() => setConfirmingRoleChange(null)}
              className="bg-navy-800 border-navy-700 text-navy-300 hover:bg-navy-700 hover:text-white"
            >
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (confirmingRoleChange) {
                  handleRoleChange(confirmingRoleChange.userId, confirmingRoleChange.role);
                }
                setConfirmingRoleChange(null);
              }}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              Grant Admin Access
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}