import React, { useState, useEffect } from 'react';
import { RefreshCw, Sparkles, LogIn, UserPlus, Mail, Lock, User as UserIcon, ShieldCheck, AlertTriangle, KeyRound, ArrowLeft } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../services/supabase';

export default function LoginPage({ onLogin, isRecoveryMode = false, onRecoveryComplete }) {
  const [mode, setMode] = useState(isRecoveryMode ? 'reset' : 'login'); // login | signup | forgot | reset
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [offers, setOffers] = useState('');
  const [lookingFor, setLookingFor] = useState('');
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const supabaseReady = isSupabaseConfigured();

  useEffect(() => {
    if (isRecoveryMode) {
      setMode('reset');
      setError('');
      setSuccessMessage('Enter a new password to finish resetting your account.');
    }
  }, [isRecoveryMode]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');

    if (!supabaseReady || !supabase) {
      setError('Cloud authentication is not configured yet. Set valid VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY environment variables and redeploy.');
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();

    if (mode === 'forgot') {
      if (!cleanEmail) {
        setError('Please enter your account email address.');
        return;
      }
      setIsLoading(true);
      try {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: `${window.location.origin}/login`
        });
        if (resetError) {
          setError(resetError.message);
        } else {
          setSuccessMessage('Password reset email sent. Check your inbox and open the link to set a new password.');
        }
      } catch (err) {
        setError(err.message || 'Unable to send password reset email.');
      } finally {
        setIsLoading(false);
      }
      return;
    }

    if (mode === 'reset') {
      if (!password || password.length < 6) {
        setError('Password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
      setIsLoading(true);
      try {
        const { error: updateError } = await supabase.auth.updateUser({ password });
        if (updateError) {
          setError(updateError.message);
        } else {
          setSuccessMessage('Password updated successfully! You can now continue using RExchange.');
          setPassword('');
          setConfirmPassword('');
          if (onRecoveryComplete) {
            onRecoveryComplete();
          } else {
            setMode('login');
          }
        }
      } catch (err) {
        setError(err.message || 'Unable to update password.');
      } finally {
        setIsLoading(false);
      }
      return;
    }

    if (!cleanEmail || !password || (mode === 'signup' && !cleanName)) {
      setError('Please fill in all required fields.');
      return;
    }

    if (mode === 'signup' && password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setIsLoading(true);

    try {
      if (mode === 'signup') {
        const avatarUrl = `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(cleanName)}&backgroundColor=D97757`;
        const { data, error: authError } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/login`,
            data: {
              full_name: cleanName,
              offers: offers.trim(),
              looking_for: lookingFor.trim(),
              avatar_url: avatarUrl
            }
          }
        });

        if (authError) {
          setError(authError.message);
          return;
        }

        if (data?.user && !data?.session) {
          setSuccessMessage('Account created! Please check your email inbox to confirm your address before signing in.');
          setMode('login');
          setPassword('');
          return;
        }

        if (data?.user && data?.session) {
          const userObj = {
            id: data.user.id,
            email: data.user.email,
            name: cleanName,
            avatar: avatarUrl,
            offers: offers.trim(),
            lookingFor: lookingFor.trim(),
            department: '',
            year: ''
          };
          onLogin(userObj);
          return;
        }

        setError('Unable to complete signup. Please verify your email and try again.');
        return;
      }

      // Sign In via Supabase Auth
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password
      });

      if (authError) {
        if (authError.message?.toLowerCase().includes('email not confirmed')) {
          setError('Please confirm your email address from the link in your inbox before signing in.');
        } else {
          setError(authError.message || 'Invalid email or password.');
        }
        return;
      }

      let userProfile = null;
      const { data: profileData } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', data.user.id)
        .maybeSingle();
      userProfile = profileData;

      const userObj = {
        id: data.user.id,
        email: data.user.email,
        name: userProfile?.full_name || data.user.user_metadata?.full_name || cleanEmail.split('@')[0],
        avatar: userProfile?.avatar_url || data.user.user_metadata?.avatar_url || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(data.user.id)}&backgroundColor=D97757`,
        offers: userProfile?.offers || data.user.user_metadata?.offers || '',
        lookingFor: userProfile?.looking_for || data.user.user_metadata?.looking_for || '',
        department: userProfile?.department || '',
        year: userProfile?.year || ''
      };

      onLogin(userObj);
    } catch (err) {
      setError(err.message || 'Network error while contacting authentication server. Please verify your Supabase configuration.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12 sm:py-16 animate-fade-in text-left">
      <div className="glass-panel p-7 sm:p-8 rounded-3xl border border-warm-border shadow-premium">
        {/* Brand Header */}
        <div className="flex flex-col items-center gap-2 mb-6 text-center">
          <div className="p-3 bg-gradient-to-br from-terracotta to-warm-amber rounded-2xl flex items-center justify-center shadow-md shadow-terracotta/25">
            <RefreshCw className="w-6 h-6 text-white" />
          </div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-charcoal">
            {mode === 'forgot' ? 'Reset Password' : mode === 'reset' ? 'Set New Password' : 'Welcome to RExchange'}
          </h1>
          <p className="text-muted-gray text-xs sm:text-sm font-sans font-normal">
            {mode === 'forgot'
              ? 'We will email you a secure password recovery link.'
              : mode === 'reset'
                ? 'Choose a new password for your account.'
                : 'The campus resource exchange platform.'}
          </p>

          {/* Auth Status Indicator */}
          <div className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold tracking-wide border">
            {supabaseReady ? (
              <span className="text-emerald-700 bg-emerald-50 border-emerald-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                Supabase Auth Connected
              </span>
            ) : (
              <span className="text-amber-800 bg-amber-50 border-amber-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                Supabase Not Configured
              </span>
            )}
          </div>
        </div>

        {(mode === 'login' || mode === 'signup') && (
          <div className="flex bg-warm-beige/50 p-1.5 rounded-2xl mb-6 border border-warm-border/60">
            <button
              type="button"
              onClick={() => { setMode('login'); setError(''); setSuccessMessage(''); }}
              className={`flex-1 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                mode === 'login' ? 'bg-white text-charcoal shadow-sm' : 'text-muted-gray hover:text-charcoal'
              }`}
            >
              Log In
            </button>
            <button
              type="button"
              onClick={() => { setMode('signup'); setError(''); setSuccessMessage(''); }}
              className={`flex-1 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                mode === 'signup' ? 'bg-white text-charcoal shadow-sm' : 'text-muted-gray hover:text-charcoal'
              }`}
            >
              Create Account
            </button>
          </div>
        )}

        {error && (
          <div className="mb-4 p-3 bg-rose-500/10 border border-rose-500/20 text-rose-700 rounded-xl text-xs font-semibold text-left">
            {error}
          </div>
        )}

        {successMessage && (
          <div className="mb-4 p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-800 rounded-xl text-xs font-semibold text-left">
            {successMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 text-left">
          {mode === 'signup' && (
            <div>
              <label className="block text-xs font-bold text-charcoal uppercase tracking-wider mb-1.5">
                Full Name <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-muted-gray absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Your full name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full pl-9 pr-4 py-2.5 bg-warm-surface border border-warm-border rounded-xl text-charcoal text-sm placeholder-muted-gray focus:outline-none focus:border-terracotta/80 focus:ring-1 focus:ring-terracotta/80 transition-all font-sans"
                  required
                />
              </div>
            </div>
          )}

          {mode !== 'reset' && (
            <div>
              <label className="block text-xs font-bold text-charcoal uppercase tracking-wider mb-1.5">
                Email <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-muted-gray absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  placeholder="you@campus.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-9 pr-4 py-2.5 bg-warm-surface border border-warm-border rounded-xl text-charcoal text-sm placeholder-muted-gray focus:outline-none focus:border-terracotta/80 focus:ring-1 focus:ring-terracotta/80 transition-all font-sans"
                  required
                />
              </div>
            </div>
          )}

          {mode !== 'forgot' && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-charcoal uppercase tracking-wider">
                  {mode === 'reset' ? 'New Password' : 'Password'} <span className="text-rose-500">*</span>
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => { setMode('forgot'); setError(''); setSuccessMessage(''); }}
                    className="text-[11px] font-semibold text-terracotta hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-muted-gray absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  placeholder="••••••••"
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-9 pr-4 py-2.5 bg-warm-surface border border-warm-border rounded-xl text-charcoal text-sm placeholder-muted-gray focus:outline-none focus:border-terracotta/80 focus:ring-1 focus:ring-terracotta/80 transition-all font-sans"
                  required
                />
              </div>
            </div>
          )}

          {mode === 'reset' && (
            <div>
              <label className="block text-xs font-bold text-charcoal uppercase tracking-wider mb-1.5">
                Confirm New Password <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-muted-gray absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  placeholder="••••••••"
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full pl-9 pr-4 py-2.5 bg-warm-surface border border-warm-border rounded-xl text-charcoal text-sm placeholder-muted-gray focus:outline-none focus:border-terracotta/80 focus:ring-1 focus:ring-terracotta/80 transition-all font-sans"
                  required
                />
              </div>
            </div>
          )}

          {mode === 'signup' && (
            <div className="border-t border-warm-border/50 my-1 pt-4">
              <div className="flex items-center gap-1 mb-2 text-terracotta">
                <Sparkles className="w-3.5 h-3.5" />
                <span className="text-[10px] font-bold uppercase tracking-wider">Match Preferences (Optional)</span>
              </div>

              <div className="flex flex-col gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-muted-gray uppercase tracking-wider mb-1">
                    What can you offer?
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Engineering Maths textbook, Python notes"
                    value={offers}
                    onChange={(e) => setOffers(e.target.value)}
                    className="w-full px-3 py-2 bg-warm-surface border border-warm-border rounded-xl text-charcoal text-xs placeholder-muted-gray focus:outline-none focus:border-terracotta/80 focus:ring-1 focus:ring-terracotta/80 transition-all font-sans"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-muted-gray uppercase tracking-wider mb-1">
                    What are you looking for?
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Arduino kit, Figma feedback"
                    value={lookingFor}
                    onChange={(e) => setLookingFor(e.target.value)}
                    className="w-full px-3 py-2 bg-warm-surface border border-warm-border rounded-xl text-charcoal text-xs placeholder-muted-gray focus:outline-none focus:border-terracotta/80 focus:ring-1 focus:ring-terracotta/80 transition-all font-sans"
                  />
                </div>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full mt-2 py-3 bg-terracotta hover:bg-terracotta/90 text-white font-bold rounded-xl shadow-md shadow-terracotta/20 transition-all hover:scale-[1.01] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {isLoading ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : mode === 'signup' ? (
              <>
                <UserPlus className="w-4 h-4" />
                Create Account
              </>
            ) : mode === 'forgot' ? (
              <>
                <Mail className="w-4 h-4" />
                Send Reset Link
              </>
            ) : mode === 'reset' ? (
              <>
                <KeyRound className="w-4 h-4" />
                Update Password
              </>
            ) : (
              <>
                <LogIn className="w-4 h-4" />
                Sign In
              </>
            )}
          </button>

          {(mode === 'forgot' || mode === 'reset') && (
            <button
              type="button"
              onClick={() => { setMode('login'); setError(''); setSuccessMessage(''); }}
              className="w-full py-2 text-xs font-semibold text-muted-gray hover:text-charcoal flex items-center justify-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Sign In
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
