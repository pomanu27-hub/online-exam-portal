'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthContext';
import {
  GraduationCap,
  Clock,
  CheckCircle2,
  Play,
  Eye,
  Calendar,
  Award,
  AlertCircle,
  LogIn,
  ArrowRight,
  UserCheck,
  Hourglass,
  FileText,
} from 'lucide-react';

interface StudentClassroom {
  id: string;
  name: string;
  subject: string;
  description: string | null;
  grade: string | null;
  institution: string | null;
  imageUrl: string | null;
  status: string;
  teacherName: string;
  memberCount: number;
  examCount: number;
  upcomingCount: number;
  joinedAt: string;
}

interface StudentExamItem {
  id: string;
  classroomId: string | null;
  classroomName: string;
  subject: string | null;
  teacherName: string;
  title: string;
  description: string | null;
  durationMinutes: number;
  mcqMarks: number;
  negativeMarks: number;
  cqTotalMarks: number;
  totalMcq: number;
  totalCq: number;
  startTime: string | null;
  endTime: string | null;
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

interface CompletedExamItem {
  submissionId: string;
  examId: string;
  title: string;
  classroomId: string | null;
  classroomName: string;
  subject: string | null;
  durationMinutes: number;
  totalMcq: number;
  totalCq: number;
  cqTotalMarks: number;
  status: string;
  mcqScore: number | null;
  cqScore: number | null;
  totalScore: number | null;
  submittedAt: string | null;
}

const COVER_GRADIENTS = [
  'from-blue-600 to-indigo-700',
  'from-emerald-600 to-teal-700',
  'from-violet-600 to-purple-700',
  'from-amber-600 to-orange-700',
];

export default function StudentDashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [classrooms, setClassrooms] = useState<StudentClassroom[]>([]);
  const [pendingClassrooms, setPendingClassrooms] = useState<any[]>([]);
  const [availableExams, setAvailableExams] = useState<StudentExamItem[]>([]);
  const [upcomingExams, setUpcomingExams] = useState<StudentExamItem[]>([]);
  const [completedExams, setCompletedExams] = useState<CompletedExamItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Join Classroom state
  const [joinInput, setJoinInput] = useState('');
  const [joining, setJoining] = useState(false);
  const [joinFeedback, setJoinFeedback] = useState<{
    type: 'success' | 'pending' | 'error';
    text: string;
  } | null>(null);

