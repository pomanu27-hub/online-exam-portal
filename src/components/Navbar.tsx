'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from './AuthContext';
import { useTheme } from './ThemeProvider';
import {
  Sun,
  Moon,
  LogOut,
  BookOpen,
  PlusCircle,
  Users,
  FileText,
  GraduationCap,
  ShieldCheck,
  LayoutDashboard,
  Image as ImageIcon,
} from 'lucide-react';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const pathname = usePathname();

  if (pathname?.includes('/take')) {
    return null;
  }

  const adminLinks = [
    { href: '/admin', label: 'Platform Console', icon: ShieldCheck },
    { href: '/admin/users', label: 'Users', icon: Users },
    { href: '/admin/classrooms', label: 'Classrooms', icon: GraduationCap },
    { href: '/admin/exams', label: 'All Exams', icon: FileText },
    { href: '/teacher/banners', label: 'Homepage Banners', icon: ImageIcon },
  ];

  const teacherLinks = [
    { href: '/teacher/classrooms', label: 'My Classrooms', icon: GraduationCap },
    { href: '/teacher/exams', label: 'My Exams', icon: FileText },
    { href: '/teacher/exams/create', label: 'Create Exam', icon: PlusCircle },
    { href: '/teacher/banners', label: 'Homepage Banners', icon: ImageIcon },
  ];

  const studentLinks = [
    { href: '/student/exams', label: 'My Classrooms & Exams', icon: LayoutDashboard },
  ];

  const navLinks =
    user?.role === 'ADMIN'
      ? adminLinks
      : user?.role === 'TEACHER'
      ? teacherLinks
      : user?.role === 'STUDENT'
      ? studentLinks
      : [];

  const isActive = (href: string) => {
    if (href === '/admin') return pathname === '/admin';
    if (href === '/teacher/classrooms') {
      return pathname === '/teacher/classrooms' || pathname?.startsWith('/teacher/classrooms/');
    }
    if (href === '/teacher/exams') {
      return (
        pathname === '/teacher/exams' ||
        (pathname?.startsWith('/teacher/exams/') && pathname !== '/teacher/exams/create')
      );
    }
    return pathname === href || pathname?.startsWith(href + '/');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand / Logo */}
        <div className="flex items-center gap-5 min-w-0">
          <Link href="/" className="flex items-center gap-2.5 group shrink-0">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold text-xl shadow-md shadow-blue-500/20 group-hover:scale-105 transition-transform">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <span className="font-extrabold text-lg tracking-tight text-slate-900 dark:text-white block leading-none">
                ExamPortal
              </span>
              <span className="text-xs text-blue-600 dark:text-blue-400 font-medium">
                পরীক্ষা পোর্টাল
              </span>
            </div>
          </Link>

          {/* Navigation links */}
          {user && (
            <nav className="hidden lg:flex items-center gap-1 text-sm font-medium">
              {navLinks.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                      isActive(item.href)
                        ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400 font-semibold'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          )}
        </div>

        {/* Right side: User info, Dark Mode, Logout */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={toggleTheme}
            aria-label="Toggle dark mode"
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-slate-700" />
            )}
          </button>

          {user ? (
            <div className="flex items-center gap-3">
              <div className="hidden sm:flex flex-col items-end">
                <span className="text-sm font-semibold text-slate-800 dark:text-slate-200 leading-tight">
                  {user.name}
                </span>
                <span className="text-xs px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-mono">
                  {user.role === 'ADMIN'
                    ? 'Platform Admin'
                    : user.role === 'TEACHER'
                    ? 'Teacher'
                    : 'Student'}
                </span>
              </div>
              <button
                onClick={logout}
                title="Log out"
                className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="px-3 py-1.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
              >
                Sign In
              </Link>
              <Link
                href="/register"
                className="px-3 py-1.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition-colors"
              >
                Register
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Navigation */}
      {user && (
        <div className="lg:hidden border-t border-slate-100 dark:border-slate-800 px-4 py-2 flex items-center gap-2 overflow-x-auto text-xs font-medium">
          {navLinks.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`px-3 py-1.5 rounded-lg flex items-center gap-1 whitespace-nowrap ${
                  isActive(item.href)
                    ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400 font-semibold'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </Link>
            );
          })}
        </div>
      )}
    </header>
  );
}
