'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthContext';
import {
  ArrowLeft,
  Bell,
  FileText,
  Clock,
  Play,
  Eye,
  Calendar,
  Award,
  AlertCircle,
  UserCheck,
} from 'lucide-react';

export default function StudentClassroomDetailPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const params = useParams();
  const classroomId = params?.id as string;

  const [classroom, setClassroom] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!authLoading) {
      if (!user || user.role !== 'STUDENT') {
        router.push('/login');
        return;
      }

      async function load() {
        try {
          setLoading(true);
          const res = await fetch(`/api/student/classrooms/${classroomId}`);
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Access denied');
          setClassroom(data.classroom);
        } catch (err: any) {
          setError(err.message || 'Failed to load classroom');
        } finally {
          setLoading(false);
        }
      }

      if (classroomId) load();
    }
  }, [user, authLoading, classroomId, router]);

  if (authLoading || loading || !user || user.role !== 'STUDENT') {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  if (error || !classroom) {
    return (
      <div className="max-w-xl mx-auto p-8 text-center">
        <AlertCircle className="w-10 h-10 text-red-500 mx-auto mb-3" />
        <p className="text-red-600 dark:text-red-400 font-semibold mb-4">
          {error || 'You do not have access to this classroom.'}
        </p>
        <Link
          href="/student/exams"
          className="text-sm font-semibold text-blue-600 hover:underline"
        >
          Back to Student Dashboard
        </Link>
      </div>
    );
  }

  const exams = classroom.exams || [];
  const announcements = classroom.announcements || [];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
      <Link
        href="/student/exams"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 mb-4"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to My Classrooms
      </Link>

      {/* Classroom Header Banner */}
      <div className="relative rounded-2xl overflow-hidden mb-8 shadow-md border border-slate-200 dark:border-slate-800">
        <div className="h-44 relative">
          {classroom.imageUrl ? (
            <img
              src={classroom.imageUrl}
              alt={classroom.name}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-blue-600 via-indigo-700 to-violet-700" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/15 p-6 flex flex-col justify-end">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-sm text-white text-xs font-semibold">
                {classroom.subject}
              </span>
              {classroom.grade && (
                <span className="px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-sm text-white text-xs">
                  {classroom.grade}
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
              {classroom.name}
            </h1>
            <div className="flex items-center gap-2 text-xs text-white/85 mt-1">
              <UserCheck className="w-3.5 h-3.5" />
              <span>Teacher: {classroom.teacher?.name}</span>
              {classroom.institution && <span>• {classroom.institution}</span>}
            </div>
          </div>
        </div>
        {classroom.description && (
          <div className="bg-white dark:bg-slate-900 px-6 py-3.5 text-xs text-slate-600 dark:text-slate-300 border-t border-slate-100 dark:border-slate-800">
            {classroom.description}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Announcements Stream */}
        <div className="lg:col-span-1 space-y-4">
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Bell className="w-5 h-5 text-blue-600" />
            Announcements ({announcements.length})
          </h2>

          {announcements.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 text-xs text-slate-500 text-center">
              No announcements from your teacher yet.
            </div>
          ) : (
            <div className="space-y-3">
              {announcements.map((ann: any) => (
                <div
                  key={ann.id}
                  className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm"
                >
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {ann.title}
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {ann.teacher?.name || classroom.teacher?.name} •{' '}
                    {new Date(ann.createdAt).toLocaleString()}
                  </p>
                  <p className="text-xs text-slate-700 dark:text-slate-300 mt-2.5 whitespace-pre-wrap leading-relaxed">
                    {ann.content}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Examinations List */}
        <div className="lg:col-span-2 space-y-4">
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <FileText className="w-5 h-5 text-indigo-600" />
            Classroom Examinations ({exams.length})
          </h2>

          {exams.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center text-sm text-slate-500">
              No published examinations in this classroom yet.
            </div>
          ) : (
            <div className="space-y-4">
              {exams.map((exam: any) => {
                const sub = exam.submission;
                const isSubmitted = sub && (sub.status === 'SUBMITTED' || sub.status === 'GRADED');
                const inProgress = sub && sub.status === 'IN_PROGRESS';

                return (
                  <div
                    key={exam.id}
                    className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900 dark:text-white">
                          {exam.title}
                        </h3>
                        {isSubmitted && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 text-[11px] font-bold">
                            Completed
                          </span>
                        )}
                        {exam.isUpcoming && !isSubmitted && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400 text-[11px] font-bold">
                            Upcoming
                          </span>
                        )}
                        {exam.isExpired && !isSubmitted && !inProgress && (
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 text-[11px] font-bold">
                            Closed
                          </span>
                        )}
                      </div>

                      {exam.description && (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {exam.description}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {exam.durationMinutes} min
                        </span>
                        <span>• {exam.totalMcq ?? exam._count?.mcqQuestions ?? 0} MCQs</span>
                        <span>
                          • {exam.totalCq ?? exam._count?.cqQuestions ?? 0} CQs ({exam.cqTotalMarks} marks)
                        </span>
                      </div>

                      {(exam.startTime || exam.endTime) && (
                        <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5" />
                          <span>
                            {exam.startTime
                              ? `Starts ${new Date(exam.startTime).toLocaleString()}`
                              : ''}
                            {exam.startTime && exam.endTime ? ' • ' : ''}
                            {exam.endTime
                              ? `Deadline ${new Date(exam.endTime).toLocaleString()}`
                              : ''}
                          </span>
                        </div>
                      )}

                      {isSubmitted && (
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-xs font-semibold text-indigo-700 dark:text-indigo-300 mt-1">
                          <Award className="w-3.5 h-3.5" />
                          Score: {sub.totalScore !== null ? sub.totalScore.toFixed(2) : '—'}
                          {sub.cqScore === null && (exam.totalCq ?? exam._count?.cqQuestions ?? 0) > 0
                            ? ' (CQ pending)'
                            : ''}
                        </div>
                      )}
                    </div>

                    <div className="shrink-0">
                      {isSubmitted ? (
                        <Link
                          href={`/student/exams/${exam.id}/result`}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          View Result
                        </Link>
                      ) : exam.isUpcoming ? (
                        <span className="inline-block px-4 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 text-xs font-bold">
                          Not Started Yet
                        </span>
                      ) : exam.isExpired && !inProgress ? (
                        <span className="inline-block px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 text-xs font-bold">
                          Window Closed
                        </span>
                      ) : (
                        <Link
                          href={`/student/exams/${exam.id}/take`}
                          className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-white text-xs font-bold ${
                            inProgress
                              ? 'bg-amber-600 hover:bg-amber-700'
                              : 'bg-blue-600 hover:bg-blue-700'
                          }`}
                        >
                          <Play className="w-3.5 h-3.5" />
                          {inProgress ? 'Resume Exam' : 'Start Exam'}
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
