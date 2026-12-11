'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/components/AuthContext';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  FileText,
  Download,
  Eye,
  X,
  Save,
  AlertCircle,
  FileImage,
  ExternalLink,
} from 'lucide-react';

interface CqFile {
  id: string;
  cqQuestionNumber: number;
  fileName: string;
  fileUrl: string;
  fileType: string;
  fileSize: number;
  uploadedAt: string;
}

interface CqQuestion {
  questionNumber: number;
  title: string | null;
  marks: number;
}

interface CqEvaluation {
  cqQuestionNumber: number;
  marksAwarded: number;
  maxMarks: number;
  feedback: string | null;
}

export default function GradeSubmissionPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const params = useParams();
  const submissionId = params?.id as string;

  const [submission, setSubmission] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [error, setError] = useState('');

  // Local state for grading inputs: { [cqQuestionNumber]: { marks: number, feedback: string } }
  const [grades, setGrades] = useState<Record<number, { marks: number; feedback: string }>>({});

  // Preview modal state
  const [previewFile, setPreviewFile] = useState<CqFile | null>(null);
  const [docxHtml, setDocxHtml] = useState<string | null>(null);
  const [loadingDocx, setLoadingDocx] = useState(false);

  const fetchSubmission = async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/admin/submissions/${submissionId}`);
      if (res.status === 401 || res.status === 403) {
        router.push('/login');
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load submission');
      const sub = data.submission;
      setSubmission(sub);

      // Pre-fill grades from existing evaluations
      const initialGrades: Record<number, { marks: number; feedback: string }> = {};
      sub.exam.cqQuestions.forEach((cq: CqQuestion) => {
        const existingEval = sub.cqEvaluations.find(
          (e: CqEvaluation) => e.cqQuestionNumber === cq.questionNumber
        );
        initialGrades[cq.questionNumber] = {
          marks: existingEval ? existingEval.marksAwarded : 0,
          feedback: existingEval?.feedback || '',
        };
      });
      setGrades(initialGrades);
    } catch (err: any) {
      setError(err.message || 'Error loading submission');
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
      if (submissionId) fetchSubmission();
    }
  }, [user, authLoading, submissionId]);

  const handleGradeChange = (cqNum: number, marks: number) => {
    setGrades((prev) => ({
      ...prev,
      [cqNum]: {
        ...prev[cqNum],
        marks,
      },
    }));
  };

  const handleFeedbackChange = (cqNum: number, feedback: string) => {
    setGrades((prev) => ({
      ...prev,
      [cqNum]: {
        ...prev[cqNum],
        feedback,
      },
    }));
  };

  const handleSaveEvaluations = async () => {
    setSaving(true);
    setError('');
    setSaveSuccess(false);

    try {
      const evaluations = Object.entries(grades).map(([cqNum, g]) => ({
        cqQuestionNumber: parseInt(cqNum, 10),
        marksAwarded: Number(g.marks) || 0,
        feedback: g.feedback,
      }));

      const res = await fetch(`/api/admin/submissions/${submissionId}/grade-cq`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ evaluations }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save evaluation');

      setSaveSuccess(true);
      fetchSubmission();
      setTimeout(() => setSaveSuccess(false), 4000);
    } catch (err: any) {
      setError(err.message || 'Error saving evaluations');
    } finally {
      setSaving(false);
    }
  };

  const openFilePreview = async (file: CqFile) => {
    setPreviewFile(file);
    setDocxHtml(null);

    const ext = file.fileName.split('.').pop()?.toLowerCase();
    if (ext === 'docx') {
      setLoadingDocx(true);
      try {
        const res = await fetch(
          `/api/docx-preview?submissionId=${encodeURIComponent(submission.id)}&fileId=${encodeURIComponent(file.id)}`
        );
        const data = await res.json();
        if (data.html) {
          setDocxHtml(data.html);
        }
      } catch (e) {
        console.error('Docx preview error:', e);
      } finally {
        setLoadingDocx(false);
      }
    }
  };

  if (authLoading || loading || !user || (user.role !== 'ADMIN' && user.role !== 'TEACHER')) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  if (!submission) {
    return (
      <div className="max-w-xl mx-auto p-8 text-center">
        <p className="text-red-500 font-medium">Submission not found</p>
      </div>
    );
  }

  const currentCqTotal = Object.values(grades).reduce(
    (sum, g) => sum + (Number(g.marks) || 0),
    0
  );
  const currentTotalScore = (submission.mcqScore ?? 0) + currentCqTotal;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
      {/* Back button */}
      <Link
        href={
          user.role === 'TEACHER'
            ? `/teacher/exams/${submission.examId}/submissions`
            : `/admin/exams/${submission.examId}/submissions`
        }
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 mb-4 transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to Exam Submissions
      </Link>

      {/* Header and Student Info */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 mb-8 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100 dark:border-slate-800">
          <div>
            <span className="text-xs uppercase font-semibold tracking-wider text-blue-600 dark:text-blue-400">
              {submission.exam.title}
            </span>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white mt-0.5">
              CQ Evaluation: {submission.student.name}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-mono">
              Username: @{submission.student.username} • Submitted:{' '}
              {submission.submittedAt
                ? new Date(submission.submittedAt).toLocaleString()
                : 'In Progress'}
            </p>
          </div>

          <button
            onClick={handleSaveEvaluations}
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-xl shadow-md shadow-blue-500/20 text-sm transition-all self-start sm:self-auto"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Evaluation'}
          </button>
        </div>

        {/* Score Overview Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6">
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60">
            <span className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400 block">
              MCQ Score (Instant)
            </span>
            <div className="text-2xl font-extrabold font-mono text-slate-900 dark:text-white mt-1">
              {submission.mcqScore !== null ? submission.mcqScore.toFixed(2) : '—'}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              ✓{submission.mcqCorrect} correct • ✗{submission.mcqWrong} wrong • –{submission.mcqSkipped} skipped
            </div>
          </div>

          <div className="p-4 rounded-xl bg-indigo-50/60 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-900">
            <span className="text-xs font-semibold uppercase text-indigo-700 dark:text-indigo-300 block">
              CQ Score (Teacher Graded)
            </span>
            <div className="text-2xl font-extrabold font-mono text-indigo-600 dark:text-indigo-400 mt-1">
              {currentCqTotal.toFixed(2)}{' '}
              <span className="text-sm font-normal text-indigo-400">
                / {submission.exam.cqTotalMarks}
              </span>
            </div>
            <div className="text-[11px] text-indigo-500 dark:text-indigo-400 mt-0.5">
              Calculated live from evaluations below
            </div>
          </div>

          <div className="p-4 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900">
            <span className="text-xs font-semibold uppercase text-emerald-700 dark:text-emerald-300 block">
              Total Score (মোট প্রাপ্ত নম্বর)
            </span>
            <div className="text-2xl font-extrabold font-mono text-emerald-600 dark:text-emerald-400 mt-1">
              {currentTotalScore.toFixed(2)}
            </div>
            <div className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-0.5">
              MCQ Score + CQ Score
            </div>
          </div>
        </div>
      </div>

      {/* Lockdown & Proctoring Audit Log */}
      {((submission.violationCount ?? 0) > 0 || submission.submissionReason === 'EXAM_LOCKDOWN_VIOLATION') && (
        <div className="mb-8 p-5 rounded-2xl border border-red-200 dark:border-red-900 bg-red-50/70 dark:bg-red-950/30">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="text-sm font-bold text-red-800 dark:text-red-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              Examination Lockdown Audit ({submission.violationCount} violation(s) recorded)
            </h3>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-600 text-white">
              {submission.submissionReason || 'MANUAL_SUBMIT'}
            </span>
          </div>
          {submission.violations && submission.violations.length > 0 && (
            <div className="space-y-1.5 text-xs text-red-900 dark:text-red-200">
              {submission.violations.map((v: any) => (
                <div
                  key={v.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-red-100 dark:border-red-900/50"
                >
                  <span className="font-semibold">
                    #{v.violationNumber} — {v.violationType}
                  </span>
                  <span className="font-mono text-[11px] text-slate-500">
                    {new Date(v.occurredAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {saveSuccess && (
        <div className="mb-6 p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-sm text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          Evaluations saved successfully! Student total score is updated.
        </div>
      )}

      {error && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-sm text-red-600 dark:text-red-400 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      {/* Creative Questions Grading Cards */}
      <div className="space-y-6">
        {submission.exam.cqQuestions.map((cq: CqQuestion) => {
          const files = submission.cqFiles.filter(
            (f: CqFile) => f.cqQuestionNumber === cq.questionNumber
          );
          const currentGrade = grades[cq.questionNumber] || { marks: 0, feedback: '' };

          return (
            <div
              key={cq.questionNumber}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-xl bg-indigo-600 text-white font-bold text-sm flex items-center justify-center">
                    CQ {cq.questionNumber}
                  </span>
                  <div>
                    <h3 className="font-bold text-base text-slate-900 dark:text-white">
                      {cq.title || `Creative Question ${cq.questionNumber}`}
                    </h3>
                    <span className="text-xs text-slate-400 font-mono">
                      Max Marks: {cq.marks}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-start sm:self-auto">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Marks Awarded:
                  </span>
                  <input
                    type="number"
                    min="0"
                    max={cq.marks}
                    step="0.5"
                    value={currentGrade.marks}
                    onChange={(e) =>
                      handleGradeChange(
                        cq.questionNumber,
                        Math.max(0, Math.min(cq.marks, parseFloat(e.target.value) || 0))
                      )
                    }
                    className="w-24 px-3 py-1.5 text-sm text-center font-bold font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <span className="text-xs font-mono text-slate-400">/ {cq.marks}</span>
                </div>
              </div>

              {/* Student Uploaded Files */}
              <div className="my-5">
                <h4 className="text-xs uppercase font-semibold text-slate-500 dark:text-slate-400 mb-3">
                  Student&apos;s Uploaded Answer Files ({files.length})
                </h4>

                {files.length === 0 ? (
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 text-xs text-slate-400 italic">
                    No files uploaded by student for this creative question.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {files.map((file: CqFile) => {
                      const isImage = file.fileType === 'image';
                      const isPdf = file.fileType === 'pdf';
                      const isWord = file.fileType === 'word';

                      return (
                        <div
                          key={file.id}
                          className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex flex-col justify-between"
                        >
                          {/* Thumbnail / Icon */}
                          <div className="mb-2">
                            {isImage ? (
                              <div
                                onClick={() => openFilePreview(file)}
                                className="w-full h-28 rounded-lg overflow-hidden bg-slate-200 dark:bg-slate-700 cursor-pointer relative group"
                              >
                                <img
                                  src={file.fileUrl}
                                  alt={file.fileName}
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                />
                                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-xs font-semibold gap-1 transition-opacity">
                                  <Eye className="w-4 h-4" /> Expand
                                </div>
                              </div>
                            ) : (
                              <div className="w-full h-20 rounded-lg bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-slate-500 dark:text-slate-400">
                                <FileText className="w-8 h-8" />
                              </div>
                            )}
                          </div>

                          <div className="text-xs truncate font-medium text-slate-800 dark:text-slate-200 mb-2" title={file.fileName}>
                            {file.fileName}
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openFilePreview(file)}
                              className="flex-1 py-1 px-2 rounded-lg bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 dark:hover:bg-blue-900/60 text-blue-600 dark:text-blue-400 text-xs font-semibold flex items-center justify-center gap-1 transition-colors"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              Preview
                            </button>

                            <a
                              href={file.fileUrl}
                              download={file.fileName}
                              className="p-1 px-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs transition-colors flex items-center gap-1"
                              title="Download original file"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </a>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Feedback Comment Box */}
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-500 dark:text-slate-400 mb-1.5">
                  Teacher Feedback / Comments (মন্তব্য)
                </label>
                <textarea
                  rows={2}
                  value={currentGrade.feedback}
                  onChange={(e) => handleFeedbackChange(cq.questionNumber, e.target.value)}
                  placeholder="e.g. Good derivation on question 1. Diagram needs clearer labeling. (ভালো উত্তর, তবে চিত্রের লেবেলিং আরও স্পষ্ট করা যেত।)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 placeholder-slate-400 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Save Button Footer */}
      <div className="mt-8 flex justify-end">
        <button
          onClick={handleSaveEvaluations}
          disabled={saving}
          className="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl shadow-lg shadow-blue-500/25 text-sm transition-all"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Saving Evaluations...' : 'Save & Update Final Score'}
        </button>
      </div>

      {/* File Preview Modal */}
      {previewFile && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden border border-slate-200 dark:border-slate-800">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2 truncate">
                <FileText className="w-5 h-5 text-blue-600 shrink-0" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {previewFile.fileName}
                </h3>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={previewFile.fileUrl}
                  download={previewFile.fileName}
                  className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download
                </a>
                <button
                  onClick={() => setPreviewFile(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-4 flex items-center justify-center bg-slate-100 dark:bg-slate-950">
              {previewFile.fileType === 'image' ? (
                <img
                  src={previewFile.fileUrl}
                  alt={previewFile.fileName}
                  className="max-w-full max-h-[75vh] object-contain rounded-lg shadow"
                />
              ) : previewFile.fileType === 'pdf' ? (
                <iframe
                  src={previewFile.fileUrl}
                  className="w-full h-[75vh] rounded-lg border-0 shadow"
                />
              ) : previewFile.fileName.endsWith('.docx') ? (
                loadingDocx ? (
                  <div className="p-8 text-center text-sm text-slate-400">
                    Converting and loading Word document...
                  </div>
                ) : docxHtml ? (
                  <div
                    className="p-8 bg-white dark:bg-slate-900 rounded-lg max-w-2xl w-full max-h-[75vh] overflow-y-auto docx-rendered-content text-slate-800 dark:text-slate-200 shadow"
                    dangerouslySetInnerHTML={{ __html: docxHtml }}
                  />
                ) : (
                  <div className="text-center p-8">
                    <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
                      Word preview unavailable. Please download the document to view.
                    </p>
                    <a
                      href={previewFile.fileUrl}
                      download
                      className="px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-medium"
                    >
                      Download Word File
                    </a>
                  </div>
                )
              ) : (
                <div className="text-center p-8">
                  <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
                    This file type cannot be previewed directly in browser.
                  </p>
                  <a
                    href={previewFile.fileUrl}
                    download
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-medium"
                  >
                    Download File
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
