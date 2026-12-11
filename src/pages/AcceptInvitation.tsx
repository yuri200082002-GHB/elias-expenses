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
import { showError, showSuccess } from '@/utils/toast';
import { Lock, Eye, EyeOff, Loader2, ArrowLeft } from 'lucide-react';

const resetPasswordSchema = z.object({
  password: z.string().min(8, 'Password must be at least 8 characters'),
  confirmPassword: z.string().min(1, 'Please confirm your password'),
}).refine((data) => data.password === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});

type ResetPasswordFormData = z.infer<typeof resetPasswordSchema>;

export function AcceptInvitation() {
  const { acceptInvitation } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [supabaseMissing, setSupabaseMissing] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Extract the invite token from search params or hash
  const token = searchParams.get('token') ||
                (typeof window !== 'undefined' ? window.location.hash.replace('#', '') : '');

  const form = useForm<ResetPasswordFormData>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });

  const onSubmit = async (data: ResetPasswordFormData) => {
    if (!import.meta.env.VITE_SUPABASE_URL || !import.meta.env.VITE_SUPABASE_ANON_KEY) {
      setSupabaseMissing(true);
      return;
    }
    setIsLoading(true);
    setError(null);
    
    try {
      const { error } = await acceptInvitation(data.password);
      
      if (error) {
        setError(error.message);
        showError(error.message);
      } else {
        setSuccess(true);
        showSuccess('Password set successfully! You can now sign in.');
        setTimeout(() => navigate('/login'), 2000);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to set password');
      showError(err?.message || 'Failed to set password');
    } finally {
      setIsLoading(false);
    }
  };

  // Check if this is a valid invite link
  useEffect(() => {
    if (!token) {
      setError('Invalid or expired invitation link. Please request a new invitation.');
      return;
    }
    setIsLoading(false);
  }, [token]);

  if (supabaseMissing) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-navy-950 p-4">
        <Card className="w-full max-w-md bg-navy-900 border-navy-700">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 inline-flex">
              <svg className="h-8 w-8 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <CardTitle className="text-2xl font-bold text-navy-50">Configuration Required</CardTitle>
            <CardDescription className="text-navy-400">
              Supabase not configured. Please set <code className="bg-navy-800 px-1.5 py-0.5 rounded text-xs">VITE_SUPABASE_URL</code> and <code className="bg-navy-800 px-1.5 py-0.5 rounded text-xs">VITE_SUPABASE_ANON_KEY</code> in your <code className="bg-navy-800 px-1.5 py-0.5 rounded text-xs">.env</code> file.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-navy-950 p-4">
        <Card className="w-full max-w-md bg-navy-900 border-navy-700">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/20 inline-flex">
              <svg className="h-8 w-8 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <CardTitle className="text-2xl font-bold text-navy-50">Invalid Link</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-navy-400">The invitation link is invalid or has expired.</p>
            <p className="text-sm text-navy-400 mt-2">Please request a new invitation from an administrator.</p>
            <Button onClick={() => navigate('/')} className="mt-4 w-full bg-blue-500 hover:bg-blue-600 text-white">
              Back to Home
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-navy-950 p-4">
        <Card className="w-full max-w-md bg-navy-900 border-navy-700">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 p-3 rounded-xl bg-green-500/10 border border-green-500/20 inline-flex">
              <svg className="h-8 w-8 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <CardTitle className="text-2xl font-bold text-navy-50">Password Set</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-center text-navy-400">
              Your password has been set successfully. You can now <Link to="/login" className="text-blue-400 hover:underline">sign in</Link> with your email and password.
            </p>
            <Button onClick={() => navigate('/login')} className="w-full bg-blue-500 hover:bg-blue-600 text-white">
              <ArrowLeft className="h-4 w-4 mr-2" aria-hidden="true" /> Back to Sign In
            </Button>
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
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <CardTitle className="text-2xl font-bold text-navy-50">Set Your Password</CardTitle>
          <CardDescription className="text-navy-400">
            Set a password to complete your account setup.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {error && (
            <Alert variant="destructive" className="bg-red-500/10 border-red-500/20 text-red-400">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <p className="text-sm text-navy-400 text-center">
              Enter your new password below. It must be at least 8 characters.
            </p>
            <div>
              <Label htmlFor="password" className="block text-sm font-medium mb-1">
                New Password
              </Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-navy-400" aria-hidden="true" />
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  className="pl-10 pr-10 bg-navy-800 border-navy-700"
                  {...form.register('password')}
                  disabled={isLoading || supabaseMissing}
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
                Confirm New Password
              </Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-navy-400" aria-hidden="true" />
                <Input
                  id="confirmPassword"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  className="pl-10 bg-navy-800 border-navy-700"
                  {...form.register('confirmPassword')}
                  disabled={isLoading || supabaseMissing}
                />
              </div>
              {form.formState.errors.confirmPassword && (
                <p className="text-red-400 text-xs mt-1">{form.formState.errors.confirmPassword.message}</p>
              )}
            </div>
            <Button type="submit" className="w-full bg-blue-500 hover:bg-blue-600" disabled={isLoading || supabaseMissing}>
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" aria-hidden="true" />
                  Setting...
                </>
              ) : (
                'Set Password'
              )}
            </Button>
          </form>
          <p className="text-center text-sm text-navy-400">
            <Link to="/login" className="text-blue-400 hover:underline">
              Already have an account? Sign In
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}