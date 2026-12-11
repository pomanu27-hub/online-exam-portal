'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Minus,
  Upload,
  FileText,
  Trash2,
  Save,
  CheckCircle,
  AlertCircle,
  Clock,
  GraduationCap,
  Calendar,
  ShieldAlert,
} from 'lucide-react';
import Link from 'next/link';

export interface McqQuestionInput {
  questionNumber: number;
  numOptions: number;
  correctOption: string;
  explanation: string;
}

export interface CqQuestionInput {
  questionNumber: number;
  title: string;
  marks: number;
}

export interface ExamFormData {
  id?: string;
  title: string;
  description: string;
  classroomId?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  durationMinutes: number;
  mcqMarks: number;
  negativeMarks: number;
  cqTotalMarks: number;
  questionPaperUrl: string | null;
  questionPaperType: string | null;
  questionPaperName: string | null;
  status: 'DRAFT' | 'PUBLISHED';
  optionsPerMcqGlobal: number;
  lockdownEnabled?: boolean;
  maxViolations?: number;
  lockdownWarningMessage?: string | null;
  autoSubmitOnViolation?: boolean;
  mcqQuestions: McqQuestionInput[];
  cqQuestions: CqQuestionInput[];
}

function toDatetimeLocal(dateInput?: string | Date | null) {
  if (!dateInput) return '';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export default function ExamEditor({
  initialData,
  mode = 'create',
  defaultClassroomId,
  redirectTo,
}: {
  initialData?: ExamFormData;
  mode?: 'create' | 'edit';
  defaultClassroomId?: string;
  redirectTo?: string;
}) {
  const router = useRouter();

  const [title, setTitle] = useState(initialData?.title || '');
  const [description, setDescription] = useState(initialData?.description || '');
  const [durationMinutes, setDurationMinutes] = useState(initialData?.durationMinutes || 30);
  const [mcqMarks, setMcqMarks] = useState<string>(
    initialData?.mcqMarks !== undefined ? String(initialData.mcqMarks) : '1'
  );
  const [negativeMarks, setNegativeMarks] = useState<string>(
    initialData?.negativeMarks !== undefined ? String(initialData.negativeMarks) : '0.25'
  );
  const [cqTotalMarksOverride, setCqTotalMarksOverride] = useState<string | null>(
    initialData?.cqTotalMarks !== undefined ? String(initialData.cqTotalMarks) : null
  );
  const [optionsPerMcqGlobal, setOptionsPerMcqGlobal] = useState(
    initialData?.optionsPerMcqGlobal || 4
  );
  const [isDraggingPaper, setIsDraggingPaper] = useState(false);

  // Classroom Assignment & Availability Schedule
  const [classrooms, setClassrooms] = useState<
    Array<{ id: string; name: string; subject: string; joinCode: string; status: string }>
  >([]);
  const [classroomId, setClassroomId] = useState<string>(
    defaultClassroomId || initialData?.classroomId || ''
  );
  const [loadingClassrooms, setLoadingClassrooms] = useState(true);
  const [startTime, setStartTime] = useState<string>(toDatetimeLocal(initialData?.startTime));
  const [endTime, setEndTime] = useState<string>(toDatetimeLocal(initialData?.endTime));

  // Examination Lockdown / Anti-Cheating Settings
  const [lockdownEnabled, setLockdownEnabled] = useState<boolean>(
    initialData?.lockdownEnabled !== undefined ? initialData.lockdownEnabled : true
  );
  const [maxViolations, setMaxViolations] = useState<number>(
    initialData?.maxViolations ?? 2
  );
  const [autoSubmitOnViolation, setAutoSubmitOnViolation] = useState<boolean>(
    initialData?.autoSubmitOnViolation !== undefined ? initialData.autoSubmitOnViolation : true
  );
  const [lockdownWarningMessage, setLockdownWarningMessage] = useState<string>(
    initialData?.lockdownWarningMessage || ''
  );

  useEffect(() => {
    async function loadClassrooms() {
      try {
        const res = await fetch('/api/teacher/classrooms');
        if (res.ok) {
          const data = await res.json();
          const list = (data.classrooms || []).filter((c: any) => c.status !== 'ARCHIVED' || c.id === initialData?.classroomId);
          setClassrooms(list);
          if (!classroomId && list.length > 0) {
            setClassroomId(list[0].id);
          }
        }
      } catch (e) {
        console.error('Failed to load classrooms:', e);
      } finally {
        setLoadingClassrooms(false);
      }
    }
    loadClassrooms();
  }, []);

  // Question paper file
  const [questionPaperUrl, setQuestionPaperUrl] = useState<string | null>(
    initialData?.questionPaperUrl || null
  );
  const [paperPreviewUrl, setPaperPreviewUrl] = useState<string | null>(
    initialData?.questionPaperUrl && !initialData.questionPaperUrl.startsWith('storage://')
      ? initialData.questionPaperUrl
      : null
  );
  const [questionPaperType, setQuestionPaperType] = useState<string | null>(
    initialData?.questionPaperType || null
  );
  const [questionPaperName, setQuestionPaperName] = useState<string | null>(
    initialData?.questionPaperName || null
  );
  const [uploadingPaper, setUploadingPaper] = useState(false);
  const [uploadError, setUploadError] = useState('');

  // MCQ Questions list
  const [mcqQuestions, setMcqQuestions] = useState<McqQuestionInput[]>(
    initialData?.mcqQuestions && initialData.mcqQuestions.length > 0
      ? initialData.mcqQuestions
      : [
          { questionNumber: 1, numOptions: 4, correctOption: 'A', explanation: '' },
          { questionNumber: 2, numOptions: 4, correctOption: 'B', explanation: '' },
          { questionNumber: 3, numOptions: 4, correctOption: 'C', explanation: '' },
          { questionNumber: 4, numOptions: 4, correctOption: 'D', explanation: '' },
          { questionNumber: 5, numOptions: 4, correctOption: 'A', explanation: '' },
        ]
  );

  // CQ Questions list
  const [cqQuestions, setCqQuestions] = useState<CqQuestionInput[]>(
    initialData?.cqQuestions && initialData.cqQuestions.length > 0
      ? initialData.cqQuestions
      : [
          { questionNumber: 1, title: 'Creative Question 1', marks: 10 },
          { questionNumber: 2, title: 'Creative Question 2', marks: 10 },
        ]
  );

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // Handle Paper File Upload (Signed direct-to-Supabase upload up to 20 MB, with FormData fallback)
  const uploadPaperFile = async (file: File) => {
    if (file.size > 20 * 1024 * 1024) {
      setUploadError('File size exceeds maximum allowed size of 20 MB');
      return;
    }

    const ext = file.name.split('.').pop()?.toLowerCase();
    if (ext !== 'pdf' && ext !== 'docx') {
      setUploadError('Only PDF (.pdf) and Word (.docx) files are supported');
      return;
    }

    setUploadingPaper(true);
    setUploadError('');

    try {
      const signRes = await fetch('/api/admin/upload-paper', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'sign',
          fileName: file.name,
          fileSize: file.size,
        }),
      });

      if (signRes.ok) {
        const signData = await signRes.json();
        const putRes = await fetch(signData.uploadUrl, {
          method: 'PUT',
          headers: {
            'Content-Type':
              ext === 'docx'
                ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
                : 'application/pdf',
          },
          body: file,
        });
        if (!putRes.ok) {
          throw new Error('Failed to upload file to private cloud storage');
        }

        const confirmRes = await fetch('/api/admin/upload-paper', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'confirm',
            storageRef: signData.storageRef,
            originalName: file.name,
          }),
        });
        const confirmData = await confirmRes.json();
        if (!confirmRes.ok) throw new Error(confirmData.error || 'Upload verification failed');

        setQuestionPaperUrl(confirmData.url);
        setPaperPreviewUrl(confirmData.previewUrl || null);
        setQuestionPaperType(confirmData.type);
        setQuestionPaperName(confirmData.originalName);
        return;
      }

      if (signRes.status !== 500) {
        const errJson = await signRes.json().catch(() => ({}));
        throw new Error(errJson.error || 'Upload failed');
      }

      // Fallback for local multipart if Supabase Storage is not configured
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch('/api/admin/upload-paper', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');

      setQuestionPaperUrl(data.url);
      setPaperPreviewUrl(data.previewUrl || null);
      setQuestionPaperType(data.type);
      setQuestionPaperName(data.originalName);
    } catch (err: any) {
      setUploadError(err.message || 'Error uploading file');
    } finally {
      setUploadingPaper(false);
    }
  };

  const handlePaperUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await uploadPaperFile(file);
  };

  // MCQ Controls (+ / -)
  const setMcqCount = (count: number) => {
    const target = Math.max(0, count);
    if (target === mcqQuestions.length) return;

    if (target > mcqQuestions.length) {
      const added: McqQuestionInput[] = [];
      for (let i = mcqQuestions.length + 1; i <= target; i++) {
        added.push({
          questionNumber: i,
          numOptions: optionsPerMcqGlobal,
          correctOption: 'A',
          explanation: '',
        });
      }
      setMcqQuestions([...mcqQuestions, ...added]);
    } else {
      setMcqQuestions(mcqQuestions.slice(0, target));
    }
  };

  const handleGlobalOptionsChange = (newCount: number) => {
    setOptionsPerMcqGlobal(newCount);
    // Update all questions that had old global count
    setMcqQuestions((prev) =>
      prev.map((q) => {
        const allowedLetters = OPTION_LETTERS.slice(0, newCount);
        const correct = allowedLetters.includes(q.correctOption)
          ? q.correctOption
          : allowedLetters[0];
        return { ...q, numOptions: newCount, correctOption: correct };
      })
    );
  };

  const updateMcqQuestion = (index: number, updates: Partial<McqQuestionInput>) => {
    setMcqQuestions((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], ...updates };
      return next;
    });
  };

  const removeMcqQuestion = (index: number) => {
    setMcqQuestions((prev) => {
      const filtered = prev.filter((_, i) => i !== index);
      // Re-index question numbers
      return filtered.map((q, idx) => ({ ...q, questionNumber: idx + 1 }));
    });
  };

  // CQ Controls (+ / -)
  const setCqCount = (count: number) => {
    setCqTotalMarksOverride(null);
    const target = Math.max(0, count);
    if (target === cqQuestions.length) return;

    if (target > cqQuestions.length) {
      const added: CqQuestionInput[] = [];
      for (let i = cqQuestions.length + 1; i <= target; i++) {
        added.push({
          questionNumber: i,
          title: `Creative Question ${i}`,
          marks: 10,
        });
      }
      setCqQuestions([...cqQuestions, ...added]);
    } else {
      setCqQuestions(cqQuestions.slice(0, target));
    }
  };

  const updateCqQuestion = (index: number, updates: Partial<CqQuestionInput>) => {
    setCqTotalMarksOverride(null);
    setCqQuestions((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], ...updates };
      return next;
    });
  };

  const removeCqQuestion = (index: number) => {
    setCqTotalMarksOverride(null);
    setCqQuestions((prev) => {
      const filtered = prev.filter((_, i) => i !== index);
      return filtered.map((q, idx) => ({ ...q, questionNumber: idx + 1 }));
    });
  };

  // Calculate CQ Total
  const calculatedCqTotal = cqQuestions.reduce((sum, q) => sum + (Number(q.marks) || 0), 0);
  const effectiveCqTotal =
    cqTotalMarksOverride !== null ? Number(cqTotalMarksOverride) || 0 : calculatedCqTotal;

  // Submit Handler
  const handleSubmit = async (targetStatus: 'DRAFT' | 'PUBLISHED') => {
    setFormError('');

    if (!title.trim()) {
      setFormError('Exam title is required');
      return;
    }

    if (!classroomId) {
      setFormError('Please select a classroom for this examination');
      return;
    }

    if (durationMinutes < 1) {
      setFormError('Duration must be at least 1 minute');
      return;
    }

    if (startTime && endTime && new Date(startTime) >= new Date(endTime)) {
      setFormError('Exam end date & time must be after start date & time');
      return;
    }

    const parsedMcqMarks = parseFloat(mcqMarks);
    const parsedNegMarks = parseFloat(negativeMarks);

    setSubmitting(true);

    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        classroomId,
        startTime: startTime ? new Date(startTime).toISOString() : null,
        endTime: endTime ? new Date(endTime).toISOString() : null,
        durationMinutes: Number(durationMinutes),
        mcqMarks: Number.isFinite(parsedMcqMarks) ? Math.max(0.1, parsedMcqMarks) : 1.0,
        negativeMarks: Number.isFinite(parsedNegMarks) ? Math.max(0, parsedNegMarks) : 0.25,
        cqTotalMarks: effectiveCqTotal,
        questionPaperUrl,
        questionPaperType,
        questionPaperName,
        status: targetStatus,
        optionsPerMcqGlobal,
        lockdownEnabled,
        maxViolations: Math.min(10, Math.max(1, Number(maxViolations) || 2)),
        lockdownWarningMessage: lockdownWarningMessage.trim() || null,
        autoSubmitOnViolation,
        mcqQuestions,
        cqQuestions,
      };

      const url = mode === 'create' ? '/api/admin/exams' : `/api/admin/exams/${initialData?.id}`;
      const method = mode === 'create' ? 'POST' : 'PUT';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save exam');

      if (redirectTo) {
        router.push(redirectTo);
      } else if (typeof window !== 'undefined' && window.location.pathname.startsWith('/teacher')) {
        router.push(`/teacher/classrooms/${classroomId}`);
      } else {
        router.push('/admin/exams');
      }
    } catch (err: any) {
      setFormError(err.message || 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            {mode === 'create' ? 'Create New Exam' : 'Edit Exam'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Configure question paper, MCQ answer keys with negative marking, and CQ marks
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => handleSubmit('DRAFT')}
            disabled={submitting}
            className="px-4 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 font-medium rounded-xl text-sm transition-all"
          >
            Save as Draft
          </button>
          <button
            type="button"
            onClick={() => handleSubmit('PUBLISHED')}
            disabled={submitting}
            className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-xl shadow-md shadow-blue-500/20 text-sm transition-all flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            {mode === 'create' ? 'Publish Exam' : 'Update & Publish'}
          </button>
        </div>
      </div>

      {formError && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-sm text-red-600 dark:text-red-400 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {formError}
        </div>
      )}

      {/* Basic Settings Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 mb-8 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
          <FileText className="w-5 h-5 text-blue-600" />
          Exam Information (সাধারণ তথ্য)
        </h2>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-400 mb-1.5">
              Exam Title / পরীক্ষার নাম *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. HSC Physics Model Test 2026 (পদার্থবিজ্ঞান মডেল টেস্ট)"
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-400 mb-1.5">
              Description / Instructions (নির্দেশনা)
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Read questions carefully. Calculator allowed. Answer all MCQs and upload handwritten solutions for CQs."
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-400 mb-1.5 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                Duration (Minutes) *
              </label>
              <input
                type="number"
                min="1"
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(parseInt(e.target.value, 10) || 1)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-400 mb-1.5">
                Marks per MCQ (+) *
              </label>
              <input
                type="number"
                step="0.25"
                min="0.1"
                value={mcqMarks}
                onChange={(e) => setMcqMarks(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-400 mb-1.5">
                Negative Mark per Wrong (-)
              </label>
              <input
                type="number"
                step="0.05"
                min="0"
                value={negativeMarks}
                onChange={(e) => setNegativeMarks(e.target.value)}
                placeholder="Default: 0.25"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <span className="text-[11px] text-slate-400 mt-0.5 block">
                Default: 0.25 (set 0 for no penalty)
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-400 mb-1.5">
                CQ Total Marks
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                value={cqTotalMarksOverride !== null ? cqTotalMarksOverride : calculatedCqTotal}
                onChange={(e) => setCqTotalMarksOverride(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <span className="text-[11px] text-slate-400 mt-0.5 block">
                Auto-summed from CQ rows ({calculatedCqTotal})
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Classroom Assignment & Availability Schedule Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 mb-8 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-2 flex items-center gap-2">
          <GraduationCap className="w-5 h-5 text-blue-600" />
          Classroom Assignment & Schedule
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
          Only enrolled and approved students in the selected classroom will be able to access this exam.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Classroom Dropdown */}
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-400 mb-1.5">
              Classroom *
            </label>
            {loadingClassrooms ? (
              <div className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs text-slate-400">
                Loading classrooms...
              </div>
            ) : classrooms.length === 0 ? (
              <div className="p-3 rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-800 dark:text-amber-300">
                No classrooms found.{' '}
                <Link href="/teacher/classrooms" className="underline font-bold">
                  Create a classroom first
                </Link>
                .
              </div>
            ) : (
              <select
                value={classroomId}
                onChange={(e) => setClassroomId(e.target.value)}
                required
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">-- Select Classroom --</option>
                {classrooms.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.subject} • {c.joinCode})
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Start Time */}
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-400 mb-1.5 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              Available From (Optional)
            </label>
            <input
              type="datetime-local"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <span className="text-[11px] text-slate-400 mt-1 block">
              Leave blank to open immediately on publish
            </span>
          </div>

          {/* End Time */}
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-400 mb-1.5 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              Available Until / Deadline (Optional)
            </label>
            <input
              type="datetime-local"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <span className="text-[11px] text-slate-400 mt-1 block">
              Leave blank for no closing deadline
            </span>
          </div>
        </div>
      </div>

      {/* Examination Lockdown & Anti-Cheating Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 mb-8 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-2 flex items-center gap-2">
          <ShieldAlert className="w-5 h-5 text-amber-600" />
          Examination Lockdown &amp; Anti-Cheating
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
          Monitor tab switches, window focus loss, fullscreen exits, and page-leave attempts during an active exam with server-side violation tracking. Note: web browsers can detect focus/tab switches on the active browser session, but cannot prevent external devices or OS screenshots.
        </p>

        <div className="space-y-4">
          <div className="flex flex-wrap gap-6">
            <label className="flex items-center gap-2.5 text-sm font-medium text-slate-800 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={lockdownEnabled}
                onChange={(e) => setLockdownEnabled(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4"
              />
              Enable Examination Lockdown
            </label>

            {lockdownEnabled && (
              <label className="flex items-center gap-2.5 text-sm font-medium text-slate-800 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoSubmitOnViolation}
                  onChange={(e) => setAutoSubmitOnViolation(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4"
                />
                Auto-submit &amp; terminate exam on reaching max violations
              </label>
            )}
          </div>

          {lockdownEnabled && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-2">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-400 mb-1.5">
                  Max Allowed Violations
                </label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={maxViolations}
                  onChange={(e) =>
                    setMaxViolations(Math.min(10, Math.max(1, parseInt(e.target.value, 10) || 2)))
                  }
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-mono font-bold focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <span className="text-[11px] text-slate-400 mt-1 block">
                  Default: 2 (1st triggers warning, 2nd terminates)
                </span>
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-400 mb-1.5">
                  Custom Warning Message (Optional)
                </label>
                <input
                  type="text"
                  value={lockdownWarningMessage}
                  onChange={(e) => setLockdownWarningMessage(e.target.value)}
                  placeholder="You have left the examination environment. If you do this again, your examination will be automatically submitted and terminated."
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Question Paper Upload Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 mb-8 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-2 flex items-center gap-2">
          <Upload className="w-5 h-5 text-indigo-600" />
          Upload Question Paper (প্রশ্নপত্র আপলোড - PDF বা Word)
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
          Upload question paper as PDF (.pdf) or Word (.docx). Max size: 20 MB. This file will be displayed in the left panel during the exam.
        </p>

        {questionPaperUrl ? (
          <div className="flex items-center justify-between p-4 rounded-xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold uppercase text-xs">
                {questionPaperType || 'FILE'}
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {questionPaperName || 'Uploaded Question Paper'}
                </p>
                {paperPreviewUrl ? (
                  <a
                    href={paperPreviewUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    View uploaded file (time-limited link)
                  </a>
                ) : (
                  <span className="text-xs text-slate-500">Stored in private cloud bucket</span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setQuestionPaperUrl(null);
                setQuestionPaperType(null);
                setQuestionPaperName(null);
              }}
              className="text-xs text-red-600 hover:text-red-700 dark:text-red-400 font-semibold px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
            >
              Replace / Remove
            </button>
          </div>
        ) : (
          <div>
            <label
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingPaper(true);
              }}
              onDragLeave={() => setIsDraggingPaper(false)}
              onDrop={async (e) => {
                e.preventDefault();
                setIsDraggingPaper(false);
                const file = e.dataTransfer.files?.[0];
                if (file) await uploadPaperFile(file);
              }}
              className={`flex flex-col items-center justify-center w-full h-36 border-2 border-dashed rounded-2xl cursor-pointer transition-all ${
                isDraggingPaper
                  ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/30'
                  : 'border-slate-300 dark:border-slate-700 hover:border-blue-500 hover:bg-slate-50 dark:hover:bg-slate-800/40'
              }`}
            >
              <div className="flex flex-col items-center justify-center pt-5 pb-6">
                <Upload className="w-8 h-8 text-slate-400 mb-2" />
                <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  Click to browse or drag and drop question paper
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Supported formats: PDF (.pdf) or Word (.docx) (Up to 20MB)
                </p>
              </div>
              <input
                type="file"
                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={handlePaperUpload}
                disabled={uploadingPaper}
                className="hidden"
              />
            </label>
            {uploadingPaper && (
              <p className="text-xs text-blue-600 mt-2 font-medium animate-pulse">
                Uploading question paper...
              </p>
            )}
            {uploadError && (
              <p className="text-xs text-red-600 mt-2 font-medium">
                {uploadError}
              </p>
            )}
          </div>
        )}
      </div>

      {/* MCQ Answer Key Configuration Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 mb-8 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-emerald-600" />
              MCQ Answer Keys (উত্তরমালা)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Select correct option and provide optional explanation for instant grading & student review
            </p>
          </div>

          {/* Quick +/- controls and global option count */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Options per MCQ global */}
            <div className="flex items-center gap-2 text-xs bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-xl">
              <span className="font-semibold text-slate-600 dark:text-slate-400">
                Default Options:
              </span>
              <select
                value={optionsPerMcqGlobal}
                onChange={(e) => handleGlobalOptionsChange(parseInt(e.target.value, 10))}
                className="bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-200 rounded px-2 py-0.5 border border-slate-300 dark:border-slate-600 font-semibold focus:outline-none"
              >
                <option value={2}>2 (A, B)</option>
                <option value={3}>3 (A, B, C)</option>
                <option value={4}>4 (A, B, C, D)</option>
                <option value={5}>5 (A, B, C, D, E)</option>
                <option value={6}>6 (A, B, C, D, E, F)</option>
              </select>
            </div>

            {/* +/- MCQs counter */}
            <div className="flex items-center border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden bg-slate-50 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setMcqCount(mcqQuestions.length - 1)}
                className="p-2 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors"
                title="Decrease MCQs"
              >
                <Minus className="w-4 h-4" />
              </button>
              <div className="px-3 text-xs font-bold font-mono text-slate-800 dark:text-slate-200">
                {mcqQuestions.length} MCQs
              </div>
              <button
                type="button"
                onClick={() => setMcqCount(mcqQuestions.length + 1)}
                className="p-2 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors"
                title="Increase MCQs"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* MCQ Answer Key Table / List */}
        <div className="space-y-3">
          {mcqQuestions.map((q, idx) => {
            const availableOptions = OPTION_LETTERS.slice(0, q.numOptions);

            return (
              <div
                key={q.questionNumber}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 hover:border-slate-300 dark:hover:border-slate-700 transition-all flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3 shrink-0">
                  <span className="w-8 h-8 rounded-lg bg-blue-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
                    Q{q.questionNumber}
                  </span>

                  {/* Options bubbles selector */}
                  <div className="flex items-center gap-1.5">
                    {availableOptions.map((opt) => {
                      const isSelected = q.correctOption === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => updateMcqQuestion(idx, { correctOption: opt })}
                          className={`w-8 h-8 rounded-full font-bold text-xs transition-all flex items-center justify-center ${
                            isSelected
                              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30 ring-2 ring-emerald-400'
                              : 'bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-600'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Explanation text box */}
                <div className="flex-1 flex items-center gap-3">
                  <input
                    type="text"
                    value={q.explanation}
                    onChange={(e) => updateMcqQuestion(idx, { explanation: e.target.value })}
                    placeholder="Solution / Explanation (optional, supports English & বাংলা)"
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />

                  {/* Per question options count */}
                  <select
                    value={q.numOptions}
                    onChange={(e) => {
                      const count = parseInt(e.target.value, 10);
                      const allowed = OPTION_LETTERS.slice(0, count);
                      const correct = allowed.includes(q.correctOption)
                        ? q.correctOption
                        : allowed[0];
                      updateMcqQuestion(idx, { numOptions: count, correctOption: correct });
                    }}
                    title="Number of options for this question"
                    className="text-xs bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-600 rounded-lg px-2 py-1 focus:outline-none"
                  >
                    <option value={2}>2 Opt</option>
                    <option value={3}>3 Opt</option>
                    <option value={4}>4 Opt</option>
                    <option value={5}>5 Opt</option>
                    <option value={6}>6 Opt</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => removeMcqQuestion(idx)}
                    className="text-slate-400 hover:text-red-500 p-1 transition-colors"
                    title="Remove question"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setMcqCount(mcqQuestions.length + 1)}
          className="mt-4 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 rounded-lg transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Next Question (Q{mcqQuestions.length + 1})
        </button>
      </div>

      {/* Creative Questions (CQ) Section */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 mb-8 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <FileText className="w-5 h-5 text-indigo-600" />
              Creative Questions (সৃজনশীল প্রশ্ন - CQ)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Configure creative questions where students will upload answer scripts / files
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Total CQ Marks: <span className="text-blue-600 dark:text-blue-400 font-bold font-mono text-sm">{calculatedCqTotal}</span>
            </div>

            <div className="flex items-center border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden bg-slate-50 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setCqCount(cqQuestions.length - 1)}
                className="p-2 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors"
                title="Decrease CQs"
              >
                <Minus className="w-4 h-4" />
              </button>
              <div className="px-3 text-xs font-bold font-mono text-slate-800 dark:text-slate-200">
                {cqQuestions.length} CQs
              </div>
              <button
                type="button"
                onClick={() => setCqCount(cqQuestions.length + 1)}
                className="p-2 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors"
                title="Increase CQs"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {cqQuestions.length === 0 ? (
          <p className="text-sm text-slate-400 italic text-center py-4">
            No Creative Questions configured. Click &quot;Add CQ&quot; if this exam includes CQs.
          </p>
        ) : (
          <div className="space-y-3">
            {cqQuestions.map((cq, idx) => (
              <div
                key={cq.questionNumber}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 hover:border-slate-300 dark:hover:border-slate-700 transition-all flex flex-col sm:flex-row items-center gap-3"
              >
                <span className="w-10 h-8 rounded-lg bg-indigo-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
                  CQ {cq.questionNumber}
                </span>

                <input
                  type="text"
                  value={cq.title}
                  onChange={(e) => updateCqQuestion(idx, { title: e.target.value })}
                  placeholder="Question title / topic (e.g. বলবিদ্যা ও গতিসূত্র)"
                  className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />

                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold">
                    Marks:
                  </span>
                  <input
                    type="number"
                    min="1"
                    value={cq.marks}
                    onChange={(e) =>
                      updateCqQuestion(idx, { marks: parseFloat(e.target.value) || 0 })
                    }
                    className="w-20 px-2 py-1 text-xs text-center rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-mono font-bold focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />

                  <button
                    type="button"
                    onClick={() => removeCqQuestion(idx)}
                    className="text-slate-400 hover:text-red-500 p-1 transition-colors"
                    title="Remove CQ"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={() => setCqCount(cqQuestions.length + 1)}
          className="mt-4 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 hover:bg-indigo-100 rounded-lg transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Creative Question (CQ {cqQuestions.length + 1})
        </button>
      </div>

      {/* Action Buttons Footer */}
      <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => handleSubmit('DRAFT')}
          disabled={submitting}
          className="px-5 py-2.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 font-medium rounded-xl text-sm transition-all"
        >
          Save as Draft
        </button>
        <button
          type="button"
          onClick={() => handleSubmit('PUBLISHED')}
          disabled={submitting}
          className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-xl shadow-md shadow-blue-500/20 text-sm transition-all flex items-center gap-2"
        >
          <Save className="w-4 h-4" />
          {mode === 'create' ? 'Publish Exam' : 'Update & Publish'}
        </button>
      </div>
    </div>
  );
}
