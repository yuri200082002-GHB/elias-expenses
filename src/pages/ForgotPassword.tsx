import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
import { Mail, AlertCircle, Loader2, ArrowLeft } from 'lucide-react';

const forgotPasswordSchema = z.object({
  email: z.string().email('Invalid email address'),
});

type ForgotPasswordFormData = z.infer<typeof forgotPasswordSchema>;

export function ForgotPassword() {
  const { resetPassword } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [supabaseMissing, setSupabaseMissing] = useState(false);

  const form = useForm<ForgotPasswordFormData>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = async (data: ForgotPasswordFormData) => {
    if (!import.meta.env.VITE_SUPABASE_URL || !import.meta.env.VITE_SUPABASE_ANON_KEY) {
      setSupabaseMissing(true);
      return;
    }
    setIsLoading(true);
    setError(null);
    const { error } = await resetPassword(data.email);
    setIsLoading(false);
    if (error) {
      setError(error.message);
      showError(error.message);
    } else {
      setSuccess(true);
      showSuccess('Password reset email sent! Check your inbox.');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-navy-950 p-4">
      <Card className="w-full max-w-md bg-navy-900 border-navy-700">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 p-3 rounded-xl bg-blue-500/10 border border-blue-500/20 inline-flex">
            <svg className="h-8 w-8 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743M15 7H3M15 7a2 2 0 00-2 2m4 0a6 6 0 00-7.743 5.743M15 7v4m0 0v4m0-4h-4m4 0H3" />
            </svg>
          </div>
          <CardTitle className="text-2xl font-bold text-navy-50">Elias Expenses</CardTitle>
          <CardDescription className="text-navy-400">Reset your password</CardDescription>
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
          {error && !supabaseMissing && (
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
              <h3 className="text-lg font-medium text-navy-50">Check your email</h3>
              <p className="text-navy-400">
                We've sent a password reset link to <strong>{form.getValues('email')}</strong>.
              </p>
              <p className="text-sm text-navy-500">The link will expire in 24 hours.</p>
              <Button variant="outline" onClick={() => navigate('/login')} className="w-full bg-navy-800 border-navy-700">
                <ArrowLeft className="h-4 w-4 mr-2" aria-hidden="true" />
                Back to Sign In
              </Button>
            </div>
          ) : (
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <p className="text-sm text-navy-400 text-center">
                Enter your email address and we'll send you a link to reset your password.
              </p>
              <div>
                <Label htmlFor="email" className="block text-sm font-medium mb-1">
                  Email
                </Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-navy-400" aria-hidden="true" />
                  <Input
                    id="email"
                    type="email"
                    placeholder="you@example.com"
                    className="pl-10 bg-navy-800 border-navy-700"
                    {...form.register('email')}
                    disabled={isLoading || supabaseMissing}
                  />
                </div>
                {form.formState.errors.email && (
                  <p className="text-red-400 text-xs mt-1">{form.formState.errors.email.message}</p>
                )}
              </div>
              <Button type="submit" className="w-full bg-blue-500 hover:bg-blue-600" disabled={isLoading || supabaseMissing}>
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" aria-hidden="true" />
                    Sending...
                  </>
                ) : (
                  'Send Reset Link'
                )}
              </Button>
            </form>
          )}

          <p className="text-center text-sm text-navy-400">
            <Link to="/login" className="text-blue-400 hover:underline">
              Back to Sign In
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}