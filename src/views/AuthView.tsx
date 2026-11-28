import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { AlertCircle, Droplet, Eye, EyeOff, RefreshCw } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Field, SegmentedControl } from '../components/bento';
import { ease } from '../lib/motion';

const AuthView = () => {
  const { signInWithEmail, signUpWithEmail, signInWithDemo } = useApp();
  const reduced = useReducedMotion() ?? false;

  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [isLoading, setIsLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState('');
  const [farmName, setFarmName] = useState('');
  const [phone, setPhone] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [lastAction, setLastAction] = useState<'submit' | 'demo' | null>(null);

  const runAuth = async () => {
    setErrorMsg('');
    if (!email.trim() || !password) {
      setErrorMsg('Please enter both email and password.');
      return;
    }

    if (authMode === 'signup') {
      if (!name.trim() || !farmName.trim() || !phone.trim()) {
        setErrorMsg('Please fill in your name, farm name, and phone number.');
        return;
      }
      if (password.length < 6) {
        setErrorMsg('Password must be at least 6 characters.');
        return;
      }
    }

    setLastAction('submit');
    setIsLoading(true);
    try {
      if (authMode === 'signin') {
        await signInWithEmail(email.trim(), password);
      } else {
        await signUpWithEmail(email.trim(), password, {
          name: name.trim(),
          farmName: farmName.trim(),
          phone: phone.trim(),
        });
      }
    } catch (err: any) {
      const msg =
        err?.message?.includes('Failed to fetch') || err?.name === 'TypeError'
          ? 'Could not connect to the server. Check your connection and try again.'
          : err?.message || `Failed to ${authMode === 'signin' ? 'sign in' : 'create account'}.`;
      setErrorMsg(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const runDemo = async () => {
    setErrorMsg('');
    setLastAction('demo');
    setIsLoading(true);
    try {
      await signInWithDemo();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not start demo farm right now.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runAuth();
  };

  const handleRetry = () => {
    if (lastAction === 'demo') runDemo();
    else runAuth();
  };

  return (
    <div className="min-h-[100dvh] w-full bg-canvas md:py-8 md:px-6 flex flex-col items-center justify-center">
      <div className="w-full max-w-md min-h-[100dvh] md:min-h-[780px] bg-forest flex flex-col relative overflow-hidden md:rounded-[36px] md:border md:border-line md:shadow-bento-nav">
        {/* Forest Top Brand Area */}
        <div className="relative px-6 pt-safe pb-8 pt-10 text-center overflow-hidden shrink-0">
          {/* Two darker green decorative circles */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 -right-16 w-56 h-56 rounded-full bg-[#0E3524]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-16 -left-16 w-48 h-48 rounded-full bg-[#0E3524]"
          />

          <div className="relative z-10 flex flex-col items-center">
            {/* Butter rounded-square logo tile with floating droplet & ripple */}
            <div className="relative mb-5">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-[20px] border-2 border-butter/50 bento-ripple"
              />
              <div className="w-16 h-16 rounded-[20px] bg-butter text-ink flex items-center justify-center relative z-10">
                <Droplet size={28} strokeWidth={2.4} className="bento-float" />
              </div>
            </div>

            <h1 className="font-serif text-[40px] font-bold tracking-[-0.03em] text-white leading-none">
              DairyFlow
            </h1>
            <p className="text-[14px] font-semibold text-mint-text mt-2">
              Smart farm management
            </p>
          </div>
        </div>

        {/* White Slide-Up Sheet */}
        <motion.div
          initial={reduced ? { opacity: 1, y: 0 } : { opacity: 0, y: 60 }}
          animate={{ opacity: 1, y: 0 }}
          transition={reduced ? { duration: 0 } : { duration: 0.75, ease }}
          className="relative z-10 flex-1 bg-surface rounded-t-[36px] px-6 pt-6 pb-safe pb-8 flex flex-col justify-between gap-5"
        >
          <div className="space-y-5">
            {/* Server Error Banner with Retry */}
            {errorMsg && (
              <div
                role="alert"
                className="rounded-[20px] bg-clay-soft border border-clay/30 p-3.5 flex items-start justify-between gap-3 text-clay"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <AlertCircle size={18} strokeWidth={2.3} className="shrink-0 mt-0.5" />
                  <p className="text-[13px] font-bold leading-snug">{errorMsg}</p>
                </div>
                {lastAction && (
                  <button
                    type="button"
                    onClick={handleRetry}
                    disabled={isLoading}
                    className="min-h-[36px] px-3 rounded-full bg-clay text-white text-[12px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <RefreshCw size={12} strokeWidth={2.5} />
                    <span>Retry</span>
                  </button>
                )}
              </div>
            )}

            {/* Sign In / Register Segmented Control */}
            <SegmentedControl
              idPrefix="auth-mode"
              value={authMode}
              onChange={(mode) => {
                setAuthMode(mode);
                setErrorMsg('');
              }}
              options={[
                { value: 'signin', label: 'Sign in' },
                { value: 'signup', label: 'Register' },
              ]}
            />

            <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
              {authMode === 'signup' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <Field
                      label="Your name"
                      type="text"
                      autoComplete="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Anand Shinde"
                      disabled={isLoading}
                    />
                    <Field
                      label="Farm name"
                      type="text"
                      autoComplete="organization"
                      value={farmName}
                      onChange={(e) => setFarmName(e.target.value)}
                      placeholder="Green Pastures"
                      disabled={isLoading}
                    />
                  </div>
                  <Field
                    label="Phone"
                    type="tel"
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    disabled={isLoading}
                  />
                </>
              )}

              <Field
                label="Email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="anand@greenpastures.farm"
                disabled={isLoading}
              />

              <Field
                label="Password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={authMode === 'signin' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                disabled={isLoading}
                trailing={
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="w-11 h-11 rounded-full flex items-center justify-center text-muted hover:text-ink cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff size={18} strokeWidth={2.3} />
                    ) : (
                      <Eye size={18} strokeWidth={2.3} />
                    )}
                  </button>
                }
              />

              <button
                type="submit"
                disabled={isLoading}
                className="w-full min-h-[54px] mt-2 rounded-full bg-clover text-white font-extrabold text-[15px] shadow-bento-cta disabled:opacity-60 cursor-pointer active:scale-[0.98] transition-transform"
              >
                {isLoading
                  ? 'Please wait...'
                  : authMode === 'signin'
                  ? 'Sign in'
                  : 'Create account'}
              </button>
            </form>
          </div>

          {/* Dashed Sage Demo Button */}
          <div className="space-y-3 pt-2">
            <button
              type="button"
              onClick={runDemo}
              disabled={isLoading}
              className="w-full min-h-[52px] rounded-full border-2 border-dashed border-clover/50 bg-sage/45 text-forest font-extrabold text-[14px] cursor-pointer active:scale-[0.98] transition-transform disabled:opacity-60"
            >
              Explore demo farm · instant access
            </button>
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default AuthView;
