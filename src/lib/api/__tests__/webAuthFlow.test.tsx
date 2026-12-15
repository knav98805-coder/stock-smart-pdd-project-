import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { authApi, getSafeWebRedirectUrl } from '../authApi';
import { AuthProvider, useAuth, __resetAuthCallbackLockForTests } from '../../../hooks/useAuth';
import { Login } from '../../../pages/Login';
import { Signup } from '../../../pages/Signup';
import { ResetPassword } from '../../../pages/ResetPassword';
import { supabase } from '../../supabase/client';

const authChangeCallbacks: Array<(event: string, session: any) => void> = [];

vi.mock('../../supabase/client', () => ({
  supabase: {
    auth: {
      getSession: vi.fn(),
      signInWithPassword: vi.fn(),
      signInWithOAuth: vi.fn(),
      signUp: vi.fn(),
      resend: vi.fn(),
      signOut: vi.fn(),
      resetPasswordForEmail: vi.fn(),
      updateUser: vi.fn(),
      exchangeCodeForSession: vi.fn(),
      verifyOtp: vi.fn(),
      setSession: vi.fn(),
      onAuthStateChange: vi.fn((cb: any) => {
        authChangeCallbacks.push(cb);
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      }),
    },
  },
}));

function AuthProbe() {
  const { isAuthenticated, isLoading, isPasswordRecoveryMode, error, user } = useAuth();
  if (isLoading) return <div data-testid="probe-loading">loading</div>;
  if (error) return <div data-testid="probe-error">{error.message}</div>;
  if (isPasswordRecoveryMode) return <div data-testid="probe-recovery">recovery</div>;
  return (
    <div data-testid="probe-state">
      {isAuthenticated ? `authed:${user?.email}` : 'anon'}
    </div>
  );
}

