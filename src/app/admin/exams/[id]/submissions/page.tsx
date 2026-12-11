'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/components/AuthContext';
import {
  Users,
  FileSpreadsheet,
  ArrowLeft,
  ArrowUpDown,
  Search,
  CheckCircle2,
  Clock,
  Award,
  ChevronRight,
} from 'lucide-react';

interface SubmissionItem {
  id: string;
  studentId: string;
  startedAt: string;
  submittedAt: string | null;
  status: 'IN_PROGRESS' | 'SUBMITTED' | 'GRADED';
  mcqScore: number | null;
  cqScore: number | null;
  totalScore: number | null;
  mcqCorrect: number | null;
  mcqWrong: number | null;
  mcqSkipped: number | null;
  violationCount?: number;
  submissionReason?: string;
  student: {
    id: string;
    name: string;
    username: string;
  };
  _count: {
    cqFiles: number;
    cqEvaluations: number;
  };
}

export default function AdminSubmissionsPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const params = useParams();
  const examId = params?.id as string;

  const [exam, setExam] = useState<any>(null);
  const [submissions, setSubmissions] = useState<SubmissionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortField, setSortField] = useState<'totalScore' | 'mcqScore' | 'name' | 'date'>('totalScore');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const fetchSubmissions = async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/admin/exams/${examId}/submissions`);
      if (res.status === 401 || res.status === 403) {
        router.push('/login');
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load submissions');
      setExam(data.exam);
      setSubmissions(data.submissions || []);
    } catch (err: any) {
      setError(err.message || 'Error fetching submissions');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading) {
      if (!user || (user.role !== 'ADMIN' && user.role !== 'TEACHER')) {
        router.push('/login');
        return;
      }
      if (examId) fetchSubmissions();
    }
  }, [user, authLoading, examId]);

  const toggleSort = (field: 'totalScore' | 'mcqScore' | 'name' | 'date') => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('desc');
    }
  };

  const filteredAndSorted = submissions
    .filter((s) => {
      const q = searchTerm.toLowerCase();
      return (
        s.student.name.toLowerCase().includes(q) ||
        s.student.username.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      let comparison = 0;
      if (sortField === 'totalScore') {
        comparison = (a.totalScore ?? -1) - (b.totalScore ?? -1);
      } else if (sortField === 'mcqScore') {
        comparison = (a.mcqScore ?? -1) - (b.mcqScore ?? -1);
      } else if (sortField === 'name') {
        comparison = a.student.name.localeCompare(b.student.name);
      } else if (sortField === 'date') {
        comparison = new Date(a.submittedAt || a.startedAt).getTime() - new Date(b.submittedAt || b.startedAt).getTime();
      }
      return sortOrder === 'desc' ? -comparison : comparison;
    });

  if (authLoading || loading || !user || (user.role !== 'ADMIN' && user.role !== 'TEACHER')) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
      {/* Header */}
      <div className="mb-6">
        <Link
          href={
            user.role === 'TEACHER'
              ? exam?.classroomId
                ? `/teacher/classrooms/${exam.classroomId}`
                : '/teacher/exams'
              : '/admin/exams'
          }
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 mb-3 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          {user.role === 'TEACHER' ? 'Back to Classroom' : 'Back to Exams'}
        </Link>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
              Submissions: {exam?.title}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Total {submissions.length} student submission(s) • MCQ Marks: +{exam?.mcqMarks} (-{exam?.negativeMarks}) • CQ Total: {exam?.cqTotalMarks}
            </p>
          </div>

          <a
            href={`/api/admin/exams/${examId}/submissions/export`}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded-xl shadow-md shadow-emerald-500/20 text-sm transition-all self-start sm:self-auto"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Export to CSV
          </a>
        </div>
      </div>

      {error && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-sm text-red-600 dark:text-red-400">
          {error}
        </div>
      )}

      {/* Search Bar */}
      <div className="mb-6">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by student name or username..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* Submissions Table */}
      {filteredAndSorted.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8">
          <Users className="w-12 h-12 text-slate-400 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-200">
            No submissions found
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {searchTerm ? 'Try adjusting your search criteria.' : 'Students have not taken this exam yet.'}
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 uppercase font-semibold">
                <tr>
                  <th
                    className="px-6 py-3.5 cursor-pointer hover:text-slate-800 dark:hover:text-slate-200"
                    onClick={() => toggleSort('name')}
                  >
                    <div className="flex items-center gap-1.5">
                      Student
                      <ArrowUpDown className="w-3.5 h-3.5" />
                    </div>
                  </th>
                  <th className="px-6 py-3.5">Status</th>
                  <th
                    className="px-6 py-3.5 cursor-pointer hover:text-slate-800 dark:hover:text-slate-200 text-right"
                    onClick={() => toggleSort('mcqScore')}
                  >
                    <div className="flex items-center justify-end gap-1.5">
                      MCQ Score
                      <ArrowUpDown className="w-3.5 h-3.5" />
                    </div>
                  </th>
                  <th className="px-6 py-3.5 text-right">CQ Score</th>
                  <th
                    className="px-6 py-3.5 cursor-pointer hover:text-slate-800 dark:hover:text-slate-200 text-right"
                    onClick={() => toggleSort('totalScore')}
                  >
                    <div className="flex items-center justify-end gap-1.5 font-bold text-slate-900 dark:text-white">
                      Total Score
                      <ArrowUpDown className="w-3.5 h-3.5" />
                    </div>
                  </th>
                  <th
                    className="px-6 py-3.5 cursor-pointer hover:text-slate-800 dark:hover:text-slate-200"
                    onClick={() => toggleSort('date')}
                  >
                    <div className="flex items-center gap-1.5">
                      Submitted At
                      <ArrowUpDown className="w-3.5 h-3.5" />
                    </div>
                  </th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredAndSorted.map((sub) => (
                  <tr
                    key={sub.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="px-6 py-4">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {sub.student.name}
                      </div>
                      <div className="text-xs text-slate-500 font-mono">
                        @{sub.student.username}
                      </div>
                    </td>

                    <td className="px-6 py-4">
                      {sub.status === 'GRADED' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                          <CheckCircle2 className="w-3 h-3" />
                          Graded
                        </span>
                      ) : sub.status === 'SUBMITTED' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400 border border-amber-200 dark:border-amber-800">
                          <Clock className="w-3 h-3" />
                          Pending CQ Grading
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-400">
                          In Progress
                        </span>
                      )}
                      {((sub.violationCount ?? 0) > 0 || sub.submissionReason === 'EXAM_LOCKDOWN_VIOLATION') && (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {sub.submissionReason === 'EXAM_LOCKDOWN_VIOLATION' && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-700 dark:bg-red-950/70 dark:text-red-300">
                              LOCKDOWN TERMINATED
                            </span>
                          )}
                          {(sub.violationCount ?? 0) > 0 && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                              {sub.violationCount} Violation(s)
                            </span>
                          )}
                        </div>
                      )}
                    </td>

                    <td className="px-6 py-4 text-right">
                      {sub.mcqScore !== null ? (
                        <div>
                          <span className="font-bold font-mono text-slate-900 dark:text-white">
                            {sub.mcqScore.toFixed(2)}
                          </span>
                          <div className="text-[11px] text-slate-400">
                            ✓{sub.mcqCorrect} ✗{sub.mcqWrong} –{sub.mcqSkipped}
                          </div>
                        </div>
                      ) : (
                        '—'
                      )}
                    </td>

                    <td className="px-6 py-4 text-right">
                      {sub.cqScore !== null ? (
                        <span className="font-bold font-mono text-indigo-600 dark:text-indigo-400">
                          {sub.cqScore.toFixed(2)}
                        </span>
                      ) : (
                        <span className="text-xs text-amber-500 font-medium">Pending</span>
                      )}
                    </td>

                    <td className="px-6 py-4 text-right">
                      <span className="font-extrabold font-mono text-base text-blue-600 dark:text-blue-400">
                        {sub.totalScore !== null ? sub.totalScore.toFixed(2) : '—'}
                      </span>
                    </td>

                    <td className="px-6 py-4 text-xs text-slate-500 dark:text-slate-400">
                      {sub.submittedAt
                        ? new Date(sub.submittedAt).toLocaleString()
                        : 'Not submitted yet'}
                    </td>

                    <td className="px-6 py-4 text-right">
                      <Link
                        href={
                          user.role === 'TEACHER'
                            ? `/teacher/submissions/${sub.id}/grade`
                            : `/admin/submissions/${sub.id}/grade`
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 dark:hover:bg-blue-900/60 text-blue-600 dark:text-blue-400 text-xs font-semibold transition-colors"
                      >
                        <Award className="w-3.5 h-3.5" />
                        {sub.status === 'GRADED' ? 'Edit Grade' : 'Grade CQ'}
                        <ChevronRight className="w-3.5 h-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
