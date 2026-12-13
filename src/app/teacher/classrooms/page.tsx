'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthContext';
import {
  Plus,
  GraduationCap,
  Users,
  FileText,
  Copy,
  Check,
  Link2,
  X,
  Upload,
  AlertCircle,
  Bell,
  ArrowRight,
  Image as ImageIcon,
} from 'lucide-react';

interface ClassroomSummary {
  id: string;
  name: string;
  subject: string;
  description: string | null;
  grade: string | null;
  institution: string | null;
  imageUrl: string | null;
  joinCode: string;
  invitationToken: string;
  approvalRequired: boolean;
  joiningEnabled: boolean;
  status: 'ACTIVE' | 'ARCHIVED';
  createdAt: string;
  pendingMembersCount: number;
  _count: {
    members: number;
    exams: number;
    announcements: number;
  };
}

const COVER_GRADIENTS = [
  'from-blue-600 to-indigo-700',
  'from-emerald-600 to-teal-700',
  'from-violet-600 to-purple-700',
  'from-amber-600 to-orange-700',
  'from-rose-600 to-pink-700',
  'from-cyan-600 to-sky-700',
];

export default function TeacherClassroomsPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [classrooms, setClassrooms] = useState<ClassroomSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'ACTIVE' | 'ARCHIVED' | 'ALL'>('ACTIVE');

  // Create Classroom Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [name, setName] = useState('');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [grade, setGrade] = useState('');
  const [institution, setInstitution] = useState('');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [approvalRequired, setApprovalRequired] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [creating, setCreating] = useState(false);
  const [modalError, setModalError] = useState('');

  const fetchClassrooms = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/teacher/classrooms');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load classrooms');
      setClassrooms(data.classrooms || []);
    } catch (err: any) {
      setError(err.message || 'Error loading classrooms');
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
      if (user.institution && !institution) {
        setInstitution(user.institution);
      }
      fetchClassrooms();
    }
  }, [user, authLoading, router]);

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCover(true);
    setModalError('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/teacher/upload-cover', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Cover upload failed');
      setImageUrl(data.url);
    } catch (err: any) {
      setModalError(err.message || 'Cover upload failed');
    } finally {
      setUploadingCover(false);
    }
  };

  const handleCreateClassroom = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError('');

    if (!name.trim() || !subject.trim()) {
      setModalError('Classroom name and subject are required.');
      return;
    }

    setCreating(true);
    try {
      const res = await fetch('/api/teacher/classrooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          subject: subject.trim(),
          description: description.trim() || null,
          grade: grade.trim() || null,
          institution: institution.trim() || null,
          imageUrl,
          approvalRequired,
          joiningEnabled: true,
          status: 'ACTIVE',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create classroom');

      setShowCreateModal(false);
      setName('');
      setSubject('');
      setDescription('');
      setGrade('');
      setImageUrl(null);
      setApprovalRequired(false);
      await fetchClassrooms();
    } catch (err: any) {
      setModalError(err.message || 'Error creating classroom');
    } finally {
      setCreating(false);
    }
  };

  const copyText = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(key);
    setTimeout(() => setCopiedId(null), 2000);
  };

  if (authLoading || loading || !user || (user.role !== 'TEACHER' && user.role !== 'ADMIN')) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  const visibleClassrooms =
    statusFilter === 'ALL'
      ? classrooms
      : classrooms.filter((c) => c.status === statusFilter);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2.5">
            <GraduationCap className="w-8 h-8 text-blue-600" />
            Teacher Classrooms
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Create classrooms, share join codes or invitation links, publish exams, and evaluate students.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/teacher/banners"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-cyan-300 dark:border-cyan-800 bg-cyan-50 dark:bg-cyan-950/40 text-cyan-800 dark:text-cyan-200 hover:bg-cyan-100 dark:hover:bg-cyan-900/50 font-semibold text-sm transition-colors"
          >
            <ImageIcon className="w-4 h-4" />
            Homepage Banner Management
          </Link>
          <Link
            href="/teacher/exams/create"
            className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 font-semibold text-sm transition-colors"
          >
            + New Exam
          </Link>
          <button
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl shadow-md shadow-blue-500/20 text-sm transition-all"
          >
            <Plus className="w-4 h-4" />
            Create Classroom
          </button>
        </div>
      </div>

      {/* Homepage Banner Management Quick Card */}
      <div className="mb-6 p-5 rounded-2xl bg-gradient-to-r from-[#071530] via-[#0b1f47] to-indigo-950 text-white border border-cyan-500/30 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-11 h-11 rounded-xl bg-cyan-500/20 border border-cyan-400/30 text-cyan-300 flex items-center justify-center shrink-0">
            <ImageIcon className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-white">Homepage Banner Management</h2>
              <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-200 text-[11px] font-semibold">
                Live Slideshow
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
              Upload authentic campus photos, select from the 32-university archive, reorder slides by drag &amp; drop, configure duration, and publish live immediately.
            </p>
          </div>
        </div>
        <Link
          href="/teacher/banners"
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm shadow-md shadow-cyan-500/25 transition-all shrink-0"
        >
          Manage Homepage Banners
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      {error && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-sm text-red-600 dark:text-red-400">
          {error}
        </div>
      )}

      {/* Filter Pills */}
      <div className="flex items-center gap-2 mb-6">
        {(['ACTIVE', 'ARCHIVED', 'ALL'] as const).map((tab) => {
          const count =
            tab === 'ALL'
              ? classrooms.length
              : classrooms.filter((c) => c.status === tab).length;
          return (
            <button
              key={tab}
              onClick={() => setStatusFilter(tab)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                statusFilter === tab
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {tab === 'ALL' ? 'All' : tab === 'ACTIVE' ? 'Active' : 'Archived'} ({count})
            </button>
          );
        })}
      </div>

      {/* Classrooms Grid */}
      {visibleClassrooms.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center">
          <GraduationCap className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">
            No {statusFilter === 'ALL' ? '' : statusFilter.toLowerCase()} classrooms found
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mb-5">
            Create a classroom to start inviting students and hosting examinations.
          </p>
          <button
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl text-sm"
          >
            <Plus className="w-4 h-4" />
            Create Your First Classroom
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleClassrooms.map((cls, idx) => {
            const gradient = COVER_GRADIENTS[idx % COVER_GRADIENTS.length];
            const inviteUrl = `${origin}/join/${cls.invitationToken}`;

            return (
              <div
                key={cls.id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between"
              >
                <div>
                  {/* Cover Banner */}
                  <Link href={`/teacher/classrooms/${cls.id}`} className="block relative h-28 overflow-hidden">
                    {cls.imageUrl ? (
                      <img
                        src={cls.imageUrl}
                        alt={cls.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className={`w-full h-full bg-gradient-to-br ${gradient}`} />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent p-4 flex flex-col justify-end">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-white/90">
                          {cls.subject}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            cls.status === 'ACTIVE'
                              ? 'bg-emerald-500/90 text-white'
                              : 'bg-slate-600/90 text-white'
                          }`}
                        >
                          {cls.status}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-white truncate">
                        {cls.name}
                      </h3>
                    </div>
                  </Link>

                  <div className="p-5">
                    {(cls.grade || cls.institution) && (
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                        {[cls.grade, cls.institution].filter(Boolean).join(' • ')}
                      </p>
                    )}

                    {cls.description && (
                      <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 mb-4">
                        {cls.description}
                      </p>
                    )}

                    {/* Join Code & Invite Actions */}
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 mb-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="text-[10px] uppercase font-bold text-slate-400 block">
                            Joining Code
                          </span>
                          <span className="font-mono font-extrabold text-sm text-slate-900 dark:text-white tracking-wider">
                            {cls.joinCode}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => copyText(cls.joinCode, `code-${cls.id}`)}
                            className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1"
                            title="Copy joining code"
                          >
                            {copiedId === `code-${cls.id}` ? (
                              <Check className="w-3.5 h-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            Code
                          </button>
                          <button
                            type="button"
                            onClick={() => copyText(inviteUrl, `link-${cls.id}`)}
                            className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 flex items-center gap-1"
                            title="Copy invitation link"
                          >
                            {copiedId === `link-${cls.id}` ? (
                              <Check className="w-3.5 h-3.5 text-emerald-500" />
                            ) : (
                              <Link2 className="w-3.5 h-3.5" />
                            )}
                            Link
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Metrics */}
                    <div className="grid grid-cols-3 gap-2 text-center text-xs">
                      <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/40">
                        <div className="font-bold text-slate-900 dark:text-white flex items-center justify-center gap-1">
                          <Users className="w-3.5 h-3.5 text-blue-500" />
                          {cls._count.members}
                        </div>
                        <div className="text-[11px] text-slate-400">Students</div>
                      </div>
                      <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/40">
                        <div className="font-bold text-slate-900 dark:text-white flex items-center justify-center gap-1">
                          <FileText className="w-3.5 h-3.5 text-indigo-500" />
                          {cls._count.exams}
                        </div>
                        <div className="text-[11px] text-slate-400">Exams</div>
                      </div>
                      <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/40">
                        <div className="font-bold text-slate-900 dark:text-white flex items-center justify-center gap-1">
                          <Bell className="w-3.5 h-3.5 text-amber-500" />
                          {cls._count.announcements}
                        </div>
                        <div className="text-[11px] text-slate-400">Posts</div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Footer */}
                <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  {cls.pendingMembersCount > 0 ? (
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 text-xs font-bold">
                      {cls.pendingMembersCount} pending approval
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400">
                      {cls.joiningEnabled ? 'Joining open' : 'Joining disabled'}
                    </span>
                  )}

                  <Link
                    href={`/teacher/classrooms/${cls.id}`}
                    className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    Open Classroom
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Classroom Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-lg w-full p-6 sm:p-7 shadow-2xl my-8">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                Create New Classroom
              </h2>
              <button
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {modalError && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-600 dark:text-red-400 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {modalError}
              </div>
            )}

            <form onSubmit={handleCreateClassroom} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-400 mb-1">
                  Classroom Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. HSC Mathematics 2027"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-400 mb-1">
                    Subject Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="e.g. Mathematics"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-400 mb-1">
                    Class / Grade (Optional)
                  </label>
                  <input
                    type="text"
                    value={grade}
                    onChange={(e) => setGrade(e.target.value)}
                    placeholder="e.g. HSC / Class 11-12"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-400 mb-1">
                  Institution Name (Optional)
                </label>
                <input
                  type="text"
                  value={institution}
                  onChange={(e) => setInstitution(e.target.value)}
                  placeholder="e.g. Notre Dame College"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-400 mb-1">
                  Description (Optional)
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Classroom syllabus, exam guidelines, or notes..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-400 mb-1">
                  Classroom Banner Image (Optional)
                </label>
                <div className="flex items-center gap-3">
                  <label className="cursor-pointer inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-xs font-semibold">
                    <Upload className="w-3.5 h-3.5" />
                    {uploadingCover ? 'Uploading...' : 'Upload Image'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleCoverUpload}
                      className="hidden"
                    />
                  </label>
                  {imageUrl && (
                    <div className="flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
                      <Check className="w-4 h-4" />
                      Image attached
                      <button
                        type="button"
                        onClick={() => setImageUrl(null)}
                        className="text-red-500 hover:underline ml-1"
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={approvalRequired}
                  onChange={(e) => setApprovalRequired(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4"
                />
                Require teacher approval before joining via code or link
              </label>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating || uploadingCover}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl text-sm disabled:opacity-60"
                >
                  {creating ? 'Creating...' : 'Create Classroom'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
