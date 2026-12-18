import { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useUsers, useUpdateUserRole, useApproveUser } from '@/hooks/useUsers';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Loader2, UserCheck, Shield, User, UserPlus, Mail, Clock, RotateCw, Trash2, Lock, Key, Menu, MoreHorizontal } from 'lucide-react';
import { showSuccess, showError } from '@/utils/toast';
import { UserRole } from '@/types';
import { supabase } from '@/lib/supabase';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useForm } from 'react-hook-form';

interface InviteResult {
  success: boolean;
  message: string;
  code?: string;
}

interface ProfileWithInvitation {
  id: string;
  email: string;
  full_name: string | null;
  role: UserRole;
  approval_status: 'pending' | 'approved';
  created_at: string;
  updated_at: string;
  invited_by: string | null;
  invitation_token: string | null;
  invitation_expires: string | null;
  deleted_at: string | null;
}

const resetPasswordSchema = z.object({
  email: z.string().email('Invalid email address'),
});

type ResetPasswordFormData = z.infer<typeof resetPasswordSchema>;

export function AdminUsers() {
  const { profile } = useAuth();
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

  // Dialog states
  const [resetPasswordOpen, setResetPasswordOpen] = useState(false);
  const [resetPasswordTarget, setResetPasswordTarget] = useState<{ id: string; email: string } | null>(null);
  const [resetPasswordError, setResetPasswordError] = useState<string | null>(null);
  const [resetPasswordSuccess, setResetPasswordSuccess] = useState<string | null>(null);
  const [isResettingPassword, setIsResettingPassword] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; email: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [resendTarget, setResendTarget] = useState<{ id: string; email: string } | null>(null);
  const [isResending, setIsResending] = useState(false);

  const [cancelTarget, setCancelTarget] = useState<{ id: string; email: string } | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  // Separate users into three groups
  const pendingInvitations = (users || []).filter(
    u => u.approval_status === 'pending' && u.invited_by !== null && !u.deleted_at
  );
  const pendingApprovals = (users || []).filter(
    u => u.approval_status === 'pending' && u.invited_by === null && !u.deleted_at
  );
  const approvedUsers = (users || []).filter(
    u => u.approval_status === 'approved' && !u.deleted_at
  );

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

  // --- Invitation flow ---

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
      const { data, error: invokeError } = await supabase.functions.invoke(
        'invite-user',
        { body: { email: inviteEmail.trim() } }
      );

      if (invokeError) {
        setInviteError(invokeError.message || 'Failed to send invitation');
        return;
      }

      const result = data as { success?: boolean; message?: string; code?: string; error?: string };

      if (!result.success) {
        if (result.code === 'USER_EXISTS') {
          setInviteError(result.error || 'User already exists');
        } else if (result.code === 'ALREADY_INVITED') {
          setInviteError(result.error || 'Invitation already sent');
        } else if (result.code === 'INVITE_FAILED') {
          setInviteError(result.error || 'Failed to send invitation');
        } else {
          setInviteError(result.error || 'Failed to send invitation');
        }
        return;
      }

      setInviteResult({
        success: true,
        message: result.message || 'Invitation sent',
        code: result.code,
      });
      showSuccess(result.message || 'Invitation sent');
      closeInviteDialog();
      refetch();
    } catch (err: any) {
      setInviteError(err?.message || 'Failed to send invitation');
    } finally {
      setIsInviting(false);
    }
  };

  // --- Resend invitation ---

  const handleResend = async () => {
    if (!resendTarget) return;
    setIsResending(true);
    try {
      const { error: invokeError } = await supabase.functions.invoke(
        'resend-invitation',
        { body: { email: resendTarget.email } }
      );
      if (invokeError) {
        showError(invokeError.message || 'Failed to resend invitation');
        return;
      }
      showSuccess('Invitation resent successfully');
      setResendTarget(null);
      refetch();
    } catch (err: any) {
      showError(err?.message || 'Failed to resend invitation');
    } finally {
      setIsResending(false);
    }
  };

  // --- Cancel invitation ---

  const handleCancelInvite = async () => {
    if (!cancelTarget) return;
    setIsCancelling(true);
    try {
      const { error: invokeError } = await supabase.functions.invoke(
        'cancel-invitation',
        { body: { email: cancelTarget.email } }
      );
      if (invokeError) {
        showError(invokeError.message || 'Failed to cancel invitation');
        return;
      }
      showSuccess('Invitation cancelled');
      setCancelTarget(null);
      refetch();
    } catch (err: any) {
      showError(err?.message || 'Failed to cancel invitation');
    } finally {
      setIsCancelling(false);
    }
  };

  // --- Reset password (admin-initiated) ---

  const form = useForm<ResetPasswordFormData>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { email: '' },
  });

  const handleResetPasswordSubmit = async (data: ResetPasswordFormData) => {
    if (!resetPasswordTarget) return;
    setIsResettingPassword(true);
    setResetPasswordError(null);
    setResetPasswordSuccess(null);

    try {
      const { error: invokeError } = await supabase.functions.invoke(
        'reset-password',
        { body: { email: data.email } }
      );

      if (invokeError) {
        setResetPasswordError(invokeError.message || 'Failed to send password reset email');
        return;
      }

      setResetPasswordSuccess('Password reset email sent successfully');
      showSuccess('Password reset email sent');
      setResetPasswordOpen(false);
      form.reset();
      refetch();
    } catch (err: any) {
      setResetPasswordError(err?.message || 'Failed to send password reset email');
    } finally {
      setIsResettingPassword(false);
    }
  };

  // --- Delete account ---

  const handleDeleteAccount = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      const { error: invokeError } = await supabase.functions.invoke(
        'delete-user',
        { body: { userId: deleteTarget.id } }
      );
      if (invokeError) {
        showError(invokeError.message || 'Failed to delete account');
        return;
      }
      showSuccess('Account deleted successfully');
      setDeleteOpen(false);
      setDeleteTarget(null);
      refetch();
    } catch (err: any) {
      showError(err?.message || 'Failed to delete account');
    } finally {
      setIsDeleting(false);
    }
  };

  // --- Access guard ---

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
        <p className="text-navy-400 mt-1">Manage invitations, pending accounts, and approved users</p>
      </div>

      <div className="flex justify-end">
        <Button onClick={openInviteDialog} className="gap-2 bg-blue-500 hover:bg-blue-600 text-white">
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          Invite User
        </Button>
      </div>

      {/* Pending Invitations Section */}
      <Card className="bg-navy-900 border-navy-700">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-navy-50 flex items-center gap-2">
              <Clock className="h-5 w-5 text-amber-400" aria-hidden="true" />
              Pending Invitations ({pendingInvitations.length})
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
              <AlertDescription>Failed to load invitations</AlertDescription>
            </Alert>
          ) : pendingInvitations.length === 0 ? (
            <div className="text-center py-8 text-navy-400">
              <p className="text-lg font-medium">No pending invitations</p>
              <p className="text-sm mt-1">Invited users who have not yet accepted will appear here</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-navy-800/50">
                  <TableRow>
                    <TableHead className="text-left">Email</TableHead>
                    <TableHead className="text-left">Invited By</TableHead>
                    <TableHead className="text-left">Invited On</TableHead>
                    <TableHead className="text-left">Status</TableHead>
                    <TableHead className="text-right w-[200px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pendingInvitations.map((user) => (
                    <TableRow key={user.id} className="hover:bg-navy-800/50 border-t border-navy-700">
                      <TableCell className="text-navy-300 font-medium">{user.email}</TableCell>
                      <TableCell className="text-navy-400 text-sm">
                        {users?.find(u => u.id === user.invited_by)?.email || '—'}
                      </TableCell>
                      <TableCell className="text-navy-400 text-sm">
                        {new Date(user.created_at).toLocaleDateString()}
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="bg-amber-500/10 text-amber-400 border-amber-500/20">
                          Pending
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button size="sm" variant="outline" className="text-navy-300 border-navy-700 hover:bg-navy-800 p-2">
                                <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="bg-navy-900 border-navy-700 text-navy-50">
                              <DropdownMenuItem
                                onClick={() => { setResendTarget({ id: user.id, email: user.email }); }}
                                disabled={isResending}
                              >
                                <RotateCw className="mr-2 h-4 w-4" aria-hidden="true" />
                                Resend Invitation
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onClick={() => { setCancelTarget({ id: user.id, email: user.email }); }}
                                disabled={isCancelling}
                                className="text-red-400 hover:bg-red-500/10"
                              >
                                <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" />
                                Cancel Invitation
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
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

      {/* Pending Approval Section */}
      <Card className="bg-navy-900 border-navy-700">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-navy-50 flex items-center gap-2">
              <User className="h-5 w-5 text-amber-400" aria-hidden="true" />
              Pending Approval ({pendingApprovals.length})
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
          ) : pendingApprovals.length === 0 ? (
            <div className="text-center py-8 text-navy-400">
              <p className="text-lg font-medium">No pending accounts</p>
              <p className="text-sm mt-1">All self-signup accounts have been approved</p>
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
                  {pendingApprovals.map((user) => (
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

      {/* Approved Users Section */}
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
                    <TableHead className="text-right w-[220px]">Actions</TableHead>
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
                            onChange={(e) => setNewRole(e.target.value as UserRole)}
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
                        <div className="flex items-center justify-end gap-1">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button size="sm" variant="outline" className="text-navy-300 border-navy-700 hover:bg-navy-800 p-2">
                                <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="bg-navy-900 border-navy-700 text-navy-50">
                              {!isCurrentUser(user.id) && (
                                <>
                                  <DropdownMenuItem
                                    onClick={() => handleRoleSelect(user.id, user.role === 'admin' ? 'viewer' : 'admin')}
                                    disabled={
                                      (user.role === 'admin' && approvedAdminCount <= 1) ||
                                      updateRoleMutation.isPending
                                    }
                                  >
                                    {user.role === 'admin' ? 'Make Viewer' : 'Make Admin'}
                                  </DropdownMenuItem>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    onClick={() => {
                                      setResetPasswordTarget({ id: user.id, email: user.email });
                                      form.reset({ email: user.email });
                                      setResetPasswordOpen(true);
                                    }}
                                    disabled={isResettingPassword}
                                  >
                                    <Lock className="mr-2 h-4 w-4" aria-hidden="true" />
                                    Reset Password
                                  </DropdownMenuItem>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    onClick={() => {
                                      setDeleteTarget({ id: user.id, email: user.email });
                                      setDeleteOpen(true);
                                    }}
                                    disabled={
                                      (user.role === 'admin' && approvedAdminCount <= 1) ||
                                      isDeleting
                                    }
                                    className="text-red-400 hover:bg-red-500/10"
                                  >
                                    <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" />
                                    Delete Account
                                  </DropdownMenuItem>
                                </>
                              )}
                              {isCurrentUser(user.id) && (
                                <DropdownMenuLabel>Current account</DropdownMenuLabel>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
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

      {/* Role change inline save/cancel (for changingRoleId) */}
      {changingRoleId && (
        <div className="fixed bottom-4 right-4 flex gap-2">
          <Button
            onClick={() => {
              const targetUser = users?.find(u => u.id === changingRoleId);
              if (targetUser) handleRoleChange(changingRoleId, newRole);
            }}
            disabled={updateRoleMutation.isPending}
            className="bg-blue-500 hover:bg-blue-600"
          >
            Save
          </Button>
          <Button
            onClick={() => setChangingRoleId(null)}
            variant="outline"
            className="bg-navy-800 border-navy-700"
          >
            Cancel
          </Button>
        </div>
      )}

      {/* Invite Dialog */}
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

      {/* Reset Password Dialog */}
      <Dialog open={resetPasswordOpen} onOpenChange={(open) => { if (!open) { setResetPasswordOpen(false); setResetPasswordTarget(null); setResetPasswordError(null); setResetPasswordSuccess(null); form.reset(); } }}>
        <DialogContent className="bg-navy-900 border-navy-700 text-navy-50">
          <DialogHeader>
            <DialogTitle className="text-navy-50">Reset Password</DialogTitle>
            <DialogDescription className="text-navy-400">
              Send a password reset email to {resetPasswordTarget?.email}. The user will receive a link to create a new password.
            </DialogDescription>
          </DialogHeader>
          {resetPasswordError && (
            <Alert variant="destructive" className="bg-red-500/10 border-red-500/20 text-red-400 mb-4">
              <AlertDescription>{resetPasswordError}</AlertDescription>
            </Alert>
          )}
          {resetPasswordSuccess && (
            <div className="bg-green-500/10 border-green-500/20 text-green-400 px-4 py-3 rounded mb-4">
              {resetPasswordSuccess}
            </div>
          )}
          <form onSubmit={form.handleSubmit(handleResetPasswordSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email Address</FormLabel>
                  <FormControl>
                    <Input
                      id="resetPasswordEmail"
                      type="email"
                      value={field.value}
                      onChange={field.onChange}
                      className="bg-navy-800 border-navy-700"
                      disabled={isResettingPassword}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setResetPasswordOpen(false)} className="bg-navy-800 border-navy-700">
                Cancel
              </Button>
              <Button type="submit" disabled={isResettingPassword || !form.formState.isValid} className="bg-blue-500 hover:bg-blue-600">
                {isResettingPassword ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" aria-hidden="true" />
                    Sending...
                  </>
                ) : (
                  'Send Reset Email'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Account Dialog */}
      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent className="bg-navy-900 border-navy-700 text-navy-50">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-navy-50 text-destructive">Delete Account</AlertDialogTitle>
            <AlertDialogDescription className="text-navy-400">
              Are you sure you want to permanently delete the account for <strong>{deleteTarget?.email}</strong>?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-navy-800 border-navy-700">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteAccount}
              disabled={isDeleting}
              className="bg-red-500 hover:bg-red-600 text-white"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" aria-hidden="true" />
                  Deleting...
                </>
              ) : (
                'Delete Account'
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
