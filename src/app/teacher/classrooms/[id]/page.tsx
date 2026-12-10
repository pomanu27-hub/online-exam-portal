'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthContext';
import {
  ArrowLeft,
  Bell,
  Users,
  FileText,
  Award,
  Settings,
  Copy,
  Check,
  Link2,
  Plus,
  Trash2,
  Search,
  UserCheck,
  UserX,
  Eye,
  X,
  RefreshCw,
  Edit,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Send,
  Upload,
} from 'lucide-react';

type TabKey = 'stream' | 'students' | 'exams' | 'results' | 'settings';

export default function TeacherClassroomDetailPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const params = useParams();
  const classroomId = params?.id as string;

  const [classroom, setClassroom] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<TabKey>('stream');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Stream / Announcements state
  const [annTitle, setAnnTitle] = useState('');
  const [annContent, setAnnContent] = useState('');
  const [postingAnn, setPostingAnn] = useState(false);

  // Students state
  const [studentSearch, setStudentSearch] = useState('');
  const [selectedStudentMember, setSelectedStudentMember] = useState<any>(null);

  // Results filter
  const [resultsExamFilter, setResultsExamFilter] = useState('ALL');

  // Settings form state
  const [editName, setEditName] = useState('');
  const [editSubject, setEditSubject] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editGrade, setEditGrade] = useState('');
  const [editInstitution, setEditInstitution] = useState('');
  const [editImageUrl, setEditImageUrl] = useState<string | null>(null);
  const [editApprovalRequired, setEditApprovalRequired] = useState(false);
  const [editJoiningEnabled, setEditJoiningEnabled] = useState(true);
  const [editStatus, setEditStatus] = useState<'ACTIVE' | 'ARCHIVED'>('ACTIVE');
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState('');

  const fetchClassroom = async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/teacher/classrooms/${classroomId}`);
      if (res.status === 401 || res.status === 403) {
        router.push('/teacher/classrooms');
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load classroom');
      const cls = data.classroom;
      setClassroom(cls);
      setEditName(cls.name || '');
      setEditSubject(cls.subject || '');
      setEditDescription(cls.description || '');
      setEditGrade(cls.grade || '');
      setEditInstitution(cls.institution || '');
      setEditImageUrl(cls.imageUrl || null);
      setEditApprovalRequired(Boolean(cls.approvalRequired));
      setEditJoiningEnabled(Boolean(cls.joiningEnabled));
      setEditStatus(cls.status || 'ACTIVE');
    } catch (err: any) {
      setError(err.message || 'Failed to load classroom');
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
      if (classroomId) fetchClassroom();
    }
  }, [user, authLoading, classroomId, router]);

  const copyText = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handlePostAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annContent.trim()) return;
    setPostingAnn(true);
    try {
      const res = await fetch(`/api/teacher/classrooms/${classroomId}/announcements`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: annTitle.trim(),
          content: annContent.trim(),
        }),
      });
      if (res.ok) {
        setAnnTitle('');
        setAnnContent('');
        await fetchClassroom();
      }
    } finally {
      setPostingAnn(false);
    }
  };

  const handleDeleteAnnouncement = async (announcementId: string) => {
    if (!confirm('Delete this announcement?')) return;
    const res = await fetch(
      `/api/teacher/classrooms/${classroomId}/announcements?announcementId=${announcementId}`,
      { method: 'DELETE' }
    );
    if (res.ok) {
      await fetchClassroom();
    }
  };

  const handleMemberStatus = async (
    memberId: string,
    status: 'APPROVED' | 'REJECTED'
  ) => {
    const res = await fetch(`/api/teacher/classrooms/${classroomId}/members/${memberId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      await fetchClassroom();
    }
  };

  const handleRemoveMember = async (memberId: string, studentName: string) => {
    if (!confirm(`Remove ${studentName} from this classroom?`)) return;
    const res = await fetch(`/api/teacher/classrooms/${classroomId}/members/${memberId}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      if (selectedStudentMember?.id === memberId) setSelectedStudentMember(null);
      await fetchClassroom();
    }
  };

  const handleToggleExamPublish = async (examId: string, currentStatus: string) => {
    const nextStatus = currentStatus === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED';
    const res = await fetch(`/api/admin/exams/${examId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      await fetchClassroom();
    }
  };

  const handleDeleteExam = async (examId: string, examTitle: string) => {
    if (!confirm(`Delete "${examTitle}" and all submissions?`)) return;
    const res = await fetch(`/api/admin/exams/${examId}`, { method: 'DELETE' });
    if (res.ok) {
      await fetchClassroom();
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsMsg('');
    try {
      const res = await fetch(`/api/teacher/classrooms/${classroomId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editName.trim(),
          subject: editSubject.trim(),
          description: editDescription.trim() || null,
          grade: editGrade.trim() || null,
          institution: editInstitution.trim() || null,
          imageUrl: editImageUrl,
          approvalRequired: editApprovalRequired,
          joiningEnabled: editJoiningEnabled,
          status: editStatus,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save settings');
      setSettingsMsg('Classroom settings saved successfully.');
      await fetchClassroom();
    } catch (err: any) {
      setSettingsMsg(err.message || 'Error saving settings');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleCodeOrLinkAction = async (action: 'regenerate_code' | 'revoke_link') => {
    const msg =
      action === 'regenerate_code'
        ? 'Generate a new joining code? The previous joining code will immediately stop working.'
        : 'Revoke the current invitation link and generate a fresh one?';
    if (!confirm(msg)) return;
    const res = await fetch(`/api/teacher/classrooms/${classroomId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    });
    if (res.ok) {
      await fetchClassroom();
    }
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    const res = await fetch('/api/teacher/upload-cover', { method: 'POST', body: fd });
    const data = await res.json();
    if (res.ok && data.url) setEditImageUrl(data.url);
  };

  const handleDeleteClassroom = async () => {
    if (
      !confirm(
        `Permanently delete classroom "${classroom?.name}" and its announcements and memberships?`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/teacher/classrooms/${classroomId}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      router.push('/teacher/classrooms');
    }
  };

  if (authLoading || loading || !user || (user.role !== 'TEACHER' && user.role !== 'ADMIN')) {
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
          {error || 'Classroom not found'}
        </p>
        <Link
          href="/teacher/classrooms"
          className="text-sm font-semibold text-blue-600 hover:underline"
        >
          Back to Classrooms
        </Link>
      </div>
    );
  }

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const inviteUrl = `${origin}/join/${classroom.invitationToken}`;

  const pendingMembers = (classroom.members || []).filter((m: any) => m.status === 'PENDING');
  const approvedMembers = (classroom.members || []).filter((m: any) => m.status === 'APPROVED');
  const filteredApproved = approvedMembers.filter((m: any) => {
    const q = studentSearch.toLowerCase();
    return (
      m.student.name.toLowerCase().includes(q) ||
      m.student.username.toLowerCase().includes(q) ||
      (m.student.email || '').toLowerCase().includes(q)
    );
  });

  // Flatten all submissions across classroom exams for Results tab
  const allResults = (classroom.exams || []).flatMap((ex: any) =>
    (ex.submissions || []).map((sub: any) => ({
      ...sub,
      examTitle: ex.title,
      examId: ex.id,
    }))
  );
  const filteredResults =
    resultsExamFilter === 'ALL'
      ? allResults
      : allResults.filter((r: any) => r.examId === resultsExamFilter);

  const tabs: Array<{ key: TabKey; label: string; icon: any; badge?: number }> = [
    { key: 'stream', label: 'Stream', icon: Bell },
    {
      key: 'students',
      label: 'Students',
      icon: Users,
      badge: pendingMembers.length > 0 ? pendingMembers.length : undefined,
    },
    { key: 'exams', label: 'Examinations', icon: FileText },
    { key: 'results', label: 'Results', icon: Award },
    { key: 'settings', label: 'Classroom Settings', icon: Settings },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 w-full">
      <Link
        href={user.role === 'ADMIN' ? '/admin/classrooms' : '/teacher/classrooms'}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 mb-4"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to {user.role === 'ADMIN' ? 'All Classrooms' : 'My Classrooms'}
      </Link>

      {/* Classroom Header Banner */}
      <div className="relative rounded-2xl overflow-hidden mb-6 shadow-md border border-slate-200 dark:border-slate-800">
        <div className="h-44 sm:h-48 relative">
          {classroom.imageUrl ? (
            <img
              src={classroom.imageUrl}
              alt={classroom.name}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-blue-600 via-indigo-700 to-violet-700" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-black/15 p-6 flex flex-col justify-end">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-sm text-white text-xs font-semibold">
                {classroom.subject}
              </span>
              {classroom.grade && (
                <span className="px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-sm text-white text-xs font-medium">
                  {classroom.grade}
                </span>
              )}
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                  classroom.status === 'ACTIVE'
                    ? 'bg-emerald-500 text-white'
                    : 'bg-slate-600 text-white'
                }`}
              >
                {classroom.status}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
              {classroom.name}
            </h1>
            {classroom.description && (
              <p className="text-xs sm:text-sm text-white/85 mt-1 max-w-2xl line-clamp-1">
                {classroom.description}
              </p>
            )}
          </div>
        </div>

        {/* Invite Bar */}
        <div className="bg-white dark:bg-slate-900 px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-slate-500 font-semibold uppercase">Class Code:</span>
              <span className="font-mono font-extrabold text-sm text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 px-2.5 py-1 rounded-lg">
                {classroom.joinCode}
              </span>
              <button
                type="button"
                onClick={() => copyText(classroom.joinCode, 'header-code')}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                title="Copy joining code"
              >
                {copiedKey === 'header-code' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={() => copyText(inviteUrl, 'header-link')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold transition-colors"
            >
              {copiedKey === 'header-link' ? (
                <Check className="w-3.5 h-3.5 text-emerald-500" />
              ) : (
                <Link2 className="w-3.5 h-3.5" />
              )}
              {copiedKey === 'header-link' ? 'Invitation Link Copied' : 'Copy Invitation Link'}
            </button>
          </div>

          <Link
            href={`/teacher/exams/create?classroomId=${classroom.id}`}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            Create Classroom Exam
          </Link>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex overflow-x-auto gap-1.5 border-b border-slate-200 dark:border-slate-800 mb-6 pb-px">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 whitespace-nowrap transition-colors ${
                active
                  ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
              {tab.badge !== undefined && (
                <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-bold">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: STREAM / ANNOUNCEMENTS */}
      {activeTab === 'stream' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            {/* Post Announcement Card */}
            <form
              onSubmit={handlePostAnnouncement}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-3"
            >
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Bell className="w-4 h-4 text-blue-600" />
                Post an Announcement
              </h3>
              <input
                type="text"
                required
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                placeholder="Announcement title..."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <textarea
                required
                rows={3}
                value={annContent}
                onChange={(e) => setAnnContent(e.target.value)}
                placeholder="Share instructions, upcoming exam dates, or study notes with your classroom..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={postingAnn}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold disabled:opacity-60"
                >
                  <Send className="w-3.5 h-3.5" />
                  {postingAnn ? 'Posting...' : 'Post Announcement'}
                </button>
              </div>
            </form>

            {/* Announcements Feed */}
            {(classroom.announcements || []).length === 0 ? (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500">
                No announcements posted yet. Use the form above to update your students.
              </div>
            ) : (
              <div className="space-y-4">
                {classroom.announcements.map((ann: any) => (
                  <div
                    key={ann.id}
                    className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h4 className="text-base font-bold text-slate-900 dark:text-white">
                          {ann.title}
                        </h4>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {ann.teacher?.name || classroom.teacher?.name} •{' '}
                          {new Date(ann.createdAt).toLocaleString()}
                        </p>
                      </div>
                      <button
                        onClick={() => handleDeleteAnnouncement(ann.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
                        title="Delete announcement"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-sm text-slate-700 dark:text-slate-300 mt-3 whitespace-pre-wrap">
                      {ann.content}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Sidebar Info */}
          <div className="space-y-4">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
              <h3 className="text-xs font-bold uppercase text-slate-400 mb-3">
                Classroom Overview
              </h3>
              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-500">Enrolled Students</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {approvedMembers.length}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Pending Requests</span>
                  <span className="font-bold text-amber-600">{pendingMembers.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Examinations</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {classroom.exams?.length || 0}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Approval Policy</span>
                  <span className="font-semibold text-xs text-slate-700 dark:text-slate-300">
                    {classroom.approvalRequired ? 'Teacher Approval' : 'Instant Join'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: STUDENTS */}
      {activeTab === 'students' && (
        <div className="space-y-6">
          {/* Pending Join Requests */}
          {pendingMembers.length > 0 && (
            <div className="bg-amber-50/60 dark:bg-amber-950/20 rounded-2xl border border-amber-200 dark:border-amber-900/60 p-5">
              <h3 className="text-sm font-bold text-amber-900 dark:text-amber-300 mb-3">
                Pending Join Requests ({pendingMembers.length})
              </h3>
              <div className="space-y-2.5">
                {pendingMembers.map((m: any) => (
                  <div
                    key={m.id}
                    className="bg-white dark:bg-slate-900 rounded-xl p-3.5 border border-amber-200/70 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-bold text-sm text-slate-900 dark:text-white">
                        {m.student.name}
                      </div>
                      <div className="text-xs text-slate-500">
                        @{m.student.username} {m.student.email ? `• ${m.student.email}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleMemberStatus(m.id, 'APPROVED')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        Approve
                      </button>
                      <button
                        onClick={() => handleMemberStatus(m.id, 'REJECTED')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-100 hover:bg-red-200 dark:bg-red-950/60 text-red-700 dark:text-red-400 text-xs font-bold"
                      >
                        <UserX className="w-3.5 h-3.5" />
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Approved Students List */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Enrolled Students ({approvedMembers.length})
              </h3>
              <div className="relative max-w-xs w-full">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="Search students..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {filteredApproved.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No enrolled students match your search. Share code{' '}
                <span className="font-mono font-bold text-blue-600">{classroom.joinCode}</span>{' '}
                to invite students.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500 font-semibold">
                      <th className="px-6 py-3">Student</th>
                      <th className="px-6 py-3">Contact</th>
                      <th className="px-6 py-3">Joined</th>
                      <th className="px-6 py-3">Submissions</th>
                      <th className="px-6 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                    {filteredApproved.map((m: any) => (
                      <tr key={m.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                        <td className="px-6 py-3.5">
                          <div className="font-bold text-slate-900 dark:text-white">
                            {m.student.name}
                          </div>
                          <div className="text-xs text-slate-400 font-mono">
                            @{m.student.username}
                          </div>
                        </td>
                        <td className="px-6 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                          <div>{m.student.email || '—'}</div>
                          {m.student.phone && <div>{m.student.phone}</div>}
                        </td>
                        <td className="px-6 py-3.5 text-xs text-slate-500">
                          {new Date(m.joinedAt).toLocaleDateString()}
                        </td>
                        <td className="px-6 py-3.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                          {m.student.submissions?.length || 0}
                        </td>
                        <td className="px-6 py-3.5 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              onClick={() => setSelectedStudentMember(m)}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              Profile
                            </button>
                            <button
                              onClick={() => handleRemoveMember(m.id, m.student.name)}
                              className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
                              title="Remove student"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: EXAMINATIONS */}
      {activeTab === 'exams' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Classroom Examinations ({classroom.exams?.length || 0})
            </h3>
            <Link
              href={`/teacher/exams/create?classroomId=${classroom.id}`}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl"
            >
              <Plus className="w-4 h-4" />
              Create Examination
            </Link>
          </div>

          {(classroom.exams || []).length === 0 ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center text-sm text-slate-500">
              No examinations created inside this classroom yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {classroom.exams.map((exam: any) => (
                <div
                  key={exam.id}
                  className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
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

                    <h4 className="text-base font-bold text-slate-900 dark:text-white">
                      {exam.title}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {exam._count?.mcqQuestions || 0} MCQs • {exam._count?.cqQuestions || 0} CQs •{' '}
                      {exam._count?.submissions || 0} Submission(s)
                    </p>

                    {(exam.startTime || exam.endTime) && (
                      <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 space-y-0.5">
                        {exam.startTime && (
                          <div>Starts: {new Date(exam.startTime).toLocaleString()}</div>
                        )}
                        {exam.endTime && (
                          <div>Ends: {new Date(exam.endTime).toLocaleString()}</div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <Link
                      href={`/teacher/exams/${exam.id}/submissions`}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 hover:bg-blue-100 text-xs font-semibold"
                    >
                      <Users className="w-3.5 h-3.5" />
                      Submissions ({exam._count?.submissions || 0})
                    </Link>

                    <button
                      onClick={() => handleToggleExamPublish(exam.id, exam.status)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      {exam.status === 'PUBLISHED' ? (
                        <>
                          <XCircle className="w-3.5 h-3.5 text-amber-500" />
                          Unpublish
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                          Publish
                        </>
                      )}
                    </button>

                    <Link
                      href={`/teacher/exams/${exam.id}/edit`}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                      title="Edit Exam"
                    >
                      <Edit className="w-3.5 h-3.5" />
                    </Link>

                    <button
                      onClick={() => handleDeleteExam(exam.id, exam.title)}
                      className="p-1.5 rounded-lg border border-red-200 dark:border-red-900/50 text-red-500 hover:bg-red-50"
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
      )}

      {/* TAB 4: RESULTS */}
      {activeTab === 'results' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
          <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Classroom Exam Results ({filteredResults.length})
            </h3>
            <select
              value={resultsExamFilter}
              onChange={(e) => setResultsExamFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium"
            >
              <option value="ALL">All Examinations</option>
              {(classroom.exams || []).map((ex: any) => (
                <option key={ex.id} value={ex.id}>
                  {ex.title}
                </option>
              ))}
            </select>
          </div>

          {filteredResults.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No student submissions recorded in this classroom yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500 font-semibold">
                    <th className="px-6 py-3">Student</th>
                    <th className="px-6 py-3">Examination</th>
                    <th className="px-6 py-3">Status</th>
                    <th className="px-6 py-3 text-right">MCQ Score</th>
                    <th className="px-6 py-3 text-right">CQ Score</th>
                    <th className="px-6 py-3 text-right">Total</th>
                    <th className="px-6 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {filteredResults.map((sub: any) => (
                    <tr key={sub.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="px-6 py-3.5">
                        <div className="font-bold text-slate-900 dark:text-white">
                          {sub.student?.name}
                        </div>
                        <div className="text-xs text-slate-400 font-mono">
                          @{sub.student?.username}
                        </div>
                      </td>
                      <td className="px-6 py-3.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                        {sub.examTitle}
                      </td>
                      <td className="px-6 py-3.5">
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                            sub.status === 'GRADED'
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                              : sub.status === 'SUBMITTED'
                              ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {sub.status}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-right font-mono">
                        {sub.mcqScore !== null ? sub.mcqScore.toFixed(2) : '—'}
                      </td>
                      <td className="px-6 py-3.5 text-right font-mono">
                        {sub.cqScore !== null ? sub.cqScore.toFixed(2) : 'Pending'}
                      </td>
                      <td className="px-6 py-3.5 text-right font-mono font-bold text-blue-600 dark:text-blue-400">
                        {sub.totalScore !== null ? sub.totalScore.toFixed(2) : '—'}
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <Link
                          href={`/teacher/submissions/${sub.id}/grade`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 text-xs font-semibold hover:bg-blue-100"
                        >
                          {sub.status === 'GRADED' ? 'Review' : 'Grade CQ'}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: CLASSROOM SETTINGS */}
      {activeTab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleSaveSettings}
            className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4"
          >
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              General & Joining Settings
            </h3>

            {settingsMsg && (
              <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 text-xs text-blue-700 dark:text-blue-300 font-medium">
                {settingsMsg}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">
                  Classroom Name
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">
                  Subject
                </label>
                <input
                  type="text"
                  required
                  value={editSubject}
                  onChange={(e) => setEditSubject(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">
                  Class / Grade
                </label>
                <input
                  type="text"
                  value={editGrade}
                  onChange={(e) => setEditGrade(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">
                  Institution
                </label>
                <input
                  type="text"
                  value={editInstitution}
                  onChange={(e) => setEditInstitution(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">
                  Status
                </label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as 'ACTIVE' | 'ARCHIVED')}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="ARCHIVED">ARCHIVED</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">
                Description
              </label>
              <textarea
                rows={3}
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm resize-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">
                Classroom Banner Image
              </label>
              <div className="flex items-center gap-3">
                <label className="cursor-pointer inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800">
                  <Upload className="w-3.5 h-3.5" />
                  Upload Cover Image
                  <input type="file" accept="image/*" onChange={handleCoverUpload} className="hidden" />
                </label>
                {editImageUrl && (
                  <button
                    type="button"
                    onClick={() => setEditImageUrl(null)}
                    className="text-xs text-red-500 font-semibold hover:underline"
                  >
                    Remove Image
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <label className="flex items-center gap-2.5 text-sm font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editJoiningEnabled}
                  onChange={(e) => setEditJoiningEnabled(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 w-4 h-4"
                />
                Allow new students to join (uncheck to disable joining)
              </label>

              <label className="flex items-center gap-2.5 text-sm font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editApprovalRequired}
                  onChange={(e) => setEditApprovalRequired(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 w-4 h-4"
                />
                Require teacher approval before joining
              </label>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={savingSettings}
                className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl text-sm disabled:opacity-60"
              >
                {savingSettings ? 'Saving...' : 'Save Settings'}
              </button>
            </div>
          </form>

          {/* Codes, Invite Links & Danger Zone */}
          <div className="space-y-5">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Invite Controls
              </h3>

              <div>
                <span className="text-xs text-slate-400 block mb-1">Joining Code</span>
                <div className="flex items-center gap-2">
                  <span className="flex-1 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-mono font-bold text-sm">
                    {classroom.joinCode}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCodeOrLinkAction('regenerate_code')}
                    className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold flex items-center gap-1"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Regenerate
                  </button>
                </div>
              </div>

              <div>
                <span className="text-xs text-slate-400 block mb-1">Invitation URL</span>
                <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 font-mono text-[11px] break-all mb-2">
                  {inviteUrl}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => copyText(inviteUrl, 'settings-link')}
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold flex items-center justify-center gap-1"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    {copiedKey === 'settings-link' ? 'Copied' : 'Copy Link'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCodeOrLinkAction('revoke_link')}
                    className="px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-900 text-xs font-semibold"
                  >
                    Revoke & Reset
                  </button>
                </div>
              </div>
            </div>

            <div className="bg-red-50/70 dark:bg-red-950/20 rounded-2xl border border-red-200 dark:border-red-900/60 p-5 space-y-3">
              <h3 className="text-sm font-bold text-red-700 dark:text-red-400">
                Danger Zone
              </h3>
              <p className="text-xs text-red-600/80 dark:text-red-400/80">
                Deleting this classroom permanently removes announcements and student memberships.
              </p>
              <button
                type="button"
                onClick={handleDeleteClassroom}
                className="w-full px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
              >
                Delete Classroom
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Student Profile Modal */}
      {selectedStudentMember && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-md w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Student Profile
              </h3>
              <button
                onClick={() => setSelectedStudentMember(null)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-sm mb-5">
              <div>
                <div className="text-base font-bold text-slate-900 dark:text-white">
                  {selectedStudentMember.student.name}
                </div>
                <div className="text-xs text-slate-400 font-mono">
                  @{selectedStudentMember.student.username}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl">
                <div>
                  <span className="text-slate-400 block">Email</span>
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {selectedStudentMember.student.email || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Phone</span>
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {selectedStudentMember.student.phone || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Institution</span>
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {selectedStudentMember.student.institution || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Joined Classroom</span>
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {new Date(selectedStudentMember.joinedAt).toLocaleDateString()}
                  </span>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase text-slate-400 mb-2">
                  Classroom Submissions ({selectedStudentMember.student.submissions?.length || 0})
                </h4>
                {(selectedStudentMember.student.submissions || []).length === 0 ? (
                  <p className="text-xs text-slate-400 italic">No submissions yet.</p>
                ) : (
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {selectedStudentMember.student.submissions.map((s: any) => (
                      <div
                        key={s.id}
                        className="flex items-center justify-between text-xs p-2 rounded-lg bg-slate-50 dark:bg-slate-800/40"
                      >
                        <span className="font-medium truncate">{s.exam?.title}</span>
                        <span className="font-mono font-bold text-blue-600">
                          {s.totalScore !== null ? s.totalScore.toFixed(2) : s.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end">
              <button
                onClick={() => setSelectedStudentMember(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
