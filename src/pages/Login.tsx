import React, { useState } from 'react';
import { Store, Lock, Mail, Loader2, AlertCircle, Eye, EyeOff, CheckCircle2 } from 'lucide-react';
import { authApi } from '../lib/api/authApi';

export const Login: React.FC<{ onNavigateSignup?: () => void }> = ({ onNavigateSignup }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isForgotPasswordMode, setIsForgotPasswordMode] = useState(false);
  const [forgotPasswordSuccess, setForgotPasswordSuccess] = useState(false);

  const handleGoogleSignIn = async () => {
    if (isLoading || isGoogleLoading) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsGoogleLoading(true);
    const { error } = await authApi.signInWithGoogle();
    if (error) {
      setErrorMsg(error.message || "Google sign-in failed. Please try again.");
      setIsGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading || isGoogleLoading) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setForgotPasswordSuccess(false);

    // Basic validation
    if (!email.trim()) {
      setErrorMsg("Email is required.");
      return;
    }
    
    if (!isForgotPasswordMode && !password.trim()) {
      setErrorMsg("Password is required.");
      return;
    }

    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setErrorMsg("Please enter a valid email address.");
      return;
    }

    if (isForgotPasswordMode) {
      setIsLoading(true);
      const { error } = await authApi.resetPasswordForEmail(email);
      setIsLoading(false);
      
      if (error) {
        setErrorMsg(error.message || "Failed to send reset email. Please try again.");
      } else {
        setForgotPasswordSuccess(true);
      }
      return;
    }

    if (!password.trim()) {
      setErrorMsg("Email and password are required.");
      return;
    }

    setIsLoading(true);

    const { error } = await authApi.signIn(email, password);

    if (error) {
      if (error.message.includes('Email not confirmed')) {
        setErrorMsg("Email verification is required. Please check your inbox.");
      } else {
        setErrorMsg("Invalid email or password.");
      }
      setIsLoading(false);
    }
    // If successful, onAuthStateChange in AuthProvider will handle the redirect/state change automatically
  };

  const handleResend = async () => {
    if (!email.trim() || isLoading) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsLoading(true);
    const { error } = await authApi.resendVerification(email);
    setIsLoading(false);
    if (error) {
      setErrorMsg("Failed to resend verification email. Please try again.");
    } else {
      setSuccessMsg("Verification email resent. Please check your inbox and spam folder.");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8 font-sans">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center">
          <div className="bg-indigo-600 p-3 rounded-2xl shadow-lg">
            <Store className="w-10 h-10 text-white" />
          </div>
        </div>
        <h2 className="mt-6 text-center text-3xl font-extrabold text-slate-900 tracking-tight">
          {isForgotPasswordMode ? 'Reset Password' : 'StockSmart AI'}
        </h2>
        <p className="mt-2 text-center text-sm text-slate-600">
          {isForgotPasswordMode ? 'Enter your email to receive a recovery link' : 'Sign in to your store dashboard'}
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-4 shadow-xl shadow-slate-200/50 sm:rounded-3xl sm:px-10 border border-slate-100">
          <form className="space-y-6" onSubmit={handleSubmit}>
            
            {errorMsg && (
              <div className="bg-rose-50 border border-rose-200 p-4 rounded-xl flex flex-col space-y-2">
                <div className="flex items-start space-x-3">
                  <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <p role="alert" data-testid="auth-error-message" className="text-sm text-rose-700 font-medium">{errorMsg}</p>
                </div>
                {errorMsg.includes('verification') && (
                  <div className="pl-8">
                    <button
                      type="button"
                      onClick={handleResend}
                      disabled={isLoading}
                      className="text-sm font-medium text-indigo-600 hover:text-indigo-500 transition-colors"
                    >
                      Resend verification email
                    </button>
                  </div>
                )}
              </div>
            )}

            {successMsg && (
              <div role="status" className="bg-emerald-50 border border-emerald-200 p-4 rounded-xl flex items-start space-x-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                <p className="text-sm text-emerald-700 font-medium">{successMsg}</p>
              </div>
            )}

            {forgotPasswordSuccess && (
              <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-xl flex items-start space-x-3">
                <Store className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <p className="text-sm text-emerald-700 font-medium">Password reset email sent. Please check your inbox.</p>
              </div>
            )}

            <div>
              <label htmlFor="email" className="block text-sm font-medium text-slate-700">
                Email address
              </label>
              <div className="mt-2 relative rounded-xl shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Mail className="h-5 w-5 text-slate-400" aria-hidden="true" />
                </div>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="focus:ring-indigo-500 focus:border-indigo-500 block w-full pl-10 sm:text-sm border-slate-300 rounded-xl py-3 bg-slate-50 border hover:bg-white transition-colors"
                  placeholder="admin@localshop.com"
                />
              </div>
            </div>

            {!isForgotPasswordMode && (
              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="password" className="block text-sm font-medium text-slate-700">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setIsForgotPasswordMode(true);
                      setErrorMsg(null);
                      setForgotPasswordSuccess(false);
                    }}
                    className="text-sm font-medium text-indigo-600 hover:text-indigo-500"
                  >
                    Forgot your password?
                  </button>
                </div>
                <div className="mt-2 relative rounded-xl shadow-sm">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Lock className="h-5 w-5 text-slate-400" aria-hidden="true" />
                  </div>
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required={!isForgotPasswordMode}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="focus:ring-indigo-500 focus:border-indigo-500 block w-full pl-10 pr-10 sm:text-sm border-slate-300 rounded-xl py-3 bg-slate-50 border hover:bg-white transition-colors"
                    placeholder="••••••••"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                  </button>
                </div>
              </div>
            )}

            <div>
              <button
                type="submit"
                disabled={isLoading || isGoogleLoading}
                className="w-full flex justify-center py-3 px-4 border border-transparent rounded-xl shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-70 disabled:cursor-not-allowed transition-all"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                    {isForgotPasswordMode ? 'Sending...' : 'Signing in...'}
                  </>
                ) : (
                  isForgotPasswordMode ? 'Send Reset Link' : 'Sign in'
                )}
              </button>
            </div>

            {!isForgotPasswordMode && (
              <>
                <div className="relative my-4">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-slate-200" />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-white px-2 text-slate-400 font-medium">Or</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={isLoading || isGoogleLoading}
                  className="w-full flex items-center justify-center py-3 px-4 border border-slate-300 rounded-xl shadow-sm text-sm font-medium text-slate-700 bg-white hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-70 disabled:cursor-not-allowed transition-all"
                >
                  {isGoogleLoading ? (
                    <>
                      <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                      Connecting to Google...
                    </>
                  ) : (
                    <>
                      <svg className="w-4 h-4 mr-2" viewBox="0 0 24 24" aria-hidden="true">
                        <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                        <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
                        <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                        <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
                      </svg>
                      Continue with Google
                    </>
                  )}
                </button>
              </>
            )}

            {onNavigateSignup && !isForgotPasswordMode && (
              <div className="mt-4 text-center">
                <p className="text-sm text-slate-600">
                  Don't have an account?{' '}
                  <button
                    type="button"
                    onClick={onNavigateSignup}
                    disabled={isLoading}
                    className="font-medium text-indigo-600 hover:text-indigo-500 transition-colors"
                  >
                    Sign up
                  </button>
                </p>
              </div>
            )}

            {isForgotPasswordMode && (
              <div className="mt-4 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setIsForgotPasswordMode(false);
                    setErrorMsg(null);
                    setForgotPasswordSuccess(false);
                  }}
                  disabled={isLoading}
                  className="font-medium text-slate-500 hover:text-slate-700 transition-colors"
                >
                  Back to Sign In
                </button>
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
};
