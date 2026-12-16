import { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useUsers, useApproveUser, useUpdateUserRole } from '@/hooks/useUsers';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Loader2, UserCheck, Shield, User, UserPlus, Mail } from 'lucide-react';
import { showSuccess, showError } from '@/utils/toast';
import { UserRole } from '@/types';

interface InviteResult {
  success: boolean;
  message: string;
  code?: string;
}

export function AdminUsers() {
  const { profile, session } = useAuth();
  const { data: users, isLoading, error, refetch } = useUsers();
  const approveMutation = useApproveUser();
  const updateRoleMutation = useUpdateUserRole();

  const [changingRoleId, setChangingRoleId] = useState<string | null>(null);
  const [newRole, setNewRole] = useState<UserRole>('viewer');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteResult, setInviteResult] = useState<InviteResult | null>(null);
  const [isInviting, setIsInviting] = useState(false);

  const pendingUsers = users?.filter(u => u.approval_status === 'pending') || [];
  const approvedUsers = users?.filter(u => u.approval_status === 'approved') || [];

  const isCurrentUser = (id: string) => profile?.id === id;
  const approvedAdminCount = approvedUsers.filter(u => u.role === 'admin').length;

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
      await updateRoleMutation.mutateAsync({ id: userId, role });
      showSuccess(`Role updated to ${role}`);
      setChangingRoleId(null);
      refetch();
    } catch (err) {
      showError('Failed to update role');
    }
  };

  const handleRoleSelect = (userId: string, role: UserRole) => {
    if (role === 'viewer') {
      const targetUser = users?.find(u => u.id === userId);
      if (targetUser?.role === 'admin' && approvedAdminCount <= 1) {
        showError('Cannot demote the last approved admin');
        return;
      }
    }
    setChangingRoleId(userId);
    setNewRole(role);
  };

  const openInviteDialog = () => {
    setInviteOpen(true);
    setInviteEmail('');
    setInviteError(null);
    setInviteResult(null);
  };

  const closeInviteDialog = () => {
    setInviteOpen(false);
    setInviteEmail('');
    setInviteError(null);
    setInviteResult(null);
  };

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;

    setIsInviting(true);
    setInviteError(null);
    setInviteResult(null);

    try {
      const accessToken = session?.access_token;
      if (!accessToken) {
        setInviteError('Not authenticated. Please sign in again.');
        return;
      }

      const response = await fetch('/functions/v1/invite-user', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ email: inviteEmail.trim() }),
      });

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setInviteError(`Server error (${response.status}). Please try again.`);
        return;
      }

      const data = await response.json();

      if (!response.ok) {
        if (data.code === 'USER_EXISTS') {
          setInviteError(data.error || 'User already exists');
        } else if (data.code === 'ALREADY_INVITED') {
          setInviteError(data.error || 'Invitation already sent');
        } else if (data.code === 'INVITE_FAILED') {
          setInviteError(data.error || 'Failed to send invitation');
        } else {
          setInviteError(data.error || 'Failed to send invitation');
        }
        return;
      }

      setInviteResult(data);
      showSuccess(data.message || 'Invitation sent');
      closeInviteDialog();
      refetch();
    } catch (err: any) {
      setInviteError(err?.message || 'Failed to send invitation');
    } finally {
      setIsInviting(false);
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
      <div>
        <h1 className="text-2xl font-bold text-navy-50">User Management</h1>
        <p className="text-navy-400 mt-1">Approve pending accounts and manage user roles</p>
      </div>

      <div className="flex justify-end">
        <Button onClick={openInviteDialog} className="gap-2 bg-blue-500 hover:bg-blue-600 text-white">
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          Invite User
        </Button>
      </div>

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

      <AlertDialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <AlertDialogContent className="bg-navy-900 border-navy-700 text-navy-50">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-navy-50">Invite User</AlertDialogTitle>
            <AlertDialogDescription className="text-navy-400">
              Send an invitation to a new user. They will receive an email with a link to set up their account.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <form onSubmit={handleInviteSubmit} className="space-y-4">
            <div>
              <Label htmlFor="inviteEmail" className="block text-sm font-medium mb-1">
                Email Address
              </Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-navy-400" aria-hidden="true" />
                <Input
                  id="inviteEmail"
                  type="email"
                  placeholder="user@example.com"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  className="pl-10 bg-navy-800 border-navy-700"
                  autoFocus
                  disabled={isInviting}
                />
              </div>
              {inviteError && (
                <p className="text-red-400 text-xs mt-1" role="alert">{inviteError}</p>
              )}
              {inviteResult && (
                <p className="text-green-400 text-xs mt-1" role="status">{inviteResult.message}</p>
              )}
            </div>
            <div className="flex gap-2 pt-2">
              <Button type="button" variant="outline" onClick={closeInviteDialog} className="flex-1 bg-navy-800 border-navy-700">
                Cancel
              </Button>
              <Button type="submit" disabled={isInviting || !inviteEmail.trim()} className="flex-1 bg-blue-500 hover:bg-blue-600">
                {isInviting ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" aria-hidden="true" />
                    Sending...
                  </>
                ) : (
                  'Send Invitation'
                )}
              </Button>
            </div>
          </form>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
