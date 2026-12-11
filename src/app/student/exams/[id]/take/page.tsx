'use client';

import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthContext';
import PdfViewer from '@/components/PdfViewer';
import {
  Clock,
  Save,
  CheckCircle,
  AlertTriangle,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  FileText,
  Upload,
  Trash2,
  Bookmark,
  Check,
  X,
  Eye,
  Maximize2,
  ChevronRight,
  Layers,
  ShieldAlert,
  WifiOff,
  Lock,
} from 'lucide-react';

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

interface McqQuestionItem {
  questionNumber: number;
  numOptions: number;
}

interface CqQuestionItem {
  questionNumber: number;
  title: string | null;
  marks: number;
}

interface CqFile {
  id: string;
  cqQuestionNumber: number;
  fileName: string;
  fileUrl: string;
  fileType: string;
  fileSize: number;
  uploadedAt: string;
}

export default function TakeExamPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const params = useParams();
  const examId = params?.id as string;

  // Exam and submission data
  const [exam, setExam] = useState<any>(null);
  const [submission, setSubmission] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Split-screen state
  const [splitPercent, setSplitPercent] = useState(50);
  const isDraggingRef = useRef(false);
  const [mobileTab, setMobileTab] = useState<'paper' | 'answers'>('answers');

  // Section tabs on right panel: 'mcq' | 'cq'
  const [sectionTab, setSectionTab] = useState<'mcq' | 'cq'>('mcq');

  // Student answer state: { [qNum]: "A" | "B" ... }
  const [answers, setAnswers] = useState<Record<number, string>>({});
  // Marked for review array: [1, 3, ...]
  const [markedForReview, setMarkedForReview] = useState<number[]>([]);
  // Uploaded CQ files list
  const [cqFiles, setCqFiles] = useState<CqFile[]>([]);

  // Timer state
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);

  // Examination Lockdown / Anti-Cheating state
  const [violationCount, setViolationCount] = useState<number>(0);
  const [lockdownWarning, setLockdownWarning] = useState<string | null>(null);
  const [showWarningModal, setShowWarningModal] = useState(false);
  const [terminatedMessage, setTerminatedMessage] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isOffline, setIsOffline] = useState(false);

  // Autosave state
  const [autosaveStatus, setAutosaveStatus] = useState<'saved' | 'saving' | 'error'>('saved');
  const answersRef = useRef(answers);
  const markedRef = useRef(markedForReview);
  const initCalledForRef = useRef<string | null>(null);
  const isSubmittingRef = useRef(false);
  const terminatedRef = useRef(false);
  const isOfflineRef = useRef(false);
  const isUnloadingRef = useRef(false);
  const filePickerActiveRef = useRef(false);
  const episodeActiveRef = useRef<string | null>(null);
  const wasFullscreenRef = useRef(false);
  answersRef.current = answers;
  markedRef.current = markedForReview;
  isSubmittingRef.current = isSubmitting;
  terminatedRef.current = Boolean(terminatedMessage);
  isOfflineRef.current = isOffline;

  // Question paper viewing & zoom
  const [zoomLevel, setZoomLevel] = useState(100);
  const [docxHtml, setDocxHtml] = useState<string | null>(null);
  const [loadingDocx, setLoadingDocx] = useState(false);

  // CQ file uploading progress by CQ number: { [cqNum]: number | null }
  const [uploadProgressCq, setUploadProgressCq] = useState<Record<number, number | null>>({});
  const [dragOverCq, setDragOverCq] = useState<Record<number, boolean>>({});
  const [previewFile, setPreviewFile] = useState<CqFile | null>(null);

  // Load exam and start/resume submission
  const initExam = async () => {
    try {
      setLoading(true);
      setError('');

      // 1. Fetch exam public details (without answer keys)
      const res = await fetch(`/api/student/exams/${examId}`);
      if (res.status === 401) {
        router.push('/login');
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to load exam');
      }

      setExam(data.exam);

      if (data.exam.mcqQuestions.length === 0 && data.exam.cqQuestions.length > 0) {
        setSectionTab('cq');
      }

      // If student already finished, redirect to result
      if (data.submission?.status === 'SUBMITTED' || data.submission?.status === 'GRADED') {
        router.push(`/student/exams/${examId}/result?submissionId=${data.submission.id}`);
        return;
      }

      // If active submission exists, restore state including persistent violation count
      if (data.submission && data.submission.status === 'IN_PROGRESS') {
        setSubmission(data.submission);
        setAnswers(data.submission.answers || {});
        setMarkedForReview(data.submission.markedForReview || []);
        setCqFiles(data.submission.cqFiles || []);
        setRemainingSeconds(data.submission.remainingSeconds ?? data.exam.durationMinutes * 60);
        const existingViolations = data.submission.violationCount || 0;
        setViolationCount(existingViolations);
        if (existingViolations > 0 && data.exam.lockdownEnabled) {
          const maxV = data.exam.maxViolations || 2;
          const persistedMsg =
            data.exam.lockdownWarningMessage?.trim()
              ? `Warning ${existingViolations}/${maxV}: ${data.exam.lockdownWarningMessage.trim()}`
              : existingViolations === 1 && maxV === 2
              ? 'Warning 1/2: You have left the examination environment. If you do this again, your examination will be automatically submitted and terminated.'
              : `Warning ${existingViolations}/${maxV}: You have left the examination environment (${Math.max(
                  0,
                  maxV - existingViolations
                )} warning(s) remaining).`;
          setLockdownWarning(persistedMsg);
        }
      } else {
        // Start new submission
        const startRes = await fetch(`/api/student/exams/${examId}/start`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        });
        const startData = await startRes.json();
        if (!startRes.ok) {
          throw new Error(startData.error || 'Failed to start exam session');
        }

        setSubmission(startData.submission);
        setRemainingSeconds(startData.remainingSeconds);
        setViolationCount(startData.submission?.violationCount || 0);
      }

      // If question paper is docx, fetch HTML conversion securely via examId
      if (data.exam.questionPaperType === 'docx' && data.exam.questionPaperUrl) {
        loadDocxPreview(data.exam.id);
      }
    } catch (err: any) {
      setError(err.message || 'Error loading exam');
    } finally {
      setLoading(false);
    }
  };

  const loadDocxPreview = async (targetExamId: string) => {
    setLoadingDocx(true);
    try {
      const res = await fetch(`/api/docx-preview?examId=${encodeURIComponent(targetExamId)}`);
      const data = await res.json();
      if (data.html) {
        setDocxHtml(data.html);
      }
    } catch (e) {
      console.error('Failed to load docx preview', e);
    } finally {
      setLoadingDocx(false);
    }
  };

  useEffect(() => {
    if (!authLoading) {
      if (!user) {
        router.push('/login');
        return;
      }
      const key = `${user.id}:${examId}`;
      if (examId && initCalledForRef.current !== key) {
        initCalledForRef.current = key;
        initExam();
      }
    }
  }, [user, authLoading, examId]);

  // Countdown timer effect
  useEffect(() => {
    if (remainingSeconds === null || isSubmitting || terminatedMessage) return;

    if (remainingSeconds <= 0) {
      handleAutoSubmit('Time has expired! Submitting your exam automatically...');
      return;
    }

    const interval = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev === null || prev <= 1) {
          clearInterval(interval);
          handleAutoSubmit('Time has expired! Submitting your exam automatically...');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [remainingSeconds, isSubmitting, terminatedMessage]);

  // Periodic autosave every 5 seconds
  useEffect(() => {
    if (!submission || isSubmitting || terminatedMessage) return;

    const interval = setInterval(async () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setAutosaveStatus('error');
        return;
      }
      try {
        setAutosaveStatus('saving');
        const res = await fetch(`/api/student/exams/${examId}/autosave`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            answers: answersRef.current,
            markedForReview: markedRef.current,
          }),
        });

        const data = await res.json();
        if (data.terminated) {
          setTerminatedMessage(
            'Your examination has been automatically submitted because you violated the examination rules twice.'
          );
          setIsSubmitting(true);
          return;
        }
        if (data.timeExpired) {
          handleAutoSubmit('Exam time is up.');
          return;
        }
        setAutosaveStatus('saved');
      } catch {
        setAutosaveStatus('error');
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [submission, examId, isSubmitting, terminatedMessage]);

  // Network connectivity listener (prevent offline drops from causing false cheating flags)
  useEffect(() => {
    const handleOffline = () => setIsOffline(true);
    const handleOnline = () => setIsOffline(false);
    if (typeof window !== 'undefined') {
      setIsOffline(!navigator.onLine);
      window.addEventListener('offline', handleOffline);
      window.addEventListener('online', handleOnline);
      return () => {
        window.removeEventListener('offline', handleOffline);
        window.removeEventListener('online', handleOnline);
      };
    }
  }, []);

  // Examination Lockdown: report focus loss / tab switch / fullscreen exit cleanly to server
  const reportLockdownViolation = useCallback(
    async (violationType: string, details: string) => {
      if (
        terminatedRef.current ||
        isSubmittingRef.current ||
        isUnloadingRef.current ||
        isOfflineRef.current ||
        (typeof navigator !== 'undefined' && !navigator.onLine)
      ) {
        return;
      }
      if (filePickerActiveRef.current && document.visibilityState === 'visible') {
        return;
      }

      if (!episodeActiveRef.current) {
        episodeActiveRef.current = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      }
      const episodeId = episodeActiveRef.current;

      try {
        const res = await fetch(`/api/student/exams/${examId}/violation`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            violationType,
            details,
            episodeId,
            answers: answersRef.current,
            markedForReview: markedRef.current,
          }),
        });
        if (!res.ok) return;
        const data = await res.json();

        if (typeof data.violationCount === 'number') {
          setViolationCount(data.violationCount);
        }

        if (data.terminated) {
          setIsSubmitting(true);
          setShowSubmitModal(false);
          setShowWarningModal(false);
          setTerminatedMessage(
            data.message ||
              'Your examination has been automatically submitted because you violated the examination rules twice.'
          );
          if (data.submission) {
            setSubmission((prev: any) => ({ ...prev, ...data.submission }));
          }
        } else if (data.message && (data.recorded || data.violationCount > 0)) {
          setLockdownWarning(data.message);
          setShowWarningModal(true);
        }
      } catch {
        // Network drops / aborted requests during disconnection never count as cheating violations
      }
    },
    [examId]
  );

  // Attach desktop + mobile browser lockdown event listeners
  useEffect(() => {
    if (
      !submission ||
      submission.status !== 'IN_PROGRESS' ||
      !exam?.lockdownEnabled ||
      isSubmitting ||
      terminatedMessage
    ) {
      return;
    }

    let blurTimeout: ReturnType<typeof setTimeout> | null = null;

    const resetEpisodeWhenFocused = () => {
      filePickerActiveRef.current = false;
      if (document.visibilityState === 'visible' && document.hasFocus()) {
        episodeActiveRef.current = null;
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        reportLockdownViolation('TAB_SWITCH', 'Switched tab, minimized browser, or switched app');
      } else {
        resetEpisodeWhenFocused();
      }
    };

    const handleWindowBlur = () => {
      if (blurTimeout) clearTimeout(blurTimeout);
      blurTimeout = setTimeout(() => {
        if (filePickerActiveRef.current && document.visibilityState === 'visible') {
          return;
        }
        if (document.visibilityState === 'hidden' || !document.hasFocus()) {
          reportLockdownViolation('WINDOW_BLUR', 'Window lost focus or switched application');
        }
      }, 150);
    };

    const handleWindowFocus = () => {
      if (blurTimeout) clearTimeout(blurTimeout);
      resetEpisodeWhenFocused();
    };

    const handleFullscreenChange = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      if (active) {
        wasFullscreenRef.current = true;
      } else if (wasFullscreenRef.current) {
        reportLockdownViolation('FULLSCREEN_EXIT', 'Exited examination fullscreen mode');
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('focus', handleWindowFocus);
    document.addEventListener('fullscreenchange', handleFullscreenChange);

    return () => {
      if (blurTimeout) clearTimeout(blurTimeout);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('focus', handleWindowFocus);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, [submission, exam?.lockdownEnabled, isSubmitting, terminatedMessage, reportLockdownViolation]);

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
        wasFullscreenRef.current = true;
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Fullscreen may be restricted on some mobile browsers (e.g. iOS Safari)
    }
  };

  // Prevent accidental page leave / reload (does not itself auto-trigger cheating violation on reload)
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      isUnloadingRef.current = true;
      if (!isSubmitting && !terminatedMessage) {
        e.preventDefault();
        e.returnValue = '';
      }
      setTimeout(() => {
        isUnloadingRef.current = false;
      }, 2000);
    };

    const handleLinkClick = (e: MouseEvent) => {
      if (isSubmittingRef.current || terminatedRef.current) return;
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest('a[href]') as HTMLAnchorElement | null;
      if (anchor && anchor.getAttribute('href')?.startsWith('/') && !anchor.download) {
        const ok = window.confirm(
          'Leaving this examination page will pause your work. Are you sure you want to navigate away?'
        );
        if (!ok) {
          e.preventDefault();
          e.stopPropagation();
        }
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    document.addEventListener('click', handleLinkClick, true);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      document.removeEventListener('click', handleLinkClick, true);
    };
  }, [isSubmitting, terminatedMessage]);

  // Resizable split divider mouse drag handlers
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    isDraggingRef.current = true;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const handleMouseMove = (moveEvent: MouseEvent) => {
      if (!isDraggingRef.current) return;
      const windowWidth = window.innerWidth;
      const newPercent = (moveEvent.clientX / windowWidth) * 100;
      if (newPercent >= 20 && newPercent <= 80) {
        setSplitPercent(newPercent);
      }
    };

    const handleMouseUp = () => {
      isDraggingRef.current = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  }, []);

  // Answer selection
  const handleSelectOption = (qNum: number, opt: string) => {
    setAnswers((prev) => ({
      ...prev,
      [qNum]: opt,
    }));
  };

  const handleClearAnswer = (qNum: number) => {
    setAnswers((prev) => {
      const next = { ...prev };
      delete next[qNum];
      return next;
    });
  };

  const toggleMarkForReview = (qNum: number) => {
    setMarkedForReview((prev) =>
      prev.includes(qNum) ? prev.filter((n) => n !== qNum) : [...prev, qNum]
    );
  };

  // CQ File Upload handler with Signed direct-to-Supabase PUT (up to 20 MB) + real XHR progress
  const uploadSingleCqFile = async (cqQuestionNumber: number, file: File): Promise<CqFile> => {
    const signRes = await fetch(`/api/student/exams/${examId}/upload-cq`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'sign',
        cqQuestionNumber,
        fileName: file.name,
        fileSize: file.size,
      }),
    });

    if (signRes.ok) {
      const signData = await signRes.json();

      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('PUT', signData.uploadUrl);
        xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');

        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable) {
            const pct = Math.round((event.loaded / event.total) * 100);
            setUploadProgressCq((prev) => ({ ...prev, [cqQuestionNumber]: pct }));
          }
        };

        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve();
          } else {
            reject(new Error('Failed to upload CQ file to private cloud storage'));
          }
        };

        xhr.onerror = () => reject(new Error('Network error during upload'));
        xhr.send(file);
      });

      const confirmRes = await fetch(`/api/student/exams/${examId}/upload-cq`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'confirm',
          cqQuestionNumber,
          fileName: file.name,
          fileSize: file.size,
          storageRef: signData.storageRef,
        }),
      });
      const confirmData = await confirmRes.json();
      if (!confirmRes.ok || !confirmData.file) {
        throw new Error(confirmData.error || 'Failed to register uploaded CQ file');
      }
      return confirmData.file;
    }

    if (signRes.status !== 500) {
      const errData = await signRes.json().catch(() => ({}));
      throw new Error(errData.error || 'Upload failed');
    }

    return new Promise((resolve, reject) => {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('cqQuestionNumber', cqQuestionNumber.toString());

      const xhr = new XMLHttpRequest();
      xhr.open('POST', `/api/student/exams/${examId}/upload-cq`);

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          const pct = Math.round((event.loaded / event.total) * 100);
          setUploadProgressCq((prev) => ({ ...prev, [cqQuestionNumber]: pct }));
        }
      };

      xhr.onload = () => {
        try {
          const data = JSON.parse(xhr.responseText);
          if (xhr.status >= 200 && xhr.status < 300 && data.file) {
            resolve(data.file);
          } else {
            reject(new Error(data.error || 'Upload failed'));
          }
        } catch {
          reject(new Error('Upload failed'));
        }
      };

      xhr.onerror = () => reject(new Error('Network error during upload'));
      xhr.send(formData);
    });
  };

  const handleCqFileUpload = async (cqQuestionNumber: number, files: FileList | null) => {
    if (!files || files.length === 0) return;

    setUploadProgressCq((prev) => ({ ...prev, [cqQuestionNumber]: 0 }));

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (file.size > 20 * 1024 * 1024) {
        alert(`File "${file.name}" exceeds the 20MB limit.`);
        continue;
      }

      try {
        const uploadedFile = await uploadSingleCqFile(cqQuestionNumber, file);
        setCqFiles((prev) => [...prev, uploadedFile]);
      } catch (err: any) {
        alert(err.message || `Failed to upload ${file.name}`);
      }
    }

    setUploadProgressCq((prev) => ({ ...prev, [cqQuestionNumber]: null }));
  };

  // Remove CQ file
  const handleRemoveCqFile = async (fileId: string) => {
    try {
      const res = await fetch(`/api/student/exams/${examId}/cq-file/${fileId}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to delete file');
      }
      setCqFiles((prev) => prev.filter((f) => f.id !== fileId));
    } catch (err: any) {
      alert(err.message || 'Failed to remove file');
    }
  };

  // Submit Exam
  const handleAutoSubmit = (msg?: string) => {
    if (isSubmitting) return;
    if (msg) alert(msg);
    performSubmit();
  };

  const performSubmit = async () => {
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/student/exams/${examId}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          answers,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Submission failed');

      router.push(
        `/student/exams/${examId}/result${
          data.submission?.id ? `?submissionId=${data.submission.id}` : ''
        }`
      );
    } catch (err: any) {
      alert(err.message || 'Error submitting exam');
      setIsSubmitting(false);
      setShowSubmitModal(false);
    }
  };

  const scrollToQuestion = (qNum: number) => {
    setSectionTab('mcq');
    setMobileTab('answers');
    const el = document.getElementById(`mcq-card-${qNum}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('ring-2', 'ring-blue-500');
      setTimeout(() => el.classList.remove('ring-2', 'ring-blue-500'), 1500);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 bg-slate-900 text-white">
        <div className="flex flex-col items-center gap-3">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-500" />
          <p className="text-sm font-medium">Loading exam hall session...</p>
        </div>
      </div>
    );
  }

  if (error || !exam) {
    return (
      <div className="max-w-md mx-auto my-12 p-8 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <p className="text-red-500 font-semibold">{error || 'Exam unavailable'}</p>
        <button
          onClick={() => router.push('/student/exams')}
          className="mt-4 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold"
        >
          Return to Student Dashboard
        </button>
      </div>
    );
  }

  // Format Timer
  const formatTimer = (sec: number) => {
    const hours = Math.floor(sec / 3600);
    const minutes = Math.floor((sec % 3600) / 60);
    const seconds = sec % 60;
    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    }
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  };

  const timerColor =
    remainingSeconds !== null && remainingSeconds <= 60
      ? 'text-red-500 animate-pulse font-extrabold'
      : remainingSeconds !== null && remainingSeconds <= 300
      ? 'text-amber-500 font-bold'
      : 'text-emerald-500 font-bold';

  const answeredCount = Object.keys(answers).length;
  const totalMcq = exam.mcqQuestions.length;
  const unansweredCount = totalMcq - answeredCount;
  const markedCount = markedForReview.length;

  return (
    <div className="flex-1 flex flex-col h-screen overflow-hidden bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Top Bar: Exam Title, Autosave indicator, Timer, Submit */}
      <div className="h-14 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 flex items-center justify-between shrink-0 z-20">
        <div className="flex items-center gap-3 truncate">
          <span className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white truncate">
            {exam.title}
          </span>
          <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-400 font-mono">
            <span>•</span>
            {isOffline ? (
              <span className="inline-flex items-center gap-1 text-amber-500 font-sans font-semibold">
                <WifiOff className="w-3.5 h-3.5" />
                Offline (no false violation)
              </span>
            ) : (
              <>
                <span
                  className={`inline-block w-2 h-2 rounded-full ${
                    autosaveStatus === 'saving'
                      ? 'bg-amber-400 animate-ping'
                      : autosaveStatus === 'saved'
                      ? 'bg-emerald-400'
                      : 'bg-red-400'
                  }`}
                />
                <span>{autosaveStatus === 'saving' ? 'Saving...' : 'Autosaved'}</span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {exam.lockdownEnabled && (
            <div
              className={`hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-xs font-bold ${
                violationCount > 0
                  ? 'bg-red-50 dark:bg-red-950/60 border-red-200 dark:border-red-900 text-red-700 dark:text-red-300'
                  : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900 text-amber-700 dark:text-amber-300'
              }`}
              title="Tab switches and focus loss are monitored on the server"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>
                Warnings: {violationCount}/{exam.maxViolations || 2}
              </span>
            </div>
          )}

          {exam.lockdownEnabled && (
            <button
              type="button"
              onClick={handleToggleFullscreen}
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              title="Toggle Fullscreen"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              {isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
            </button>
          )}

          {/* Countdown Timer */}
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            <Clock className={`w-4 h-4 ${timerColor}`} />
            <span className={`font-mono text-sm sm:text-base ${timerColor}`}>
              {remainingSeconds !== null ? formatTimer(remainingSeconds) : '--:--'}
            </span>
          </div>

          {/* Submit Button */}
          <button
            onClick={() => setShowSubmitModal(true)}
            disabled={isSubmitting}
            className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl text-xs sm:text-sm shadow-md shadow-emerald-500/20 transition-all flex items-center gap-1.5"
          >
            <CheckCircle className="w-4 h-4" />
            <span className="hidden sm:inline">Finish &</span> Submit
          </button>
        </div>
      </div>

      {/* Persistent Warning Banner after 1st Violation */}
      {lockdownWarning && !terminatedMessage && (
        <div className="bg-amber-500 text-slate-950 px-4 py-2 text-xs sm:text-sm font-bold flex items-center justify-between gap-3 shrink-0 z-20">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{lockdownWarning}</span>
          </div>
          <span className="font-mono text-xs bg-black/15 px-2 py-0.5 rounded-md shrink-0">
            {violationCount}/{exam.maxViolations || 2}
          </span>
        </div>
      )}

      {/* Mobile Tab Switcher (< 768px) */}
      <div className="flex md:hidden bg-slate-200 dark:bg-slate-800 p-1 border-b border-slate-300 dark:border-slate-700">
        <button
          onClick={() => setMobileTab('paper')}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all ${
            mobileTab === 'paper'
              ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-sm'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Question Paper (প্রশ্নপত্র)
        </button>
        <button
          onClick={() => setMobileTab('answers')}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all ${
            mobileTab === 'answers'
              ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-sm'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Answer Sheet (উত্তরপত্র)
        </button>
      </div>

      {/* Split Screen Workspace */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* LEFT PANEL: Question Paper Viewer */}
        <div
          style={{ width: `${splitPercent}%` }}
          className={`h-full flex flex-col bg-slate-50 dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 ${
            mobileTab === 'answers' ? 'hidden md:flex' : 'flex w-full md:w-auto'
          }`}
        >
          {/* Viewer Toolbar */}
          <div className="h-10 bg-slate-100 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 px-3 flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 shrink-0">
            <span className="font-semibold flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-blue-500" />
              {exam.questionPaperName || 'Question Paper'}
            </span>

            <div className="flex items-center gap-1">
              <button
                onClick={() => setZoomLevel((z) => Math.max(50, z - 15))}
                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700"
                title="Zoom Out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono text-[11px] w-10 text-center">{zoomLevel}%</span>
              <button
                onClick={() => setZoomLevel((z) => Math.min(200, z + 15))}
                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700"
                title="Zoom In"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setZoomLevel(100)}
                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700"
                title="Reset Zoom"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Paper Content Display */}
          <div className="flex-1 overflow-hidden flex flex-col">
            {exam.questionPaperType === 'pdf' && exam.questionPaperUrl ? (
              <PdfViewer url={exam.questionPaperUrl} zoomLevel={zoomLevel} />
            ) : exam.questionPaperType === 'docx' ? (
              <div className="flex-1 overflow-auto p-4 flex items-start justify-center">
                <div
                  style={{ transform: `scale(${zoomLevel / 100})`, transformOrigin: 'top center' }}
                  className="w-full max-w-3xl bg-white dark:bg-slate-900 p-8 rounded-xl shadow-md border border-slate-200 dark:border-slate-800 transition-transform"
                >
                  {loadingDocx ? (
                    <div className="p-8 text-center text-sm text-slate-400">
                      Converting & rendering Word document...
                    </div>
                  ) : docxHtml ? (
                    <div
                      className="docx-rendered-content text-slate-900 dark:text-slate-100"
                      dangerouslySetInnerHTML={{ __html: docxHtml }}
                    />
                  ) : (
                    <div className="text-center p-8 text-slate-500">
                      Question paper file is ready. You can also{' '}
                      <a
                        href={exam.questionPaperUrl}
                        download
                        className="text-blue-500 underline"
                      >
                        download it here
                      </a>
                      .
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex-1 overflow-auto p-12 text-center text-slate-400">
                <FileText className="w-12 h-12 mx-auto mb-2 opacity-50" />
                <p className="text-sm font-medium">No question paper uploaded for this exam.</p>
                <p className="text-xs mt-1">Please answer the questions in the right panel.</p>
              </div>
            )}
          </div>
        </div>

        {/* DRAGGABLE RESIZER HANDLE (Desktop only) */}
        <div
          onMouseDown={handleMouseDown}
          className="hidden md:flex w-2.5 bg-slate-200 dark:bg-slate-800 hover:bg-blue-500 dark:hover:bg-blue-600 cursor-col-resize items-center justify-center group shrink-0 transition-colors z-10"
          title="Drag to resize panels"
        >
          <div className="w-1 h-8 rounded-full bg-slate-400 group-hover:bg-white" />
        </div>

        {/* RIGHT PANEL: Answer Sheet (MCQ & CQ) */}
        <div
          className={`flex-1 h-full flex flex-col bg-white dark:bg-slate-900 ${
            mobileTab === 'paper' ? 'hidden md:flex' : 'flex'
          }`}
        >
          {/* Section Tabs: MCQ Section / CQ Section */}
          <div className="h-11 border-b border-slate-200 dark:border-slate-800 px-4 flex items-center justify-between shrink-0 bg-slate-50 dark:bg-slate-900/50">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setSectionTab('mcq')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                  sectionTab === 'mcq'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <span>MCQ Section</span>
                <span className="px-1.5 py-0.2 rounded-full bg-black/20 text-[10px]">
                  {answeredCount}/{totalMcq}
                </span>
              </button>

              {exam.cqQuestions.length > 0 && (
                <button
                  onClick={() => setSectionTab('cq')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                    sectionTab === 'cq'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  <span>CQ Section</span>
                  <span className="px-1.5 py-0.2 rounded-full bg-black/20 text-[10px]">
                    {cqFiles.length} files
                  </span>
                </button>
              )}
            </div>

            <span className="text-[11px] text-slate-500 font-mono">
              MCQ: +{exam.mcqMarks} / -{exam.negativeMarks}
            </span>
          </div>

          {/* Section Tab Content */}
          {sectionTab === 'mcq' ? (
            <div className="flex-1 flex flex-col overflow-hidden">
              {/* Question Palette Sticky Top */}
              <div className="p-3 bg-slate-50 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 shrink-0">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-xs">
                  <span className="font-bold text-slate-700 dark:text-slate-300">
                    Question Palette:
                  </span>
                  <div className="flex items-center gap-3 text-[11px]">
                    <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                      Answered ({answeredCount})
                    </span>
                    <span className="flex items-center gap-1 text-amber-600 dark:text-amber-400 font-medium">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                      Review ({markedCount})
                    </span>
                    <span className="flex items-center gap-1 text-slate-400 font-medium">
                      <span className="w-2.5 h-2.5 rounded-full bg-slate-300 dark:bg-slate-600" />
                      Unanswered ({unansweredCount})
                    </span>
                  </div>
                </div>

                {/* Question Numbers Grid */}
                <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pr-1">
                  {exam.mcqQuestions.map((q: McqQuestionItem) => {
                    const isAnswered = !!answers[q.questionNumber];
                    const isMarked = markedForReview.includes(q.questionNumber);

                    return (
                      <button
                        key={q.questionNumber}
                        onClick={() => scrollToQuestion(q.questionNumber)}
                        className={`w-7 h-7 rounded-lg text-xs font-bold font-mono transition-all relative flex items-center justify-center ${
                          isAnswered
                            ? 'bg-emerald-600 text-white shadow-sm'
                            : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-600'
                        }`}
                      >
                        {q.questionNumber}
                        {isMarked && (
                          <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-400 ring-2 ring-white dark:ring-slate-900" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* MCQ Answer Bubbles List */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {exam.mcqQuestions.map((q: McqQuestionItem) => {
                  const currentAns = answers[q.questionNumber];
                  const isMarked = markedForReview.includes(q.questionNumber);
                  const availableOptions = OPTION_LETTERS.slice(0, q.numOptions);

                  return (
                    <div
                      key={q.questionNumber}
                      id={`mcq-card-${q.questionNumber}`}
                      className={`p-4 rounded-2xl border transition-all ${
                        currentAns
                          ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/20 dark:bg-emerald-950/20'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-8 h-8 rounded-xl font-bold font-mono text-xs flex items-center justify-center ${
                              currentAns
                                ? 'bg-emerald-600 text-white'
                                : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            Q{q.questionNumber}
                          </span>
                          <span className="text-xs text-slate-400">
                            Select one option
                          </span>
                        </div>

                        {/* Mark for review & clear button */}
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => toggleMarkForReview(q.questionNumber)}
                            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                              isMarked
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            <Bookmark className="w-3.5 h-3.5" />
                            {isMarked ? 'Marked' : 'Review'}
                          </button>

                          {currentAns && (
                            <button
                              type="button"
                              onClick={() => handleClearAnswer(q.questionNumber)}
                              className="text-xs text-slate-400 hover:text-red-500 transition-colors p-1"
                              title="Clear answer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Bubbles */}
                      <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                        {availableOptions.map((opt) => {
                          const isSelected = currentAns === opt;
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => handleSelectOption(q.questionNumber, opt)}
                              className={`h-11 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-1.5 ${
                                isSelected
                                  ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25 ring-2 ring-blue-400'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              <span className="w-5 h-5 rounded-full border border-current flex items-center justify-center text-xs">
                                {opt}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* CQ SECTION */
            <div className="flex-1 overflow-y-auto p-4 space-y-6">
              <div className="p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-900 text-xs text-indigo-800 dark:text-indigo-300">
                <span className="font-bold">Creative Questions Instructions:</span> For each question, solve on paper, take clear photos or scans (PDF, PNG, JPG, or Word), and upload them below. You may upload multiple files per question.
              </div>

              {exam.cqQuestions.map((cq: CqQuestionItem) => {
                const files = cqFiles.filter(
                  (f) => f.cqQuestionNumber === cq.questionNumber
                );
                const progress = uploadProgressCq[cq.questionNumber] ?? null;
                const isUploading = progress !== null;
                const isDragging = !!dragOverCq[cq.questionNumber];

                return (
                  <div
                    key={cq.questionNumber}
                    className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm"
                  >
                    <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
                      <div className="flex items-center gap-2">
                        <span className="w-8 h-8 rounded-xl bg-indigo-600 text-white font-bold text-xs flex items-center justify-center">
                          CQ {cq.questionNumber}
                        </span>
                        <div>
                          <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                            {cq.title || `Creative Question ${cq.questionNumber}`}
                          </h4>
                          <span className="text-xs text-indigo-600 dark:text-indigo-400 font-mono">
                            Marks: {cq.marks}
                          </span>
                        </div>
                      </div>

                      <span className="text-xs text-slate-400 font-mono">
                        {files.length} file(s) attached
                      </span>
                    </div>

                    {/* Drag & Drop Upload Zone */}
                    <label
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOverCq((prev) => ({ ...prev, [cq.questionNumber]: true }));
                      }}
                      onDragLeave={() =>
                        setDragOverCq((prev) => ({ ...prev, [cq.questionNumber]: false }))
                      }
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragOverCq((prev) => ({ ...prev, [cq.questionNumber]: false }));
                        handleCqFileUpload(cq.questionNumber, e.dataTransfer.files);
                      }}
                      className={`flex flex-col items-center justify-center w-full h-28 border-2 border-dashed rounded-xl cursor-pointer transition-all mb-4 ${
                        isDragging
                          ? 'border-indigo-500 bg-indigo-50/60 dark:bg-indigo-950/40'
                          : 'border-slate-300 dark:border-slate-700 hover:border-indigo-500 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <div className="flex flex-col items-center justify-center text-center p-2">
                        <Upload className="w-6 h-6 text-slate-400 mb-1" />
                        <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                          Click to upload or drag & drop files
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          PDF, PNG, JPG, Word (.docx) & others (Max 20MB per file)
                        </p>
                      </div>
                      <input
                        type="file"
                        multiple
                        onClick={() => {
                          filePickerActiveRef.current = true;
                          setTimeout(() => {
                            filePickerActiveRef.current = false;
                          }, 30000);
                        }}
                        onChange={(e) => {
                          filePickerActiveRef.current = false;
                          handleCqFileUpload(cq.questionNumber, e.target.files);
                          e.target.value = '';
                        }}
                        disabled={isUploading || Boolean(terminatedMessage)}
                        className="hidden"
                      />
                    </label>

                    {isUploading && (
                      <div className="mb-4 p-2.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900">
                        <div className="flex items-center justify-between text-blue-600 dark:text-blue-400 text-xs font-medium mb-1.5">
                          <span className="flex items-center gap-1.5">
                            <Upload className="w-3.5 h-3.5 animate-bounce" />
                            Uploading file...
                          </span>
                          <span className="font-mono font-bold">{progress}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-blue-200 dark:bg-blue-900 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-blue-600 transition-all duration-150"
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {/* Uploaded Files List */}
                    {files.length > 0 && (
                      <div className="space-y-2">
                        {files.map((file) => (
                          <div
                            key={file.id}
                            className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between text-xs"
                          >
                            <div className="flex items-center gap-2 truncate">
                              <FileText className="w-4 h-4 text-indigo-500 shrink-0" />
                              <span className="font-medium truncate text-slate-800 dark:text-slate-200">
                                {file.fileName}
                              </span>
                              <span className="text-[10px] text-slate-400 font-mono shrink-0">
                                ({(file.fileSize / 1024).toFixed(0)} KB)
                              </span>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {(file.fileType === 'image' || file.fileType === 'pdf') && (
                                <button
                                  type="button"
                                  onClick={() => setPreviewFile(file)}
                                  className="text-blue-500 hover:text-blue-600 font-medium text-xs px-2 py-0.5 flex items-center gap-1"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  Preview
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleRemoveCqFile(file.id)}
                                className="text-red-500 hover:text-red-600 p-1"
                                title="Remove file"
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
              })}
            </div>
          )}
        </div>
      </div>

      {/* Lockdown Warning Modal (First Violation) */}
      {showWarningModal && lockdownWarning && !terminatedMessage && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 shadow-2xl border-2 border-amber-500">
            <div className="flex items-center gap-3 text-amber-600 dark:text-amber-400 mb-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950/60 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  Examination Lockdown Warning
                </h3>
                <span className="text-xs font-mono font-bold text-amber-600 dark:text-amber-400">
                  Violation {violationCount} of {exam.maxViolations || 2}
                </span>
              </div>
            </div>
            <p className="text-sm text-slate-700 dark:text-slate-200 font-medium leading-relaxed mb-5">
              {lockdownWarning}
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowWarningModal(false)}
                className="px-5 py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-xl text-xs sm:text-sm transition-colors"
              >
                I Understand — Return to Exam
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Locked & Auto-Submitted Modal (Violation Limit Reached) */}
      {terminatedMessage && (
        <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full p-7 shadow-2xl border-2 border-red-600 text-center">
            <div className="w-14 h-14 rounded-2xl bg-red-100 dark:bg-red-950/70 text-red-600 dark:text-red-400 flex items-center justify-center mx-auto mb-4">
              <Lock className="w-7 h-7" />
            </div>
            <span className="px-3 py-1 rounded-full bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-300 text-xs font-mono font-bold">
              EXAM_LOCKDOWN_VIOLATION ({violationCount}/{exam.maxViolations || 2})
            </span>
            <h3 className="text-xl font-extrabold text-slate-900 dark:text-white mt-3 mb-2">
              Examination Terminated &amp; Submitted
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-6">
              {terminatedMessage}
            </p>
            <p className="text-xs text-slate-400 mb-5">
              Your answer sheet is locked, the timer has been stopped, and all saved MCQ answers and uploaded CQ files have been submitted.
            </p>
            <button
              type="button"
              onClick={() =>
                router.push(
                  `/student/exams/${examId}/result${
                    submission?.id ? `?submissionId=${submission.id}` : ''
                  }`
                )
              }
              className="w-full px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-sm shadow-lg shadow-blue-500/25 transition-all"
            >
              View Examination Result
            </button>
          </div>
        </div>
      )}

      {/* Confirmation Modal on Submit */}
      {showSubmitModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-500" />
              Confirm Exam Submission
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Are you sure you want to finalize and submit your exam? You cannot make any changes once submitted.
            </p>

            <div className="my-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-400">Total MCQs:</span>
                <span className="font-bold text-slate-800 dark:text-slate-200 font-mono">
                  {totalMcq}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-emerald-600 dark:text-emerald-400">Answered:</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400 font-mono">
                  {answeredCount}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Unanswered / Skipped:</span>
                <span className="font-bold text-slate-500 dark:text-slate-400 font-mono">
                  {unansweredCount}
                </span>
              </div>
              {markedCount > 0 && (
                <div className="flex justify-between">
                  <span className="text-amber-500">Marked for Review:</span>
                  <span className="font-bold text-amber-500 font-mono">{markedCount}</span>
                </div>
              )}
              {exam.cqQuestions.length > 0 && (
                <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-slate-700">
                  <span className="text-indigo-600 dark:text-indigo-400">CQ Files Uploaded:</span>
                  <span className="font-bold text-indigo-600 dark:text-indigo-400 font-mono">
                    {cqFiles.length} file(s)
                  </span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowSubmitModal(false)}
                className="px-4 py-2 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-medium rounded-xl text-xs hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Cancel / Keep Working
              </button>
              <button
                type="button"
                onClick={performSubmit}
                disabled={isSubmitting}
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs shadow-md shadow-emerald-500/20 transition-all flex items-center gap-1.5"
              >
                {isSubmitting ? 'Submitting...' : 'Yes, Submit Exam'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* File Preview Modal */}
      {previewFile && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800">
            <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs font-bold truncate">{previewFile.fileName}</span>
              <button
                onClick={() => setPreviewFile(null)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-auto p-4 flex items-center justify-center bg-slate-100 dark:bg-slate-950">
              {previewFile.fileType === 'image' ? (
                <img
                  src={previewFile.fileUrl}
                  alt={previewFile.fileName}
                  className="max-w-full max-h-[75vh] object-contain rounded-xl shadow"
                />
              ) : (
                <iframe
                  src={previewFile.fileUrl}
                  className="w-full h-[75vh] rounded-xl border-0 bg-white"
                  title={previewFile.fileName}
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
