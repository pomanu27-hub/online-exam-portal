'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthContext';
import {
  PlusCircle,
  Clock,
  FileText,
  Users,
  Edit3,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Eye,
  FileSpreadsheet,
} from 'lucide-react';

interface ExamItem {
  id: string;
  title: string;
  description: string | null;
  durationMinutes: number;
  mcqMarks: number;
  negativeMarks: number;
  cqTotalMarks: number;
  status: 'DRAFT' | 'PUBLISHED';
  createdAt: string;
  _count: {
    mcqQuestions: number;
    cqQuestions: number;
    submissions: number;
  };
}

export default function AdminExamsPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [exams, setExams] = useState<ExamItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchExams = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/admin/exams');
      if (res.status === 401 || res.status === 403) {
        router.push('/login');
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to fetch exams');
      setExams(data.exams || []);
    } catch (err: any) {
      setError(err.message || 'Error fetching exams');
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
      fetchExams();
    }
  }, [user, authLoading]);

  const handleDelete = async (id: string, title: string) => {
    if (!confirm(`Are you sure you want to delete exam "${title}"? This will delete all questions and student submissions.`)) {
      return;
    }

    try {
      const res = await fetch(`/api/admin/exams/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to delete exam');
      }
      setExams((prev) => prev.filter((e) => e.id !== id));
    } catch (err: any) {
      alert(err.message || 'Error deleting exam');
    }
  };

  if (authLoading || loading) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            Exams Management (পরীক্ষা ব্যবস্থাপনা)
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Create, edit, publish exams and grade student submissions
          </p>
        </div>

        <Link
          href="/admin/exams/create"
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-xl shadow-md shadow-blue-500/20 transition-all text-sm"
        >
          <PlusCircle className="w-4 h-4" />
          Create New Exam
        </Link>
      </div>

      {error && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-sm text-red-600 dark:text-red-400 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      {exams.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8">
          <div className="w-16 h-16 rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 mx-auto flex items-center justify-center mb-4">
            <FileText className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            No exams created yet
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
            Get started by creating your first exam with question paper and answer key.
          </p>
          <Link
            href="/admin/exams/create"
            className="inline-flex items-center gap-2 mt-6 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-xl text-sm transition-all shadow-md shadow-blue-500/20"
          >
            <PlusCircle className="w-4 h-4" />
            Create Exam
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {exams.map((exam) => (
            <div
              key={exam.id}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between hover:border-slate-300 dark:hover:border-slate-700 transition-all shadow-sm"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
                      exam.status === 'PUBLISHED'
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                        : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400 border border-amber-200 dark:border-amber-800'
                    }`}
                  >
                    {exam.status === 'PUBLISHED' ? (
                      <>
                        <CheckCircle2 className="w-3 h-3" />
                        Published
                      </>
                    ) : (
                      'Draft'
                    )}
                  </span>

                  <span className="text-xs text-slate-400 flex items-center gap-1 font-mono">
                    <Clock className="w-3.5 h-3.5" />
                    {exam.durationMinutes} min
                  </span>
                </div>

                <h3 className="font-bold text-lg text-slate-900 dark:text-white leading-snug">
                  {exam.title}
                </h3>
                {exam.description && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                    {exam.description}
                  </p>
                )}

                <div className="grid grid-cols-3 gap-2 mt-4 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-center text-xs">
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">MCQs</span>
                    <span className="font-bold text-slate-800 dark:text-slate-200">
                      {exam._count.mcqQuestions}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">CQs</span>
                    <span className="font-bold text-slate-800 dark:text-slate-200">
                      {exam._count.cqQuestions}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">Submissions</span>
                    <span className="font-bold text-blue-600 dark:text-blue-400">
                      {exam._count.submissions}
                    </span>
                  </div>
                </div>

                <div className="mt-3 text-xs text-slate-500 dark:text-slate-400 flex justify-between">
                  <span>MCQ Mark: +{exam.mcqMarks}</span>
                  <span>Negative: -{exam.negativeMarks}</span>
                  <span>CQ Total: {exam.cqTotalMarks}</span>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <Link
                  href={`/admin/exams/${exam.id}/submissions`}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 dark:hover:bg-blue-900/60 text-blue-600 dark:text-blue-400 text-xs font-semibold transition-colors"
                >
                  <Users className="w-3.5 h-3.5" />
                  Submissions ({exam._count.submissions})
                </Link>

                <div className="flex items-center gap-1">
                  <Link
                    href={`/admin/exams/${exam.id}/edit`}
                    title="Edit Exam"
                    className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <Edit3 className="w-4 h-4" />
                  </Link>

                  <button
                    onClick={() => handleDelete(exam.id, exam.title)}
                    title="Delete Exam"
                    className="p-1.5 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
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
