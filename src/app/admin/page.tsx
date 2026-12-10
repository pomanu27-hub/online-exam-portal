'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthContext';
import {
  ShieldCheck,
  Users,
  GraduationCap,
  FileText,
  Presentation,
  ArrowRight,
  UserCheck,
} from 'lucide-react';

export default function PlatformAdminDashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [stats, setStats] = useState({
    totalUsers: 0,
    teachers: 0,
    students: 0,
    suspended: 0,
    classrooms: 0,
    exams: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authLoading) {
      if (!user || user.role !== 'ADMIN') {
        router.push('/login');
        return;
      }
      Promise.all([
        fetch('/api/admin/users').then((r) => r.json()),
        fetch('/api/admin/classrooms').then((r) => r.json()),
        fetch('/api/admin/exams').then((r) => r.json()),
      ])
        .then(([uData, cData, eData]) => {
          const users = uData.users || [];
          const classrooms = cData.classrooms || [];
          const exams = eData.exams || [];
          setStats({
            totalUsers: users.length,
            teachers: users.filter((u: any) => u.role === 'TEACHER').length,
            students: users.filter((u: any) => u.role === 'STUDENT').length,
            suspended: users.filter((u: any) => u.status === 'SUSPENDED').length,
            classrooms: classrooms.length,
            exams: exams.length,
          });
        })
        .finally(() => setLoading(false));
    }
  }, [user, authLoading]);

  if (authLoading || loading || !user || user.role !== 'ADMIN') {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
      <div className="mb-8">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-xs font-bold mb-2">
          <ShieldCheck className="w-4 h-4" />
          Platform Administration
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
          Platform Admin Console
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Monitor and manage all teachers, students, classrooms, and examinations across the platform
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
          <span className="text-xs font-semibold uppercase text-slate-400">Total Users</span>
          <div className="text-3xl font-black font-mono text-slate-900 dark:text-white mt-1">
            {stats.totalUsers}
          </div>
          <span className="text-xs text-red-500 mt-1 block">
            {stats.suspended} suspended
          </span>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
          <span className="text-xs font-semibold uppercase text-slate-400">Teachers</span>
          <div className="text-3xl font-black font-mono text-indigo-600 dark:text-indigo-400 mt-1">
            {stats.teachers}
          </div>
          <span className="text-xs text-slate-400 mt-1 block">Independent instructors</span>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
          <span className="text-xs font-semibold uppercase text-slate-400">Students</span>
          <div className="text-3xl font-black font-mono text-emerald-600 dark:text-emerald-400 mt-1">
            {stats.students}
          </div>
          <span className="text-xs text-slate-400 mt-1 block">Registered learners</span>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
          <span className="text-xs font-semibold uppercase text-slate-400">Classrooms</span>
          <div className="text-3xl font-black font-mono text-blue-600 dark:text-blue-400 mt-1">
            {stats.classrooms}
          </div>
          <span className="text-xs text-slate-400 mt-1 block">Active & archived</span>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
          <span className="text-xs font-semibold uppercase text-slate-400">Examinations</span>
          <div className="text-3xl font-black font-mono text-amber-600 dark:text-amber-400 mt-1">
            {stats.exams}
          </div>
          <span className="text-xs text-slate-400 mt-1 block">Across all classrooms</span>
        </div>
      </div>

      {/* Navigation Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Link
          href="/admin/users"
          className="group bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 hover:border-blue-500 transition-all shadow-sm"
        >
          <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-4">
            <Users className="w-6 h-6" />
          </div>
          <h3 className="font-bold text-lg text-slate-900 dark:text-white flex items-center justify-between">
            Manage Users
            <ArrowRight className="w-4 h-4 text-slate-400 group-hover:translate-x-1 transition-transform" />
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            View all teachers and students, inspect profiles, and suspend or activate accounts.
          </p>
        </Link>

        <Link
          href="/admin/classrooms"
          className="group bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 hover:border-indigo-500 transition-all shadow-sm"
        >
          <div className="w-12 h-12 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-4">
            <GraduationCap className="w-6 h-6" />
          </div>
          <h3 className="font-bold text-lg text-slate-900 dark:text-white flex items-center justify-between">
            All Classrooms
            <ArrowRight className="w-4 h-4 text-slate-400 group-hover:translate-x-1 transition-transform" />
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Browse every teacher&apos;s classrooms, member counts, codes, and archive/disable access.
          </p>
        </Link>

        <Link
          href="/admin/exams"
          className="group bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 hover:border-emerald-500 transition-all shadow-sm"
        >
          <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-4">
            <FileText className="w-6 h-6" />
          </div>
          <h3 className="font-bold text-lg text-slate-900 dark:text-white flex items-center justify-between">
            All Examinations
            <ArrowRight className="w-4 h-4 text-slate-400 group-hover:translate-x-1 transition-transform" />
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Inspect all examinations across the platform, view submissions, and manage content.
          </p>
        </Link>
      </div>
    </div>
  );
}
