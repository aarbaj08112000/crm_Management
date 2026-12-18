'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useApp } from '@/context/AppContext';
import { 
  Mail, 
  Lock, 
  Loader2, 
  AlertCircle, 
  ShieldCheck, 
  Eye, 
  EyeOff,
  X,
  Rocket
} from 'lucide-react';
import { cn } from '@/lib/utils';

const loginSchema = z.object({
  email: z.string().min(1, 'Email is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export default function LoginPage() {
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showForgotModal, setShowForgotModal] = useState(false);
  const router = useRouter();
  const { showLoader, showToast, companySettings } = useApp();

  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data) => {
    setLoading(true);
    showLoader(true);
    setServerError(null);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      const result = await response.json();

      if (!response.ok) throw new Error(result.error || 'Invalid credentials');

      showToast('Login successful! Redirecting...', 'success');
      router.push('/');
      router.refresh();
    } catch (err) {
      setServerError(err.message);
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
      showLoader(false);
    }
  };

  const companyName = companySettings?.company_name || 'Code Crafter Infotech';
  const shortBrandName = companyName.replace(/infotech/i, '').trim() || companyName;
  const projectName = 'CRM';

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#f1f5f9] dark:bg-slate-950">
      <div className="w-full max-w-5xl bg-white dark:bg-slate-900 rounded-2xl shadow-xl overflow-hidden grid grid-cols-1 md:grid-cols-2 border border-slate-200/80 dark:border-slate-800 animate-in fade-in zoom-in-95 duration-500">
        {/* Left Side: Office Image + Dynamic Company Branding */}
        <div
          className="relative min-h-[360px] md:min-h-[600px] bg-cover bg-center flex flex-col justify-between p-8 text-white"
          style={{ backgroundImage: "url('/images/login-bg.jpg')" }}
        >
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-slate-950/50" />

          <div className="relative -top-3 z-10 flex items-center gap-3.5 select-none">
            <div className="flex items-center justify-center w-[46px] h-[46px] rounded-[14px] bg-gradient-to-br from-pink-500 via-purple-500 to-indigo-600 p-[1.5px] shadow-[0_0_20px_rgba(217,70,239,0.25)] shrink-0">
              <div className="flex items-center justify-center w-full h-full bg-[#0B1120] rounded-[12.5px]">
                <img src="/logo.png" alt="Company Logo" className="w-7 h-7 object-contain" />
              </div>
            </div>
            <div className="flex flex-col items-start justify-center gap-1 mt-0.5">
              <div className="flex items-center gap-2">
                <span className="text-[20px] font-bold text-white tracking-tight leading-none">
                  {shortBrandName}
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-400 bg-blue-900/30 border border-blue-700/50 px-1.5 py-0.5 rounded leading-none shrink-0">
                  CRM
                </span>
              </div>
              <p className="text-[11px] font-medium text-slate-300 tracking-wide">
                Customer Relationship Management
              </p>
            </div>
          </div>

          <div className="relative z-10 space-y-1.5">
            <h2 className="text-2xl font-bold tracking-tight text-white">Welcome Back</h2>
            <p className="text-xs text-slate-200/90 leading-relaxed max-w-xs">
              Access your {companyName} {projectName} workspace and manage enquiries seamlessly.
            </p>
          </div>
        </div>

        {/* Right Side: Sign In Form */}
        <div className="p-8 md:p-12 flex flex-col justify-center bg-white dark:bg-slate-900">
          <div className="flex flex-col items-center text-center mb-6">
            <div className="w-10 h-10 rounded-full bg-violet-100 dark:bg-violet-900/40 text-violet-600 dark:text-violet-400 flex items-center justify-center mb-3">
              <Rocket className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">Welcome Back</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Sign in to continue to {companyName} {projectName}
            </p>
          </div>

          {serverError && (
            <div className="mb-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 px-3.5 py-2.5 rounded-xl flex items-center gap-2.5 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{serverError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Email
              </label>
              <input
                {...register('email')}
                className={cn(
                  "w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-lg text-sm focus:ring-2 focus:ring-violet-500/20 focus:border-violet-500 outline-none transition-all placeholder:text-slate-400",
                  errors.email && "border-rose-400 focus:border-rose-500"
                )}
                placeholder="Enter your email"
              />
              {errors.email && <p className="text-xs text-rose-500 mt-1">{errors.email.message}</p>}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  {...register('password')}
                  className={cn(
                    "w-full px-3.5 pr-10 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-lg text-sm focus:ring-2 focus:ring-violet-500/20 focus:border-violet-500 outline-none transition-all placeholder:text-slate-400",
                    errors.password && "border-rose-400 focus:border-rose-500"
                  )}
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {errors.password && <p className="text-xs text-rose-500 mt-1">{errors.password.message}</p>}
            </div>

            <div className="flex items-center justify-between text-xs pt-0.5">
              <label className="flex items-center gap-2 text-slate-500 dark:text-slate-400 cursor-pointer select-none">
                <input type="checkbox" className="rounded border-slate-300 text-violet-600 focus:ring-violet-500" />
                <span>Remember me</span>
              </label>
              <button
                type="button"
                onClick={() => setShowForgotModal(true)}
                className="font-semibold text-violet-600 hover:text-violet-700 dark:text-violet-400 cursor-pointer"
              >
                Forgot Password?
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold rounded-full shadow-sm transition-all flex items-center justify-center gap-2 disabled:opacity-70 cursor-pointer mt-2"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Sign In"}
            </button>
          </form>

          <p className="text-[11px] text-slate-400 text-center mt-6">
            Authorized Personnel Only · <span className="font-semibold text-violet-600 dark:text-violet-400">{companyName}</span>
          </p>
        </div>
      </div>

      {/* Forgot Password Modal */}
      {showForgotModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-300">
          <div className="w-full max-w-sm bg-slate-900 border border-white/10 rounded-3xl shadow-2xl p-8 relative animate-in zoom-in duration-300">
            <button 
              onClick={() => setShowForgotModal(false)}
              className="absolute right-4 top-4 text-slate-500 hover:text-white transition-colors"
            >
              <X className="w-6 h-6" />
            </button>
            <div className="space-y-4 text-center">
              <div className="w-16 h-16 bg-blue-600/10 text-blue-500 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Lock className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold text-white">Reset Password</h3>
              <p className="text-sm text-slate-400">
                Please contact the system administrator to reset your password or recover your account.
              </p>
              <div className="pt-4">
                <p className="text-[10px] font-black text-blue-500 uppercase tracking-widest mb-1">Support Email</p>
                <p className="text-white font-medium">codecrafter.help@gmail.com</p>
              </div>
              <button
                onClick={() => setShowForgotModal(false)}
                className="w-full py-3 bg-slate-800 text-white font-bold rounded-xl hover:bg-slate-700 transition-all mt-4"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
