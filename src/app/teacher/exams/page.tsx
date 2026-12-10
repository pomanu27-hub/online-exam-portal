'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthContext';
import {
  Plus,
  FileText,
  Edit,
  Trash2,
  Users,
  Clock,
  GraduationCap,
  CheckCircle2,
  XCircle,
  Calendar,
} from 'lucide-react';

interface TeacherExam {
  id: string;
  title: string;
  description: string | null;
  durationMinutes: number;
  mcqMarks: number;
  negativeMarks: number;
  cqTotalMarks: number;
  status: string;
  startTime: string | null;
  endTime: string | null;
  createdAt: string;
  classroom?: {
    id: string;
    name: string;
    subject: string;
    joinCode: string;
  } | null;
  _count: {
    mcqQuestions: number;
    cqQuestions: number;
    submissions: number;
  };
}

export default function TeacherExamsPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [exams, setExams] = useState<TeacherExam[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filterClassroom, setFilterClassroom] = useState('ALL');

  const fetchExams = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/admin/exams');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load exams');
      setExams(data.exams || []);
    } catch (err: any) {
      setError(err.message || 'Failed to load exams');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading) {
      if (!user || (user.role !== 'TEACHER' && user.role !== 'ADMIN')) {
        router.push('/login');
        return;
      }
      fetchExams();
    }
  }, [user, authLoading, router]);

  const handleTogglePublish = async (exam: TeacherExam) => {
    const nextStatus = exam.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED';
    try {
      const res = await fetch(`/api/admin/exams/${exam.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        setExams((prev) =>
          prev.map((e) => (e.id === exam.id ? { ...e, status: nextStatus } : e))
        );
      }
    } catch {}
  };

  const handleDelete = async (id: string, title: string) => {
    if (!confirm(`Delete exam "${title}" and all its submissions?`)) return;
    try {
      const res = await fetch(`/api/admin/exams/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setExams((prev) => prev.filter((e) => e.id !== id));
      }
    } catch {}
  };

  if (authLoading || loading || !user || (user.role !== 'TEACHER' && user.role !== 'ADMIN')) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  const classroomOptions = Array.from(
    new Map(
      exams
        .filter((e) => e.classroom)
        .map((e) => [e.classroom!.id, e.classroom!])
    ).values()
  );

  const visibleExams =
    filterClassroom === 'ALL'
      ? exams
      : exams.filter((e) => e.classroom?.id === filterClassroom);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            My Examinations
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Manage exams across all of your classrooms
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/teacher/classrooms"
            className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            My Classrooms
          </Link>
          <Link
            href="/teacher/exams/create"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl shadow-md shadow-blue-500/20 text-sm transition-all"
          >
            <Plus className="w-4 h-4" />
            Create Exam
          </Link>
        </div>
      </div>

      {error && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-sm text-red-600 dark:text-red-400">
          {error}
        </div>
      )}

      {classroomOptions.length > 0 && (
        <div className="mb-6 flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase text-slate-500 mr-1">Filter:</span>
          <button
            onClick={() => setFilterClassroom('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              filterClassroom === 'ALL'
                ? 'bg-blue-600 text-white'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            All Classrooms ({exams.length})
          </button>
          {classroomOptions.map((c) => (
            <button
              key={c.id}
              onClick={() => setFilterClassroom(c.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                filterClassroom === c.id
                  ? 'bg-blue-600 text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>
      )}

      {visibleExams.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center">
          <FileText className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-1">
            No examinations yet
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mb-5">
            Create your first classroom examination with MCQ and CQ sections.
          </p>
          <Link
            href="/teacher/exams/create"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl text-sm"
          >
            <Plus className="w-4 h-4" />
            Create Exam
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleExams.map((exam) => (
            <div
              key={exam.id}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                      exam.status === 'PUBLISHED'
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                        : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400'
                    }`}
                  >
                    {exam.status}
                  </span>
                  <span className="text-xs text-slate-400 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {exam.durationMinutes} min
                  </span>
                </div>

                <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">
                  {exam.title}
                </h3>

                {exam.classroom && (
                  <Link
                    href={`/teacher/classrooms/${exam.classroom.id}`}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline mb-3"
                  >
                    <GraduationCap className="w-3.5 h-3.5" />
                    {exam.classroom.name} ({exam.classroom.subject})
                  </Link>
                )}

                <div className="grid grid-cols-3 gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-center text-xs mb-3">
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white">
                      {exam._count.mcqQuestions}
                    </div>
                    <div className="text-slate-400">MCQs</div>
                  </div>
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white">
                      {exam._count.cqQuestions}
                    </div>
                    <div className="text-slate-400">CQs</div>
                  </div>
                  <div>
                    <div className="font-bold text-blue-600 dark:text-blue-400">
                      {exam._count.submissions}
                    </div>
                    <div className="text-slate-400">Subs</div>
                  </div>
                </div>

                {(exam.startTime || exam.endTime) && (
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-start gap-1.5 mb-4">
                    <Calendar className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <div>
                      {exam.startTime && (
                        <div>From: {new Date(exam.startTime).toLocaleString()}</div>
                      )}
                      {exam.endTime && (
                        <div>Until: {new Date(exam.endTime).toLocaleString()}</div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-4 border-t border-slate-100 dark:border-slate-800">
                <Link
                  href={`/teacher/exams/${exam.id}/submissions`}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 hover:bg-blue-100 text-xs font-semibold transition-colors"
                >
                  <Users className="w-3.5 h-3.5" />
                  Submissions ({exam._count.submissions})
                </Link>

                <button
                  onClick={() => handleTogglePublish(exam)}
                  className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold flex items-center gap-1"
                  title={exam.status === 'PUBLISHED' ? 'Unpublish' : 'Publish'}
                >
                  {exam.status === 'PUBLISHED' ? (
                    <XCircle className="w-3.5 h-3.5 text-amber-500" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                  )}
                </button>

                <Link
                  href={`/teacher/exams/${exam.id}/edit`}
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                  title="Edit Exam"
                >
                  <Edit className="w-3.5 h-3.5" />
                </Link>

                <button
                  onClick={() => handleDelete(exam.id, exam.title)}
                  className="p-2 rounded-lg border border-red-200 dark:border-red-900/50 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
                  title="Delete Exam"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