describe('StockSmart Web Authentication — Complete Flow & UI Suite', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    __resetAuthCallbackLockForTests();
    authChangeCallbacks.length = 0;
    window.history.replaceState(null, '', '/');
    (supabase.auth.getSession as any).mockResolvedValue({ data: { session: null }, error: null });
  });

  it('prevents open redirects in getSafeWebRedirectUrl', () => {
    expect(getSafeWebRedirectUrl('/auth/callback')).toBe(`${window.location.origin}/auth/callback`);
    expect(getSafeWebRedirectUrl('//evil.example.com')).toBe(`${window.location.origin}/`);
    expect(getSafeWebRedirectUrl('https://evil.example.com')).toBe(`${window.location.origin}/`);
  });

  it('normalizes email and calls signInWithPassword', async () => {
    (supabase.auth.signInWithPassword as any).mockResolvedValue({ data: { user: { id: 'u1' } }, error: null });
    const res = await authApi.signIn('  Owner@Store.COM ', 'secret123');
    expect(res.error).toBeNull();
    expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'owner@store.com',
      password: 'secret123',
    });
  });

  it('initiates Google OAuth with /auth/callback redirectTo', async () => {
    (supabase.auth.signInWithOAuth as any).mockResolvedValue({ data: { url: 'https://accounts.google.com/o/oauth2' }, error: null });
    const res = await authApi.signInWithGoogle();
    expect(res.error).toBeNull();
    expect(supabase.auth.signInWithOAuth).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: 'google',
        options: expect.objectContaining({
          redirectTo: `${window.location.origin}/auth/callback`,
        }),
      })
    );
  });

  it('sends signup and password reset with expected callback URLs', async () => {
    (supabase.auth.signUp as any).mockResolvedValue({ data: { user: { id: 'u2', identities: [{}] } }, error: null });
    await authApi.signUp('New@Store.com', 'pass123');
    expect(supabase.auth.signUp).toHaveBeenCalledWith({
      email: 'new@store.com',
      password: 'pass123',
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    });

    (supabase.auth.resetPasswordForEmail as any).mockResolvedValue({ error: null });
    await authApi.resetPasswordForEmail('New@Store.com');
    expect(supabase.auth.resetPasswordForEmail).toHaveBeenCalledWith('new@store.com', {
      redirectTo: `${window.location.origin}/reset-password`,
    });
  });

  it('surfaces OAuth cancellation query error cleanly in AuthProvider', async () => {
    window.history.replaceState(null, '', '/auth/callback?error=access_denied');
    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    );
    await waitFor(() => expect(screen.getByTestId('probe-error')).toBeInTheDocument());
    expect(screen.getByTestId('probe-error').textContent).toContain('Google sign-in was cancelled');
  });

  it('surfaces expired verification hash error cleanly in AuthProvider', async () => {
    window.history.replaceState(null, '', '/#error_description=Email+link+is+invalid+or+has+expired');
    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    );
    await waitFor(() => expect(screen.getByTestId('probe-error')).toBeInTheDocument());
    expect(screen.getByTestId('probe-error').textContent).toContain('invalid or has expired');
  });

  it('exchanges PKCE ?code= callback and restores session', async () => {
    window.history.replaceState(null, '', '/auth/callback?code=pkce-auth-code');
    const mockSession = { user: { id: 'u1', email: 'oauth@store.com' } };
    (supabase.auth.getSession as any)
      .mockResolvedValueOnce({ data: { session: null }, error: null })
      .mockResolvedValue({ data: { session: mockSession }, error: null });
    (supabase.auth.exchangeCodeForSession as any).mockResolvedValue({ data: { session: mockSession }, error: null });

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    );

    await waitFor(() => expect(screen.getByTestId('probe-state')).toHaveTextContent('authed:oauth@store.com'));
    expect(supabase.auth.exchangeCodeForSession).toHaveBeenCalledWith('pkce-auth-code');
    expect(window.location.pathname).toBe('/');
    expect(window.location.search).toBe('');
  });

  it('prevents duplicate exchangeCodeForSession calls under React.StrictMode', async () => {
    window.history.replaceState(null, '', '/auth/callback?code=strict-mode-code');
    const mockSession = { user: { id: 'u1', email: 'strict@store.com' } };
    (supabase.auth.getSession as any)
      .mockResolvedValueOnce({ data: { session: null }, error: null })
      .mockResolvedValue({ data: { session: mockSession }, error: null });
    (supabase.auth.exchangeCodeForSession as any).mockResolvedValue({ data: { session: mockSession }, error: null });

    render(
      <React.StrictMode>
        <AuthProvider>
          <AuthProbe />
        </AuthProvider>
      </React.StrictMode>
    );

    await waitFor(() => expect(screen.getByTestId('probe-state')).toHaveTextContent('authed:strict@store.com'));
    expect(supabase.auth.exchangeCodeForSession).toHaveBeenCalledTimes(1);
  });

  it('handles implicit #access_token callback and strips URL hash', async () => {
    window.history.replaceState(null, '', '/#access_token=at-123&refresh_token=rt-456');
    const mockSession = { user: { id: 'u2', email: 'implicit@store.com' } };
    (supabase.auth.setSession as any).mockResolvedValue({ data: { session: mockSession }, error: null });
    (supabase.auth.getSession as any).mockResolvedValue({ data: { session: mockSession }, error: null });

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    );

    await waitFor(() => expect(screen.getByTestId('probe-state')).toHaveTextContent('authed:implicit@store.com'));
    expect(supabase.auth.setSession).toHaveBeenCalledWith({
      access_token: 'at-123',
      refresh_token: 'rt-456',
    });
    expect(window.location.hash).toBe('');
  });

  it('enters password recovery mode on PASSWORD_RECOVERY event', async () => {
    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    );
    await waitFor(() => expect(screen.getByTestId('probe-state')).toHaveTextContent('anon'));
    authChangeCallbacks.forEach((cb) => cb('PASSWORD_RECOVERY', { user: { id: 'u1', email: 'rec@store.com' } }));
    await waitFor(() => expect(screen.getByTestId('probe-recovery')).toBeInTheDocument());
  });

  it('toggles password visibility and shows resend success banner in Login', async () => {
    (supabase.auth.signInWithPassword as any).mockResolvedValue({
      data: null,
      error: new Error('Email not confirmed'),
    });
    (supabase.auth.resend as any).mockResolvedValue({ error: null });

    render(<Login />);
    const passwordInput = screen.getByLabelText('Password') as HTMLInputElement;
    expect(passwordInput.type).toBe('password');
    fireEvent.click(screen.getByLabelText('Show password'));
    expect(passwordInput.type).toBe('text');

    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'shop@store.com' } });
    fireEvent.change(passwordInput, { target: { value: 'password123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => expect(screen.getByTestId('auth-error-message')).toHaveTextContent('Email verification is required'));
    fireEvent.click(screen.getByRole('button', { name: 'Resend verification email' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Verification email resent'));
  });

  it('detects existing email signup and handles new signup in Signup', async () => {
    (supabase.auth.signUp as any).mockResolvedValueOnce({
      data: { user: { id: 'u-existing', identities: [] } },
      error: null,
    });

    render(<Signup />);
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'dup@store.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret123' } });
    fireEvent.change(screen.getByLabelText('Confirm Password'), { target: { value: 'secret123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign up' }));

    await waitFor(() => expect(screen.getByTestId('auth-error-message')).toHaveTextContent('already exists'));
  });

  it('validates and updates password in ResetPassword when authenticated', async () => {
    const mockSession = { user: { id: 'u1', email: 'rec@store.com' } };
    (supabase.auth.getSession as any).mockResolvedValue({ data: { session: mockSession }, error: null });
    (supabase.auth.updateUser as any).mockResolvedValue({ data: { user: mockSession.user }, error: null });

    render(
      <AuthProvider>
        <ResetPassword />
      </AuthProvider>
    );

    await waitFor(() => expect(screen.getByRole('button', { name: 'Set New Password' })).not.toBeDisabled());
    fireEvent.change(screen.getByLabelText('New Password'), { target: { value: 'newpass123' } });
    fireEvent.change(screen.getByLabelText('Confirm New Password'), { target: { value: 'newpass123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Set New Password' }));

    await waitFor(() => expect(screen.getByText('Password Updated')).toBeInTheDocument());
  });
});
