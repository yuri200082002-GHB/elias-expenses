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
import { Loader2, UserCheck, UserX, Shield, User } from 'lucide-react';
import { showSuccess, showError } from '@/utils/toast';
import { Profile, ApprovalStatus, UserRole } from '@/types';

export function AdminUsers() {
  const { profile } = useAuth();
  const { data: users, isLoading, error, refetch } = useUsers();
  const approveMutation = useApproveUser();
  const updateRoleMutation = useUpdateUserRole();

  const [changingRoleId, setChangingRoleId] = useState<string | null>(null);
  const [newRole, setNewRole] = useState<UserRole>('viewer');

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
      await updateRoleMutation.mutateAsync({ id: userId, role });
      showSuccess(`Role updated to ${role}`);
      setChangingRoleId(null);
      refetch();
    } catch (err) {
      showError('Failed to update role');
    }
  };

  const handleRoleSelect = (userId: string, role: UserRole) => {
    setChangingRoleId(userId);
    setNewRole(role);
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
  );
}