'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthContext';
import {
  GraduationCap,
  Users,
  FileText,
  Archive,
  CheckCircle2,
  Trash2,
  ExternalLink,
} from 'lucide-react';

export default function AdminClassroomsPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [classrooms, setClassrooms] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchClassrooms = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/admin/classrooms');
      if (res.status === 401 || res.status === 403) {
        router.push('/login');
        return;
      }
      const data = await res.json();
      setClassrooms(data.classrooms || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading) {
      if (!user || user.role !== 'ADMIN') {
        router.push('/login');
        return;
      }
      fetchClassrooms();
    }
  }, [user, authLoading]);

  const handleToggleArchive = async (cls: any) => {
    const nextStatus = cls.status === 'ACTIVE' ? 'ARCHIVED' : 'ACTIVE';
    const res = await fetch(`/api/admin/classrooms/${cls.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      setClassrooms((prev) =>
        prev.map((c) => (c.id === cls.id ? { ...c, status: nextStatus } : c))
      );
    }
  };

  const handleDelete = async (cls: any) => {
    if (!confirm(`Delete classroom "${cls.name}" and all its exams?`)) return;
    const res = await fetch(`/api/admin/classrooms/${cls.id}`, { method: 'DELETE' });
    if (res.ok) {
      setClassrooms((prev) => prev.filter((c) => c.id !== cls.id));
    }
  };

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
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
          All Classrooms (Platform-Wide)
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          View and manage every teacher&apos;s classrooms across the platform
        </p>
      </div>

      {classrooms.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8">
          <GraduationCap className="w-12 h-12 text-slate-400 mx-auto mb-3" />
          <h3 className="text-lg font-bold">No classrooms created yet</h3>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {classrooms.map((cls) => (
            <div
              key={cls.id}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between shadow-sm"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="px-2.5 py-0.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-bold">
                    {cls.subject}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                      cls.status === 'ACTIVE'
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                        : 'bg-slate-100 text-slate-500 dark:bg-slate-800'
                    }`}
                  >
                    {cls.status}
                  </span>
                </div>

                <h3 className="font-bold text-lg text-slate-900 dark:text-white">{cls.name}</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Teacher: <strong>{cls.teacher.name}</strong> ({cls.teacher.email || cls.teacher.username})
                </p>
                <p className="text-xs font-mono text-slate-400 mt-1">
                  Join Code: <strong className="text-slate-700 dark:text-slate-300">{cls.joinCode}</strong>
                </p>

                <div className="grid grid-cols-2 gap-2 mt-4 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-xs">
                  <div className="flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-blue-500" />
                    <span>{cls._count.members} Students</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-indigo-500" />
                    <span>{cls._count.exams} Exams</span>
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <Link
                  href={`/teacher/classrooms/${cls.id}`}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
                >
                  Inspect Classroom <ExternalLink className="w-3.5 h-3.5" />
                </Link>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => handleToggleArchive(cls)}
                    className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs"
                    title={cls.status === 'ACTIVE' ? 'Archive' : 'Activate'}
                  >
                    {cls.status === 'ACTIVE' ? (
                      <Archive className="w-4 h-4" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    )}
                  </button>
                  <button
                    onClick={() => handleDelete(cls)}
                    className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                    title="Delete Classroom"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
