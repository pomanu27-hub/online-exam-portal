'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/components/AuthContext';
import {
  Award,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Clock,
  ArrowLeft,
  FileText,
  AlertCircle,
  Check,
  X,
  Eye,
  Download,
  Filter,
} from 'lucide-react';

interface ReviewQuestion {
  questionNumber: number;
  numOptions: number;
  studentAnswer: string | null;
  correctAnswer: string;
  isCorrect: boolean;
  isWrong: boolean;
  isSkipped: boolean;
  marksAwarded: number;
  explanation: string | null;
}

interface CqReviewItem {
  questionNumber: number;
  title: string | null;
  maxMarks: number;
  isGraded: boolean;
  marksAwarded: number | null;
  feedback: string | null;
  files: Array<{
    id: string;
    fileName: string;
    fileUrl: string;
    fileType: string;
    fileSize: number;
  }>;
}

export default function ExamResultPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const params = useParams();
  const examId = params?.id as string;

  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<'all' | 'correct' | 'wrong' | 'skipped'>('all');

  const fetchResult = async () => {
    try {
      setLoading(true);
      const subId =
        typeof window !== 'undefined'
          ? new URLSearchParams(window.location.search).get('submissionId')
          : null;
      const query = subId ? `?submissionId=${encodeURIComponent(subId)}` : '';
      const res = await fetch(`/api/student/exams/${examId}/result${query}`);
      if (res.status === 401) {
        router.push('/login');
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load exam result');
      setResult(data);
    } catch (err: any) {
      setError(err.message || 'Error loading result');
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
      if (examId) fetchResult();
    }
  }, [user, authLoading, examId]);

  if (authLoading || loading) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  if (error || !result) {
    return (
      <div className="max-w-md mx-auto p-8 text-center">
        <p className="text-red-500 font-medium">{error || 'Result not available'}</p>
        <Link
          href="/student/exams"
          className="mt-4 inline-block px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-semibold"
        >
          Return to My Exams
        </Link>
      </div>
    );
  }

  const { exam, submission, mcqStats, cqStats, totalScore, reviewQuestions } = result;

  const filteredQuestions = reviewQuestions.filter((q: ReviewQuestion) => {
    if (filter === 'correct') return q.isCorrect;
    if (filter === 'wrong') return q.isWrong;
    if (filter === 'skipped') return q.isSkipped;
    return true;
  });

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
      {/* Back button */}
      <div className="flex flex-wrap items-center gap-4 mb-4">
        <Link
          href="/student/exams"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Dashboard
        </Link>
        {exam.classroom && (
          <Link
            href={`/student/classrooms/${exam.classroom.id}`}
            className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
          >
            {exam.classroom.name} ({exam.classroom.subject})
          </Link>
        )}
      </div>

      {/* Lockdown Termination Alert (if terminated due to rule violations) */}
      {submission.submissionReason === 'EXAM_LOCKDOWN_VIOLATION' && (
        <div className="mb-6 p-5 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-800 dark:text-red-300">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-extrabold">
                Examination Terminated Automatically ({submission.violationCount}/{exam.maxViolations || 2} Violations)
              </h2>
              <p className="text-xs sm:text-sm mt-1">
                {(exam.maxViolations || 2) === 2
                  ? 'Your examination has been automatically submitted because you violated the examination rules twice.'
                  : `Your examination has been automatically submitted after reaching ${submission.violationCount} examination rule violations.`}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Main Score Hero Card */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 mb-8 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100 dark:border-slate-800">
          <div>
            <span className="text-xs uppercase font-bold tracking-wider text-blue-600 dark:text-blue-400">
              Exam Result & Solution Sheet (পরীক্ষার ফলাফল ও সমাধান)
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-1">
              {exam.title}
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Submitted at: {new Date(submission.submittedAt).toLocaleString()}
            </p>
          </div>

          <div className="text-right self-start sm:self-auto">
            <span className="text-xs uppercase font-bold text-slate-400 block">
              Total Score / মোট নম্বর
            </span>
            <div className="text-3xl sm:text-4xl font-black font-mono text-blue-600 dark:text-blue-400 mt-0.5">
              {totalScore !== null ? totalScore.toFixed(2) : '—'}
            </div>
            {cqStats.hasCq && cqStats.isPending && (
              <span className="text-[11px] text-amber-500 font-medium">
                (CQ pending evaluation)
              </span>
            )}
          </div>
        </div>

        {/* Detailed Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-6">
          <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              Correct (+{mcqStats.marksPerCorrect})
            </div>
            <div className="text-2xl font-black font-mono text-emerald-700 dark:text-emerald-400 mt-1">
              {mcqStats.correctCount}
            </div>
            <div className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-0.5">
              +{(mcqStats.correctCount * mcqStats.marksPerCorrect).toFixed(2)} marks
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-red-50/70 dark:bg-red-950/40 border border-red-200 dark:border-red-900">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-red-800 dark:text-red-300">
              <XCircle className="w-4 h-4 text-red-600" />
              Wrong (-{mcqStats.negativeMarksPerWrong})
            </div>
            <div className="text-2xl font-black font-mono text-red-700 dark:text-red-400 mt-1">
              {mcqStats.wrongCount}
            </div>
            <div className="text-[11px] text-red-600 dark:text-red-400 mt-0.5">
              -{mcqStats.negativeDeductions.toFixed(2)} penalty
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <HelpCircle className="w-4 h-4 text-slate-400" />
              Skipped (0)
            </div>
            <div className="text-2xl font-black font-mono text-slate-700 dark:text-slate-300 mt-1">
              {mcqStats.skippedCount}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              No penalty applied
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-800 dark:text-blue-300">
              <Award className="w-4 h-4 text-blue-600" />
              Final MCQ Score
            </div>
            <div className="text-2xl font-black font-mono text-blue-700 dark:text-blue-400 mt-1">
              {mcqStats.finalScore.toFixed(2)}
            </div>
            <div className="text-[11px] text-blue-600 dark:text-blue-400 mt-0.5">
              Formula: Correct × Mark - Wrong × Neg
            </div>
          </div>
        </div>

        {/* Formula breakdown notice */}
        <div className="mt-4 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 text-xs text-slate-500 dark:text-slate-400 font-mono flex flex-wrap justify-between items-center gap-2">
          <span>
            Calculation: ({mcqStats.correctCount} × {mcqStats.marksPerCorrect}) - ({mcqStats.wrongCount} × {mcqStats.negativeMarksPerWrong}) = {mcqStats.rawScore.toFixed(2)} marks
          </span>
          {mcqStats.rawScore < 0 && (
            <span className="text-amber-500 font-semibold">
              * Score adjusted to 0 (never below 0 rule)
            </span>
          )}
        </div>
      </div>

      {/* Creative Questions (CQ) Evaluation Status */}
      {cqStats.hasCq && (
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 mb-8 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <FileText className="w-5 h-5 text-indigo-600" />
                Creative Questions (CQ) Evaluation
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Evaluation status and teacher feedback for uploaded answer scripts
              </p>
            </div>

            {cqStats.isPending ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800 self-start sm:self-auto">
                <Clock className="w-3.5 h-3.5" />
                Pending Evaluation
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 self-start sm:self-auto">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Graded: {cqStats.awardedScore?.toFixed(2)} / {cqStats.totalMarks}
              </span>
            )}
          </div>

          <div className="space-y-4">
            {cqStats.questions.map((cq: CqReviewItem) => (
              <div
                key={cq.questionNumber}
                className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40"
              >
                <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-700/60 mb-3">
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-xl bg-indigo-600 text-white font-bold text-xs flex items-center justify-center">
                      CQ {cq.questionNumber}
                    </span>
                    <div>
                      <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                        {cq.title || `Creative Question ${cq.questionNumber}`}
                      </h4>
                      <span className="text-xs text-slate-400 font-mono">
                        Max Marks: {cq.maxMarks}
                      </span>
                    </div>
                  </div>

                  <div className="text-right">
                    {cq.isGraded ? (
                      <span className="text-base font-extrabold font-mono text-indigo-600 dark:text-indigo-400">
                        {cq.marksAwarded?.toFixed(2)} / {cq.maxMarks}
                      </span>
                    ) : (
                      <span className="text-xs text-amber-500 font-semibold bg-amber-50 dark:bg-amber-950/50 px-2 py-0.5 rounded">
                        Pending Evaluation
                      </span>
                    )}
                  </div>
                </div>

                {/* Uploaded files */}
                {cq.files.length > 0 && (
                  <div className="mb-3">
                    <span className="text-[11px] font-semibold uppercase text-slate-400 block mb-1.5">
                      Your Uploaded Files:
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {cq.files.map((file) => (
                        <a
                          key={file.id}
                          href={file.fileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-xs text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          {file.fileName}
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                {/* Feedback */}
                {cq.feedback && (
                  <div className="mt-3 p-3 rounded-xl bg-blue-50/60 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 text-xs">
                    <span className="font-bold text-blue-800 dark:text-blue-300 block mb-1">
                      Teacher&apos;s Feedback (শিক্ষকের মন্তব্য):
                    </span>
                    <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                      {cq.feedback}
                    </p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Per-Question MCQ Review & Solutions */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Per-Question MCQ Solutions & Explanations
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Review your answers with correct options and comprehensive explanations
            </p>
          </div>

          {/* Filter Pills */}
          <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs self-start sm:self-auto">
            <button
              onClick={() => setFilter('all')}
              className={`px-3 py-1 rounded-lg font-semibold transition-all ${
                filter === 'all'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              All ({reviewQuestions.length})
            </button>
            <button
              onClick={() => setFilter('correct')}
              className={`px-3 py-1 rounded-lg font-semibold transition-all ${
                filter === 'correct'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              Correct ({mcqStats.correctCount})
            </button>
            <button
              onClick={() => setFilter('wrong')}
              className={`px-3 py-1 rounded-lg font-semibold transition-all ${
                filter === 'wrong'
                  ? 'bg-red-600 text-white shadow-xs'
                  : 'text-red-600 dark:text-red-400'
              }`}
            >
              Wrong ({mcqStats.wrongCount})
            </button>
            <button
              onClick={() => setFilter('skipped')}
              className={`px-3 py-1 rounded-lg font-semibold transition-all ${
                filter === 'skipped'
                  ? 'bg-slate-600 text-white shadow-xs'
                  : 'text-slate-500'
              }`}
            >
              Skipped ({mcqStats.skippedCount})
            </button>
          </div>
        </div>

        {/* Questions Review List */}
        <div className="space-y-4">
          {filteredQuestions.map((q: ReviewQuestion) => (
            <div
              key={q.questionNumber}
              className={`p-5 rounded-2xl border transition-all ${
                q.isCorrect
                  ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/20 dark:bg-emerald-950/20'
                  : q.isWrong
                  ? 'border-red-200 dark:border-red-900/60 bg-red-50/20 dark:bg-red-950/20'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50/30 dark:bg-slate-800/20'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200/60 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`w-8 h-8 rounded-xl font-bold font-mono text-xs flex items-center justify-center ${
                      q.isCorrect
                        ? 'bg-emerald-600 text-white'
                        : q.isWrong
                        ? 'bg-red-600 text-white'
                        : 'bg-slate-300 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    Q{q.questionNumber}
                  </span>

                  {/* Status Badge */}
                  {q.isCorrect ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                      <Check className="w-4 h-4 stroke-[3]" /> Correct (+{q.marksAwarded})
                    </span>
                  ) : q.isWrong ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-red-600 dark:text-red-400">
                      <X className="w-4 h-4 stroke-[3]" /> Incorrect ({q.marksAwarded})
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-400">
                      Skipped / Not Answered (0)
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-4 text-xs font-mono">
                  <div>
                    <span className="text-slate-400">Your Answer: </span>
                    <span
                      className={`font-bold px-2 py-0.5 rounded ${
                        q.isCorrect
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : q.isWrong
                          ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                          : 'bg-slate-200 dark:bg-slate-700 text-slate-500'
                      }`}
                    >
                      {q.studentAnswer || 'None'}
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-400">Correct Answer: </span>
                    <span className="font-bold px-2 py-0.5 rounded bg-emerald-600 text-white">
                      {q.correctAnswer}
                    </span>
                  </div>
                </div>
              </div>

              {/* Solution / Explanation Box */}
              <div className="mt-3 p-3.5 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs">
                <span className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Solution & Explanation (ব্যাখ্যা):
                </span>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                  {q.explanation ||
                    'Standard solution for this question. Refer to text book concepts.'}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
