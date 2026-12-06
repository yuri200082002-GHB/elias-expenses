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
import { Lock, AlertCircle, Loader2, Eye, EyeOff, ArrowLeft } from 'lucide-react';

const resetPasswordSchema = z.object({
  password: z.string().min(8, 'Password must be at least 8 characters'),
  confirmPassword: z.string().min(1, 'Please confirm your password'),
}).refine((data) => data.password === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});

type ResetPasswordFormData = z.infer<typeof resetPasswordSchema>;

export function ResetPassword() {
  const { updatePassword } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [supabaseMissing, setSupabaseMissing] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [validToken, setValidToken] = useState(true);

  // Check for access token in URL hash (Supabase sends it in the hash fragment)
  useEffect(() => {
    const hash = window.location.hash;
    if (hash.includes('access_token=') || hash.includes('token=')) {
      // Token is in hash, this is valid
      setValidToken(true);
    } else if (!hash && !searchParams.get('token')) {
      // No token in hash or search params - might be a direct navigation
      // Supabase typically puts the token in the hash, so we'll check if the user session is valid
      setValidToken(true); // Allow the form to show, updatePassword will fail if session invalid
    }
  }, [searchParams]);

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
    const { error } = await updatePassword(data.password);
    setIsLoading(false);
    if (error) {
      setError(error.message);
      showError(error.message);
    } else {
      setSuccess(true);
      showSuccess('Password updated successfully!');
      // Redirect to login after a short delay
      setTimeout(() => navigate('/login'), 1500);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-navy-950 p-4">
      <Card className="w-full max-w-md bg-navy-900 border-navy-700">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 p-3 rounded-xl bg-blue-500/10 border border-blue-500/20 inline-flex">
            <svg className="h-8 w-8 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </div>
          <CardTitle className="text-2xl font-bold text-navy-50">Elias Expenses</CardTitle>
          <CardDescription className="text-navy-400">Set your new password</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {supabaseMissing && (
            <Alert className="bg-amber-500/10 border-amber-500/20 text-amber-400">
              <AlertCircle className="h-4 w-4" aria-hidden="true" />
              <AlertDescription className="flex items-center gap-2">
                Supabase not configured. Please set <code className="bg-navy-800 px-1.5 py-0.5 rounded text-xs">VITE_SUPABASE_URL</code> and <code className="bg-navy-800 px-1.5 py-0.5 rounded text-xs">VITE_SUPABASE_ANON_KEY</code> in your <code className="bg-navy-800 px-1.5 py-0.5 rounded text-xs">.env</code> file.
              </AlertDescription>
            </Alert>
          )}
          {!validToken && (
            <Alert variant="destructive" className="bg-red-500/10 border-red-500/20 text-red-400">
              <AlertCircle className="h-4 w-4" aria-hidden="true" />
              <AlertDescription>
                Invalid or expired reset link. Please request a new password reset.
              </AlertDescription>
            </Alert>
          )}
          {error && !supabaseMissing && validToken && (
            <Alert variant="destructive" className="bg-red-500/10 border-red-500/20 text-red-400">
              <AlertCircle className="h-4 w-4" aria-hidden="true" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {success ? (
            <div className="text-center space-y-4">
              <div className="mx-auto p-3 rounded-xl bg-green-500/10 border border-green-500/20 inline-flex">
                <svg className="h-8 w-8 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h3 className="text-lg font-medium text-navy-50">Password Updated</h3>
              <p className="text-navy-400">Your password has been successfully reset.</p>
              <Button onClick={() => navigate('/login')} className="w-full bg-blue-500 hover:bg-blue-600">
                <ArrowLeft className="h-4 w-4 mr-2" aria-hidden="true" />
                Sign In
              </Button>
            </div>
          ) : validToken && (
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
                    Updating...
                  </>
                ) : (
                  'Update Password'
                )}
              </Button>
            </form>
          )}

          <p className="text-center text-sm text-navy-400">
            <Link to="/login" className="text-blue-400 hover:underline">
              <ArrowLeft className="h-4 w-4 inline mr-1" aria-hidden="true" />
              Back to Sign In
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}