'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/components/AuthContext';
import {
  BookOpen,
  Lock,
  User as UserIcon,
  ArrowRight,
  ShieldCheck,
  GraduationCap,
  Presentation,
} from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to sign in');
      }

      login(data.user);

      const redirect =
        typeof window !== 'undefined'
          ? new URLSearchParams(window.location.search).get('redirect')
          : null;

      if (redirect && redirect.startsWith('/')) {
        router.push(redirect);
      } else if (data.user.role === 'ADMIN') {
        router.push('/admin');
      } else if (data.user.role === 'TEACHER') {
        router.push('/teacher/classrooms');
      } else {
        router.push('/student/exams');
      }
    } catch (err: any) {
      setError(err.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickLogin = (u: string, p: string) => {
    setIdentifier(u);
    setPassword(p);
  };

  return (
    <div className="flex-1 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 p-8">
        <div className="text-center mb-6">
          <div className="inline-flex w-12 h-12 rounded-xl bg-blue-600 text-white items-center justify-center font-bold shadow-md shadow-blue-500/20 mb-3">
            <BookOpen className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Sign In / প্রবেশ করুন
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Access your classrooms and online examinations
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-sm text-red-600 dark:text-red-400">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-400 mb-1.5">
              Email or Username
            </label>
            <div className="relative">
              <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Enter email or username"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-400 mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-xl shadow-md shadow-blue-500/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {loading ? 'Signing in...' : 'Sign In'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {/* Demo Accounts Quick-Fill */}
        <div className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-800">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2.5 text-center">
            One-Click Demo Accounts
          </p>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => handleQuickLogin('admin', 'admin123')}
              className="p-2 text-left rounded-xl border border-slate-200 dark:border-slate-700 hover:border-blue-500 bg-slate-50 dark:bg-slate-800/60 transition-all text-[11px]"
            >
              <div className="flex items-center gap-1 font-semibold text-slate-800 dark:text-slate-200">
                <ShieldCheck className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                Admin
              </div>
              <div className="text-slate-500 dark:text-slate-400 font-mono mt-0.5 truncate">
                admin
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleQuickLogin('teacher@examportal.local', 'teacher123')}
              className="p-2 text-left rounded-xl border border-slate-200 dark:border-slate-700 hover:border-indigo-500 bg-slate-50 dark:bg-slate-800/60 transition-all text-[11px]"
            >
              <div className="flex items-center gap-1 font-semibold text-slate-800 dark:text-slate-200">
                <Presentation className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                Teacher
              </div>
              <div className="text-slate-500 dark:text-slate-400 font-mono mt-0.5 truncate">
                teacher
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleQuickLogin('student', 'student123')}
              className="p-2 text-left rounded-xl border border-slate-200 dark:border-slate-700 hover:border-emerald-500 bg-slate-50 dark:bg-slate-800/60 transition-all text-[11px]"
            >
              <div className="flex items-center gap-1 font-semibold text-slate-800 dark:text-slate-200">
                <GraduationCap className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                Student
              </div>
              <div className="text-slate-500 dark:text-slate-400 font-mono mt-0.5 truncate">
                student
              </div>
            </button>
          </div>
        </div>

        <div className="mt-6 text-center text-xs text-slate-500 dark:text-slate-400 space-y-1.5">
          <div>
            New student?{' '}
            <Link href="/register" className="text-blue-600 dark:text-blue-400 font-semibold hover:underline">
              Register as Student
            </Link>
          </div>
          <div>
            Are you an instructor?{' '}
            <Link
              href="/register/teacher"
              className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline"
            >
              Register as Teacher
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