  const fetchDashboard = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/student/dashboard');
      if (res.status === 401) {
        router.push('/login');
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load dashboard');
      setClassrooms(data.classrooms || []);
      setPendingClassrooms(data.pendingClassrooms || []);
      setAvailableExams(data.availableExams || []);
      setUpcomingExams(data.upcomingExams || []);
      setCompletedExams(data.completedExams || []);
    } catch (err: any) {
      setError(err.message || 'Error loading dashboard');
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
      if (user.role === 'TEACHER') {
        router.push('/teacher/classrooms');
        return;
      }
      if (user.role === 'ADMIN') {
        router.push('/admin');
        return;
      }
      fetchDashboard();
    }
  }, [user, authLoading, router]);

  const handleJoinClassroom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinInput.trim()) return;
    setJoining(true);
    setJoinFeedback(null);

    try {
      const res = await fetch('/api/student/classrooms/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ codeOrToken: joinInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setJoinFeedback({
          type: 'error',
          text: data.error || 'Could not join classroom.',
        });
        return;
      }

      if (data.status === 'PENDING') {
        setJoinFeedback({
          type: 'pending',
          text: data.message || 'Join request sent. Waiting for teacher approval.',
        });
      } else {
        setJoinFeedback({
          type: 'success',
          text: data.message || 'Joined classroom successfully!',
        });
      }
      setJoinInput('');
      await fetchDashboard();
    } catch (err: any) {
      setJoinFeedback({
        type: 'error',
        text: err.message || 'Failed to join classroom.',
      });
    } finally {
      setJoining(false);
    }
  };

  if (authLoading || loading || !user || user.role !== 'STUDENT') {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-10">
      {/* Header & Join Classroom Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-gradient-to-br from-blue-600 via-indigo-700 to-violet-700 rounded-2xl p-6 sm:p-7 text-white shadow-lg flex flex-col justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold mb-3">
              <GraduationCap className="w-3.5 h-3.5" />
              Student Learning Portal
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold">
              Welcome back, {user.name}
            </h1>
            <p className="text-sm text-blue-100 mt-1.5 max-w-xl">
              Join your teachers&apos; classrooms with a class code or invitation link, take scheduled examinations, and track your MCQ &amp; CQ results.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 mt-6 pt-4 border-t border-white/15 text-center sm:text-left">
            <div>
              <div className="text-2xl font-extrabold">{classrooms.length}</div>
              <div className="text-xs text-blue-100">Classrooms</div>
            </div>
            <div>
              <div className="text-2xl font-extrabold">{availableExams.length}</div>
              <div className="text-xs text-blue-100">Available Exams</div>
            </div>
            <div>
              <div className="text-2xl font-extrabold">{completedExams.length}</div>
              <div className="text-xs text-blue-100">Completed</div>
            </div>
          </div>
        </div>

        {/* Join Classroom Card */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm flex flex-col justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <LogIn className="w-5 h-5 text-blue-600" />
              Join Classroom
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Enter a classroom code (e.g. <span className="font-mono font-bold">PHY-2027</span>) or paste an invitation link provided by your teacher.
            </p>

            <form onSubmit={handleJoinClassroom} className="mt-4 space-y-3">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={joinInput}
                  onChange={(e) => setJoinInput(e.target.value)}
                  placeholder="Enter code (e.g. PHY-2027) or /join/ link"
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button
                  type="submit"
                  disabled={joining || !joinInput.trim()}
                  className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl text-sm disabled:opacity-60 shrink-0 transition-colors"
                >
                  {joining ? 'Joining...' : 'Join'}
                </button>
              </div>
            </form>

            {joinFeedback && (
              <div
                className={`mt-3 p-3 rounded-xl text-xs font-medium flex items-center gap-2 border ${
                  joinFeedback.type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300'
                    : joinFeedback.type === 'pending'
                    ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900 text-amber-700 dark:text-amber-300'
                    : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900 text-red-600 dark:text-red-400'
                }`}
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                {joinFeedback.text}
              </div>
            )}
          </div>

          {pendingClassrooms.length > 0 && (
            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
              <div className="text-[11px] font-bold uppercase text-amber-600 dark:text-amber-400 mb-1.5 flex items-center gap-1">
                <Hourglass className="w-3.5 h-3.5" />
                Pending Teacher Approval ({pendingClassrooms.length})
              </div>
              <div className="space-y-1">
                {pendingClassrooms.map((p) => (
                  <div key={p.id} className="text-xs text-slate-600 dark:text-slate-400 flex justify-between">
                    <span className="font-semibold">{p.name}</span>
                    <span>{p.teacherName}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-sm text-red-600 dark:text-red-400">
          {error}
        </div>
      )}

      {/* MY CLASSROOMS */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-blue-600" />
            My Classrooms ({classrooms.length})
          </h2>
        </div>

        {classrooms.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              You have not joined any classrooms yet. Enter a classroom code above (for demo physics classroom, try{' '}
              <button
                type="button"
                onClick={() => setJoinInput('PHY-2027')}
                className="font-mono font-bold text-blue-600 underline"
              >
                PHY-2027
              </button>
              {' '}or{' '}
              <button
                type="button"
                onClick={() => setJoinInput('MAT-2027')}
                className="font-mono font-bold text-blue-600 underline"
              >
                MAT-2027
              </button>
              ).
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {classrooms.map((cls, idx) => (
              <Link
                key={cls.id}
                href={`/student/classrooms/${cls.id}`}
                className="group bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="h-24 relative overflow-hidden">
                    {cls.imageUrl ? (
                      <img src={cls.imageUrl} alt={cls.name} className="w-full h-full object-cover" />
                    ) : (
                      <div className={`w-full h-full bg-gradient-to-br ${COVER_GRADIENTS[idx % COVER_GRADIENTS.length]}`} />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent p-4 flex flex-col justify-end">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-white/90">
                        {cls.subject}
                      </span>
                      <h3 className="text-base font-bold text-white truncate group-hover:underline">
                        {cls.name}
                      </h3>
                    </div>
                  </div>
                  <div className="p-4 text-xs space-y-2">
                    <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-medium">
                      <UserCheck className="w-3.5 h-3.5 text-blue-500" />
                      Teacher: {cls.teacherName}
                    </div>
                    <div className="flex items-center gap-4 text-slate-500 dark:text-slate-400">
                      <span>{cls.examCount} Examination(s)</span>
                      <span>{cls.memberCount} Student(s)</span>
                      {cls.upcomingCount > 0 && (
                        <span className="text-amber-600 dark:text-amber-400 font-semibold">
                          {cls.upcomingCount} Upcoming
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-bold text-blue-600 dark:text-blue-400">
                  <span>Open Classroom Stream &amp; Exams</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* AVAILABLE EXAMINATIONS */}
      <section>
        <h2 className="text-xl font-extrabold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
          <Play className="w-5 h-5 text-emerald-600" />
          Available Examinations ({availableExams.length})
        </h2>

        {availableExams.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500">
            No live examinations available right now across your enrolled classrooms.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {availableExams.map((exam) => {
              const inProgress = exam.submission?.status === 'IN_PROGRESS';
              return (
                <div
                  key={exam.id}
                  className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      {exam.classroomName && (
                        <span className="px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-xs font-semibold">
                          {exam.classroomName}
                        </span>
                      )}
                      <span className="text-xs text-slate-400 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        {exam.durationMinutes} min
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      {exam.title}
                    </h3>
                    {exam.description && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                        {exam.description}
                      </p>
                    )}

                    <div className="mt-3 text-xs text-slate-500 dark:text-slate-400 flex flex-wrap gap-3">
                      <span>{exam.totalMcq} MCQs</span>
                      <span>•</span>
                      <span>{exam.totalCq} CQs ({exam.cqTotalMarks} marks)</span>
                      <span>•</span>
                      <span>Neg: -{exam.negativeMarks}</span>
                    </div>

                    {exam.endTime && (
                      <div className="mt-2 text-[11px] text-amber-600 dark:text-amber-400 flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        Deadline: {new Date(exam.endTime).toLocaleString()}
                      </div>
                    )}
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <Link
                      href={`/student/exams/${exam.id}/take`}
                      className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-bold text-sm text-white transition-colors ${
                        inProgress
                          ? 'bg-amber-600 hover:bg-amber-700'
                          : 'bg-blue-600 hover:bg-blue-700'
                      }`}
                    >
                      <Play className="w-4 h-4" />
                      {inProgress ? 'Resume Examination' : 'Start Examination'}
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* UPCOMING EXAMINATIONS */}
      {upcomingExams.length > 0 && (
        <section>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
            <Calendar className="w-5 h-5 text-amber-500" />
            Upcoming Examinations ({upcomingExams.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {upcomingExams.map((exam) => (
              <div
                key={exam.id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 opacity-90"
              >
                {exam.classroomName && (
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-xs font-semibold">
                    {exam.classroomName}
                  </span>
                )}
                <h3 className="text-base font-bold text-slate-900 dark:text-white mt-2">
                  {exam.title}
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Duration: {exam.durationMinutes} min • {exam.totalMcq} MCQs •{' '}
                  {exam.totalCq} CQs
                </p>
                {exam.startTime && (
                  <div className="mt-3 p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 text-xs font-semibold text-amber-800 dark:text-amber-300">
                    Starts: {new Date(exam.startTime).toLocaleString()}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* COMPLETED EXAMINATIONS & RESULTS */}
      <section>
        <h2 className="text-xl font-extrabold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
          <Award className="w-5 h-5 text-indigo-600" />
          Completed Examinations &amp; Results ({completedExams.length})
        </h2>

        {completedExams.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500">
            Completed examinations and grades will appear here once you submit an exam.
          </div>
        ) : (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500 font-semibold">
                    <th className="px-6 py-3.5">Examination</th>
                    <th className="px-6 py-3.5">Classroom</th>
                    <th className="px-6 py-3.5 text-right">MCQ Score</th>
                    <th className="px-6 py-3.5 text-right">CQ Score</th>
                    <th className="px-6 py-3.5 text-right">Total</th>
                    <th className="px-6 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {completedExams.map((item) => (
                      <tr key={item.submissionId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                        <td className="px-6 py-4">
                          <div className="font-bold text-slate-900 dark:text-white">
                            {item.title}
                          </div>
                          <div className="text-xs text-slate-400">
                            Submitted:{' '}
                            {item.submittedAt
                              ? new Date(item.submittedAt).toLocaleString()
                              : '—'}
                          </div>
                        </td>
                        <td className="px-6 py-4 text-xs text-slate-600 dark:text-slate-300">
                          {item.classroomName ? `${item.classroomName}${item.subject ? ` (${item.subject})` : ''}` : '—'}
                        </td>
                        <td className="px-6 py-4 text-right font-mono font-bold">
                          {item.mcqScore !== null ? item.mcqScore.toFixed(2) : '—'}
                        </td>
                        <td className="px-6 py-4 text-right font-mono">
                          {item.cqScore !== null ? (
                            <span className="font-bold text-indigo-600 dark:text-indigo-400">
                              {item.cqScore.toFixed(2)}
                            </span>
                          ) : (
                            <span className="text-xs text-amber-500 font-medium">
                              Pending evaluation
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-right font-mono font-extrabold text-blue-600 dark:text-blue-400">
                          {item.totalScore !== null ? item.totalScore.toFixed(2) : '—'}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <Link
                            href={`/student/exams/${item.examId}/result?submissionId=${item.submissionId}`}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 text-xs font-bold"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            View Result
                          </Link>
                        </td>
                      </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
