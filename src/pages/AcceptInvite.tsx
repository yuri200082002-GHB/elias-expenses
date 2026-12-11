import { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { showError, showSuccess } from '@/utils/toast';
import { Lock, AlertCircle, Loader2, Eye, EyeOff, ArrowLeft, Mail, CheckCircle2 } from 'lucide-react';

const acceptInviteSchema = z.object({
  password: z.string().min(8, 'Password must be at least 8 characters'),
  confirmPassword: z.string().min(1, 'Please confirm your password'),
}).refine((data) => data.password === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});

type AcceptInviteFormData = z.infer<typeof acceptInviteSchema>;

export function AcceptInvite() {
  const { user, updatePassword, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [invitedEmail, setInvitedEmail] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(true);
  const [tokenError, setTokenError] = useState<string | null>(null);

  const form = useForm<AcceptInviteFormData>({
    resolver: zodResolver(acceptInviteSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });

  // Verify the invite token and get user info
  useEffect(() => {
    const verifyInvite = async () => {
      setIsVerifying(true);
      
      // Check for error in URL params (Supabase sends errors in hash)
      const hash = window.location.hash;
      const hashParams = new URLSearchParams(hash.substring(1));
      const errorCode = hashParams.get('error_code');
      const errorDescription = hashParams.get('error_description');
      
      if (errorCode) {
        if (errorCode === 'otp_expired') {
          setTokenError('This invitation link has expired. Please ask an Admin to send a new invitation.');
        } else if (errorCode === 'access_denied') {
          setTokenError('This invitation link is invalid or has already been used.');
        } else {
          setTokenError(errorDescription || 'Invalid invitation link. Please request a new invitation.');
        }
        setIsVerifying(false);
        return;
      }

      // Check if user is already authenticated (from invite link)
      const { data: { session } } = await supabase.auth.getSession();
      
      if (session?.user) {
        setInvitedEmail(session.user.email || null);
        setIsVerifying(false);
        return;
      }

      // Check for token in URL (Supabase invite flow)
      const accessToken = hashParams.get('access_token');
      const refreshToken = hashParams.get('refresh_token');
      const type = hashParams.get('type');

      if (accessToken && type === 'invite') {
        // Set the session from the invite tokens
        const { data, error } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken || '',
        });

        if (error) {
          setTokenError('Failed to verify invitation. The link may have expired.');
          setIsVerifying(false);
          return;
        }

        if (data.user) {
          setInvitedEmail(data.user.email || null);
        }
        setIsVerifying(false);
        return;
      }

      // No valid session or token - user may need to sign in or link is invalid
      if (!session) {
        setTokenError('No valid invitation found. Please use the link from your invitation email.');
        setIsVerifying(false);
      }
    };

    verifyInvite();
  }, []);

  const onSubmit = async (data: AcceptInviteFormData) => {
    setIsLoading(true);
    setError(null);

    try {
      // Update the user's password
      const { error: passwordError } = await updatePassword(data.password);
      
      if (passwordError) {
        setError(passwordError.message);
        showError(passwordError.message);
        setIsLoading(false);
        return;
      }

      // Activate the profile as approved Viewer via server-side function
      // This is idempotent and safe to retry
      if (user) {
        const { error: rpcError } = await supabase.rpc('activate_pending_profile');
        if (rpcError) {
          console.error('Profile activation error:', rpcError);
          // Don't fail the whole flow - password was set successfully
          // The profile will be activated by admin or on next login check
        }

        // Refresh profile to get updated status
        await refreshProfile();
      }

      setSuccess(true);
      showSuccess('Account activated successfully! Welcome to Elias Expenses.');
      
      // Redirect to dashboard after short delay
      setTimeout(() => navigate('/'), 2000);
    } catch (err: any) {
      const message = err?.message || 'Failed to set password. Please try again.';
      setError(message);
      showError(message);
    } finally {
      setIsLoading(false);
    }
  };

  if (isVerifying) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-navy-950 p-4">
        <Card className="w-full max-w-md bg-navy-900 border-navy-700">
          <CardContent className="pt-8 pb-8 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-blue-500 mx-auto mb-4" aria-label="Verifying invitation" />
            <p className="text-navy-400">Verifying your invitation...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (tokenError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-navy-950 p-4">
        <Card className="w-full max-w-md bg-navy-900 border-navy-700">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/20 inline-flex">
              <AlertCircle className="h-8 w-8 text-red-400" aria-hidden="true" />
            </div>
            <CardTitle className="text-2xl font-bold text-navy-50">Invalid Invitation</CardTitle>
            <CardDescription className="text-navy-400">This invitation link cannot be used</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Alert variant="destructive" className="bg-red-500/10 border-red-500/20 text-red-400">
              <AlertCircle className="h-4 w-4" aria-hidden="true" />
              <AlertDescription>{tokenError}</AlertDescription>
            </Alert>
            <p className="text-sm text-navy-400 text-center">
              Please contact an Admin to send you a new invitation, or sign up manually.
            </p>
            <div className="flex gap-2">
              <Button variant="outline" asChild className="flex-1 bg-navy-800 border-navy-700">
                <Link to="/login">
                  <ArrowLeft className="h-4 w-4 mr-2" aria-hidden="true" />
                  Sign In
                </Link>
              </Button>
              <Button asChild className="flex-1 bg-blue-500 hover:bg-blue-600">
                <Link to="/signup">Sign Up</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-navy-950 p-4">
      <Card className="w-full max-w-md bg-navy-900 border-navy-700">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 p-3 rounded-xl bg-blue-500/10 border border-blue-500/20 inline-flex">
            <svg className="h-8 w-8 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
            </svg>
          </div>
          <CardTitle className="text-2xl font-bold text-navy-50">Accept Invitation</CardTitle>
          <CardDescription className="text-navy-400">
            You've been invited to join Elias Expenses
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {invitedEmail && (
            <div className="flex items-center gap-2 p-3 bg-navy-800/50 rounded-lg border border-navy-700">
              <Mail className="h-4 w-4 text-blue-400 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-xs text-navy-400">Invited email</p>
                <p className="text-sm font-medium text-navy-50 truncate">{invitedEmail}</p>
              </div>
            </div>
          )}

          {error && (
            <Alert variant="destructive" className="bg-red-500/10 border-red-500/20 text-red-400">
              <AlertCircle className="h-4 w-4" aria-hidden="true" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {success ? (
            <div className="text-center space-y-4">
              <div className="mx-auto p-3 rounded-xl bg-green-500/10 border border-green-500/20 inline-flex">
                <CheckCircle2 className="h-8 w-8 text-green-400" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-medium text-navy-50">Account Activated!</h3>
              <p className="text-navy-400">
                Your account has been set up as a Viewer. You can now access the dashboard and view the ledger.
              </p>
              <p className="text-sm text-navy-500">Redirecting to dashboard...</p>
            </div>
          ) : (
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <p className="text-sm text-navy-400 text-center">
                Set a password to complete your account setup. You'll be able to view transactions and reports as a Viewer.
              </p>
              
              <div>
                <Label htmlFor="password" className="block text-sm font-medium mb-1">
                  Create Password
                </Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-navy-400" aria-hidden="true" />
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••"
                    className="pl-10 pr-10 bg-navy-800 border-navy-700"
                    {...form.register('password')}
                    disabled={isLoading}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-navy-400 hover:text-navy-200"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
                {form.formState.errors.password && (
                  <p className="text-red-400 text-xs mt-1">{form.formState.errors.password.message}</p>
                )}
              </div>

              <div>
                <Label htmlFor="confirmPassword" className="block text-sm font-medium mb-1">
                  Confirm Password
                </Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-navy-400" aria-hidden="true" />
                  <Input
                    id="confirmPassword"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••"
                    className="pl-10 bg-navy-800 border-navy-700"
                    {...form.register('confirmPassword')}
                    disabled={isLoading}
                  />
                </div>
                {form.formState.errors.confirmPassword && (
                  <p className="text-red-400 text-xs mt-1">{form.formState.errors.confirmPassword.message}</p>
                )}
              </div>

              <Button type="submit" className="w-full bg-blue-500 hover:bg-blue-600" disabled={isLoading}>
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" aria-hidden="true" />
                    Setting up account...
                  </>
                ) : (
                  'Accept Invitation & Set Password'
                )}
              </Button>
            </form>
          )}

          <p className="text-center text-sm text-navy-400">
            Already have an account?{' '}
            <Link to="/login" className="text-blue-400 hover:underline">
              Sign in
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}