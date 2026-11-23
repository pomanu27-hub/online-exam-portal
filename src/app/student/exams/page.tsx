'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthContext';
import {
  BookOpen,
  Clock,
  CheckCircle2,
  AlertCircle,
  FileText,
  Play,
  RotateCcw,
  Award,
  Layers,
  ArrowRight,
} from 'lucide-react';

interface StudentExamItem {
  id: string;
  title: string;
  description: string | null;
  durationMinutes: number;
  mcqMarks: number;
  negativeMarks: number;
  cqTotalMarks: number;
  totalMcq: number;
  totalCq: number;
  createdAt: string;
  submission: {
    id: string;
    status: 'IN_PROGRESS' | 'SUBMITTED' | 'GRADED';
    startedAt: string;
    submittedAt: string | null;
    mcqScore: number | null;
    cqScore: number | null;
    totalScore: number | null;
  } | null;
}

export default function StudentExamsPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [exams, setExams] = useState<StudentExamItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchExams = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/student/exams');
      if (res.status === 401) {
        router.push('/login');
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load exams');
      setExams(data.exams || []);
    } catch (err: any) {
      setError(err.message || 'Error loading exams');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading) {
      if (!user) {
        router.push('/login');
        return;
      }
      fetchExams();
    }
  }, [user, authLoading]);

  if (authLoading || loading) {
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
          Available Exams (পরীক্ষাসমূহ)
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Welcome back, {user?.name}! Choose an exam to participate or view your results.
        </p>
      </div>

      {error && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-sm text-red-600 dark:text-red-400">
          {error}
        </div>
      )}

      {exams.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8">
          <BookOpen className="w-12 h-12 text-slate-400 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-slate-800 dark:text-slate-200">
            No exams published yet
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Exams will appear here once published by the teacher.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {exams.map((exam) => {
            const sub = exam.submission;
            const isFinished = sub?.status === 'SUBMITTED' || sub?.status === 'GRADED';
            const isInProgress = sub?.status === 'IN_PROGRESS';

            return (
              <div
                key={exam.id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between shadow-sm hover:border-slate-300 dark:hover:border-slate-700 transition-all"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-xs px-2.5 py-1 rounded-full font-semibold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900 flex items-center gap-1 font-mono">
                      <Clock className="w-3.5 h-3.5" />
                      {exam.durationMinutes} Minutes
                    </span>

                    {isFinished ? (
                      <span className="text-xs px-2.5 py-1 rounded-full font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        Completed
                      </span>
                    ) : isInProgress ? (
                      <span className="text-xs px-2.5 py-1 rounded-full font-semibold bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800 flex items-center gap-1">
                        <RotateCcw className="w-3 h-3 animate-spin" />
                        In Progress
                      </span>
                    ) : (
                      <span className="text-xs px-2.5 py-1 rounded-full font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                        Not Started
                      </span>
                    )}
                  </div>

                  <h3 className="font-bold text-lg text-slate-900 dark:text-white leading-snug">
                    {exam.title}
                  </h3>

                  {exam.description && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                      {exam.description}
                    </p>
                  )}

                  <div className="grid grid-cols-2 gap-2 mt-4 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-xs">
                    <div>
                      <span className="text-slate-400 block">MCQs</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {exam.totalMcq} Questions (+{exam.mcqMarks} / -{exam.negativeMarks})
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">CQs</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {exam.totalCq} Questions ({exam.cqTotalMarks} Marks)
                      </span>
                    </div>
                  </div>

                  {/* If completed, show score summary card */}
                  {isFinished && sub && (
                    <div className="mt-4 p-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 flex items-center justify-between">
                      <div>
                        <span className="text-[11px] font-semibold uppercase text-emerald-800 dark:text-emerald-300 block">
                          Your Score
                        </span>
                        <div className="font-extrabold text-lg text-emerald-700 dark:text-emerald-400 font-mono">
                          {sub.totalScore !== null ? sub.totalScore.toFixed(2) : '—'}
                        </div>
                      </div>
                      <div className="text-right text-xs text-slate-500">
                        <div>MCQ: {sub.mcqScore !== null ? sub.mcqScore.toFixed(2) : '—'}</div>
                        <div>
                          CQ:{' '}
                          {sub.cqScore !== null ? (
                            sub.cqScore.toFixed(2)
                          ) : (
                            <span className="text-amber-600">Pending Evaluation</span>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800">
                  {isFinished ? (
                    <Link
                      href={`/student/exams/${exam.id}/result`}
                      className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded-xl text-xs transition-colors flex items-center justify-center gap-1.5 shadow-sm"
                    >
                      <Award className="w-4 h-4" />
                      View Instant Result & Solutions (ফলাফল ও সমাধান)
                    </Link>
                  ) : isInProgress ? (
                    <Link
                      href={`/student/exams/${exam.id}/take`}
                      className="w-full py-2.5 px-4 bg-amber-600 hover:bg-amber-700 text-white font-medium rounded-xl text-xs transition-colors flex items-center justify-center gap-1.5 shadow-sm"
                    >
                      <RotateCcw className="w-4 h-4" />
                      Resume Exam (পরীক্ষা চলমান রাখুন)
                    </Link>
                  ) : (
                    <Link
                      href={`/student/exams/${exam.id}/take`}
                      className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-xl text-xs transition-colors flex items-center justify-center gap-1.5 shadow-md shadow-blue-500/20"
                    >
                      <Play className="w-4 h-4" />
                      Start Exam (পরীক্ষা শুরু করুন)
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
