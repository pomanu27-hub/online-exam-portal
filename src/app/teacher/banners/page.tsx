'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthContext';
import {
  Image as ImageIcon,
  Plus,
  Upload,
  Trash2,
  Edit3,
  Eye,
  GripVertical,
  ArrowUp,
  ArrowDown,
  Clock,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Smartphone,
  Monitor,
  FolderOpen,
  RotateCcw,
  History,
  X,
  Search,
  Sparkles,
  Power,
  Loader2,
} from 'lucide-react';

interface BannerItem {
  id: string;
  title: string;
  description: string | null;
  universityName: string;
  imageUrl: string;
  mobileImageUrl: string | null;
  sourceUrl: string | null;
  attribution: string | null;
  displayOrder: number;
  isActive: boolean;
  duration: number;
  createdAt: string;
  updatedAt: string;
  creator?: { id: string; name: string; role: string } | null;
  updater?: { id: string; name: string; role: string } | null;
}

interface MediaLibraryItem {
  id: string;
  label: string;
  universityName: string;
  title: string;
  description: string;
  imageUrl: string;
  sourceUrl: string;
  attribution: string;
  category: string;
}

interface BannerAuditLog {
  id: string;
  bannerTitle: string | null;
  action: string;
  actorName: string | null;
  details: string | null;
  createdAt: string;
}

interface BannerFormState {
  universityName: string;
  title: string;
  description: string;
  imageUrl: string;
  mobileImageUrl: string;
  sourceUrl: string;
  attribution: string;
  duration: number;
  isActive: boolean;
}

const EMPTY_FORM: BannerFormState = {
  universityName: '',
  title: '',
  description: '',
  imageUrl: '',
  mobileImageUrl: '',
  sourceUrl: '',
  attribution: '',
  duration: 5,
  isActive: true,
};

const MAX_CLIENT_BANNER_BYTES = 10 * 1024 * 1024;

export default function TeacherBannerManagementPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [banners, setBanners] = useState<BannerItem[]>([]);
  const [logs, setLogs] = useState<BannerAuditLog[]>([]);
  const [mediaLibrary, setMediaLibrary] = useState<MediaLibraryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  // Global slideshow duration control
  const [globalDuration, setGlobalDuration] = useState(5);
  const [savingDuration, setSavingDuration] = useState(false);

  // Drag & drop reorder state
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [reordering, setReordering] = useState(false);

  // Create / Edit modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingBanner, setEditingBanner] = useState<BannerItem | null>(null);
  const [form, setForm] = useState<BannerFormState>(EMPTY_FORM);
  const [savingForm, setSavingForm] = useState(false);
  const [uploadingDesktop, setUploadingDesktop] = useState(false);
  const [uploadingMobile, setUploadingMobile] = useState(false);
  const [formError, setFormError] = useState('');

  // Media Library modal state
  const [libraryTargetField, setLibraryTargetField] = useState<'imageUrl' | 'mobileImageUrl' | null>(null);
  const [librarySearch, setLibrarySearch] = useState('');

  // Live Preview modal state
  const [previewBanner, setPreviewBanner] = useState<BannerFormState | BannerItem | null>(null);
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'mobile'>('desktop');

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] = useState<BannerItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [restoringDefaults, setRestoringDefaults] = useState(false);

  const desktopFileRef = useRef<HTMLInputElement | null>(null);
  const mobileFileRef = useRef<HTMLInputElement | null>(null);

  const showToastMessage = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? '' : curr));
    }, 4500);
  }, []);

  const loadBanners = useCallback(async () => {
    try {
      setError('');
      const res = await fetch('/api/teacher/banners', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to load homepage banners');
        return;
      }
      const list: BannerItem[] = data.banners || [];
      setBanners(list);
      setLogs(data.logs || []);
      setMediaLibrary(data.mediaLibrary || []);
      if (list.length > 0) {
        setGlobalDuration(list[0].duration || 5);
      }
    } catch {
      setError('Network error loading banner management workspace.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.push('/login');
      return;
    }
    if (user.role !== 'TEACHER' && user.role !== 'ADMIN') {
      router.push('/');
      return;
    }
    loadBanners();
  }, [user, authLoading, router, loadBanners]);

  const handleOpenCreate = () => {
    setEditingBanner(null);
    setForm({ ...EMPTY_FORM, duration: globalDuration });
    setFormError('');
    setEditorOpen(true);
  };

  const handleOpenEdit = (banner: BannerItem) => {
    setEditingBanner(banner);
    setForm({
      universityName: banner.universityName,
      title: banner.title,
      description: banner.description || '',
      imageUrl: banner.imageUrl,
      mobileImageUrl: banner.mobileImageUrl || '',
      sourceUrl: banner.sourceUrl || '',
      attribution: banner.attribution || '',
      duration: banner.duration || 5,
      isActive: banner.isActive,
    });
    setFormError('');
    setEditorOpen(true);
  };

  const handleFileUpload = async (file: File, field: 'imageUrl' | 'mobileImageUrl') => {
    setFormError('');
    if (file.size > MAX_CLIENT_BANNER_BYTES) {
      setFormError('Banner image exceeds the 10 MB size limit.');
      return;
    }
    const allowedExts = ['.jpg', '.jpeg', '.png', '.webp', '.avif'];
    const lowerName = file.name.toLowerCase();
    if (!allowedExts.some((ext) => lowerName.endsWith(ext))) {
      setFormError('Invalid image format. Allowed formats: JPG, JPEG, PNG, WEBP, AVIF.');
      return;
    }

    if (field === 'imageUrl') setUploadingDesktop(true);
    else setUploadingMobile(true);

    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/teacher/banners/upload', {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || 'Image upload failed');
        return;
      }

      setForm((prev) => ({
        ...prev,
        [field]: data.publicUrl,
      }));
      showToastMessage(`Uploaded "${file.name}" to Supabase Storage`);
      loadBanners();
    } catch {
      setFormError('Upload request failed. Please try again.');
    } finally {
      if (field === 'imageUrl') setUploadingDesktop(false);
      else setUploadingMobile(false);
    }
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!form.universityName.trim() || !form.title.trim()) {
      setFormError('University name and banner title are required.');
      return;
    }
    if (!form.imageUrl.trim()) {
      setFormError('Please upload a desktop banner image or choose one from the Media Library.');
      return;
    }

    setSavingForm(true);
    try {
      const url = editingBanner
        ? `/api/teacher/banners/${editingBanner.id}`
        : '/api/teacher/banners';
      const method = editingBanner ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          universityName: form.universityName.trim(),
          title: form.title.trim(),
          description: form.description.trim() || null,
          imageUrl: form.imageUrl.trim(),
          mobileImageUrl: form.mobileImageUrl.trim() || null,
          sourceUrl: form.sourceUrl.trim() || null,
          attribution: form.attribution.trim() || null,
          duration: Number(form.duration) || 5,
          isActive: form.isActive,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || 'Failed to save banner');
        return;
      }

      setEditorOpen(false);
      showToastMessage(
        editingBanner
          ? `Updated "${form.universityName}" banner — published live!`
          : `Added "${form.universityName}" to homepage slideshow!`
      );
      await loadBanners();
    } catch {
      setFormError('Network error saving banner.');
    } finally {
      setSavingForm(false);
    }
  };

  const handleToggleActive = async (banner: BannerItem) => {
    try {
      const res = await fetch(`/api/teacher/banners/${banner.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !banner.isActive }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to update banner status');
        return;
      }
      showToastMessage(
        `${banner.universityName} is now ${!banner.isActive ? 'published on' : 'hidden from'} the homepage.`
      );
      await loadBanners();
    } catch {
      setError('Network error toggling banner visibility.');
    }
  };

  const persistReorder = async (nextBanners: BannerItem[]) => {
    setReordering(true);
    setBanners(nextBanners.map((b, idx) => ({ ...b, displayOrder: idx })));
    try {
      const res = await fetch('/api/teacher/banners/reorder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bannerIds: nextBanners.map((b) => b.id) }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to save banner order');
        await loadBanners();
        return;
      }
      showToastMessage('Slideshow order published immediately.');
      await loadBanners();
    } catch {
      setError('Failed to save banner order.');
      await loadBanners();
    } finally {
      setReordering(false);
    }
  };

  const handleDropOnRow = async (targetId: string) => {
    if (!draggedId || draggedId === targetId) {
      setDraggedId(null);
      setDragOverId(null);
      return;
    }

    const fromIndex = banners.findIndex((b) => b.id === draggedId);
    const toIndex = banners.findIndex((b) => b.id === targetId);
    if (fromIndex === -1 || toIndex === -1) return;

    const updated = [...banners];
    const [moved] = updated.splice(fromIndex, 1);
    updated.splice(toIndex, 0, moved);

    setDraggedId(null);
    setDragOverId(null);
    await persistReorder(updated);
  };

  const handleMoveStep = async (index: number, delta: -1 | 1) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= banners.length) return;
    const updated = [...banners];
    const [moved] = updated.splice(index, 1);
    updated.splice(targetIdx, 0, moved);
    await persistReorder(updated);
  };

  const handleApplyGlobalDuration = async () => {
    setSavingDuration(true);
    try {
      const res = await fetch('/api/teacher/banners', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ duration: globalDuration }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to update duration');
        return;
      }
      showToastMessage(`Global slideshow duration set to ${data.duration}s and published live!`);
      await loadBanners();
    } catch {
      setError('Failed to apply slideshow duration.');
    } finally {
      setSavingDuration(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/teacher/banners/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to delete banner');
        return;
      }
      setDeleteTarget(null);
      showToastMessage(
        `Deleted "${deleteTarget.universityName}" banner${
          data.cleanedStorageFiles > 0 ? ' and cleaned up unused storage file.' : '.'
        }`
      );
      await loadBanners();
    } catch {
      setError('Failed to delete banner.');
    } finally {
      setDeleting(false);
    }
  };

  const handleRestoreDefaults = async () => {
    setRestoringDefaults(true);
    try {
      const res = await fetch('/api/teacher/banners', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'restore_defaults' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to restore defaults');
        return;
      }
      showToastMessage(
        data.addedCount > 0
          ? `Added ${data.addedCount} missing university slides to the slideshow.`
          : 'All 32 default university slides are already present.'
      );
      await loadBanners();
    } catch {
      setError('Failed to restore default university banners.');
    } finally {
      setRestoringDefaults(false);
    }
  };

  const filteredLibrary = useMemo(() => {
    const q = librarySearch.trim().toLowerCase();
    if (!q) return mediaLibrary;
    return mediaLibrary.filter(
      (item) =>
        item.universityName.toLowerCase().includes(q) ||
        item.label.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
    );
  }, [mediaLibrary, librarySearch]);

  const activeCount = banners.filter((b) => b.isActive).length;
  const inactiveCount = banners.length - activeCount;

  if (authLoading || loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12 flex items-center justify-center min-h-[60vh]">
        <div className="flex items-center gap-3 text-slate-600 dark:text-slate-300 font-medium">
          <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
          Loading Homepage Banner Management...
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-50 dark:bg-cyan-950/60 border border-cyan-200 dark:border-cyan-800 text-cyan-700 dark:text-cyan-300 text-xs font-semibold mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            Live Homepage Slideshow Control
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Homepage Banner Management
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Upload authentic university photography, pick from the 32-campus library, drag to reorder, preview across devices, and publish live without redeploying.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/"
            target="_blank"
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 text-sm font-semibold transition-colors"
          >
            <ExternalLink className="w-4 h-4" />
            View Live Homepage
          </Link>
          <button
            type="button"
            onClick={handleRestoreDefaults}
            disabled={restoringDefaults}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 text-sm font-semibold transition-colors disabled:opacity-50"
          >
            <RotateCcw className={`w-4 h-4 ${restoringDefaults ? 'animate-spin' : ''}`} />
            Restore 32 Defaults
          </button>
          <button
            type="button"
            onClick={handleOpenCreate}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm shadow-md shadow-blue-500/20 transition-all"
          >
            <Plus className="w-4 h-4" />
            Add New Banner
          </button>
        </div>
      </div>

      {/* Live Status Toasts & Errors */}
      {toast && (
        <div className="mb-5 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-sm font-medium flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            {toast}
          </span>
          <button type="button" onClick={() => setToast('')} className="p-1 rounded hover:bg-emerald-100 dark:hover:bg-emerald-900">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="mb-5 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm font-medium flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </span>
          <button type="button" onClick={() => setError('')} className="p-1 rounded hover:bg-red-100 dark:hover:bg-red-900">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Summary & Global Slideshow Duration Settings Bar */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Active Published</div>
          <div className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">{activeCount}</div>
          <div className="text-xs text-slate-500 mt-0.5">Shown on live homepage</div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Hidden / Draft</div>
          <div className="mt-1 text-2xl font-bold text-slate-700 dark:text-slate-200">{inactiveCount}</div>
          <div className="text-xs text-slate-500 mt-0.5">Disabled from rotation</div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Media Archive</div>
          <div className="mt-1 text-2xl font-bold text-indigo-600 dark:text-indigo-400">{mediaLibrary.length}</div>
          <div className="text-xs text-slate-500 mt-0.5">Authentic campus &amp; custom files</div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              Slide Duration (sec)
            </span>
            <span className="text-xs font-mono text-cyan-600 dark:text-cyan-400">{globalDuration}s</span>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <input
              type="number"
              min={2}
              max={30}
              value={globalDuration}
              onChange={(e) => setGlobalDuration(Math.min(30, Math.max(2, Number(e.target.value) || 5)))}
              aria-label="Global slideshow duration in seconds"
              className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-semibold text-slate-900 dark:text-white"
            />
            <button
              type="button"
              onClick={handleApplyGlobalDuration}
              disabled={savingDuration}
              className="flex-1 px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold transition-colors disabled:opacity-50"
            >
              {savingDuration ? 'Applying...' : 'Publish Duration'}
            </button>
          </div>
        </div>
      </div>

      {/* Main Banner Ordering List + Audit Sidebar */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ImageIcon className="w-5 h-5 text-blue-600" />
              Configured Slideshow Banners ({banners.length})
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {reordering ? 'Saving new order...' : 'Drag rows or use arrows to reorder slides'}
            </span>
          </div>

          {banners.length === 0 ? (
            <div className="p-10 text-center rounded-2xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700">
              <ImageIcon className="w-10 h-10 text-slate-400 mx-auto mb-3" />
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300">No homepage banners configured yet.</p>
              <button
                type="button"
                onClick={handleRestoreDefaults}
                className="mt-4 px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold"
              >
                Load 32 Default Universities
              </button>
            </div>
          ) : (
            banners.map((banner, index) => (
              <div
                key={banner.id}
                draggable
                onDragStart={() => setDraggedId(banner.id)}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverId !== banner.id) setDragOverId(banner.id);
                }}
                onDragLeave={() => {
                  if (dragOverId === banner.id) setDragOverId(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  handleDropOnRow(banner.id);
                }}
                onDragEnd={() => {
                  setDraggedId(null);
                  setDragOverId(null);
                }}
                className={`group rounded-2xl bg-white dark:bg-slate-900 border transition-all p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-4 ${
                  dragOverId === banner.id
                    ? 'border-blue-500 ring-2 ring-blue-500/30'
                    : draggedId === banner.id
                    ? 'opacity-50 border-slate-300 dark:border-slate-700'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                {/* Drag Handle + Order Controls */}
                <div className="flex sm:flex-col items-center justify-between sm:justify-center gap-1.5 shrink-0">
                  <div
                    className="cursor-grab active:cursor-grabbing p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    title="Drag to reorder"
                  >
                    <GripVertical className="w-4 h-4" />
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300">
                    #{index + 1}
                  </span>
                  <div className="flex sm:flex-col gap-1">
                    <button
                      type="button"
                      onClick={() => handleMoveStep(index, -1)}
                      disabled={index === 0 || reordering}
                      title="Move up"
                      className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 disabled:opacity-30"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveStep(index, 1)}
                      disabled={index === banners.length - 1 || reordering}
                      title="Move down"
                      className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 disabled:opacity-30"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Desktop Thumbnail Preview */}
                <div className="relative w-full sm:w-40 h-24 rounded-xl overflow-hidden bg-slate-950 shrink-0 border border-slate-200 dark:border-slate-700">
                  <img
                    src={banner.imageUrl}
                    alt={banner.universityName}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                  {banner.mobileImageUrl && (
                    <span
                      title="Custom mobile image configured"
                      className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-slate-900/85 text-cyan-300 text-[10px] font-semibold inline-flex items-center gap-1"
                    >
                      <Smartphone className="w-3 h-3" /> Mobile
                    </span>
                  )}
                </div>

                {/* Details */}
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="font-bold text-slate-900 dark:text-white text-sm sm:text-base truncate">
                      {banner.universityName}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        banner.isActive
                          ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {banner.isActive ? 'Published' : 'Disabled'}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 text-[11px] font-mono">
                      {banner.duration}s
                    </span>
                  </div>

                  <p className="text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300 line-clamp-1">
                    {banner.title}
                  </p>
                  {banner.description && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                      {banner.description}
                    </p>
                  )}
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
                    {banner.attribution && <span>Attribution: {banner.attribution}</span>}
                    {banner.sourceUrl && (
                      <a
                        href={banner.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
                      >
                        Source <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>

                {/* Row Actions */}
                <div className="flex flex-wrap sm:flex-col items-stretch sm:items-end justify-end gap-1.5 shrink-0">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewViewport('desktop');
                        setPreviewBanner(banner);
                      }}
                      title="Preview banner"
                      className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(banner)}
                      title="Edit banner or replace image"
                      className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleActive(banner)}
                      title={banner.isActive ? 'Disable banner' : 'Enable banner'}
                      className={`p-2 rounded-lg border transition-colors ${
                        banner.isActive
                          ? 'border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50'
                          : 'border-slate-200 dark:border-slate-700 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Power className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(banner)}
                      title="Delete banner"
                      className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Upload & Modification Audit History Sidebar */}
        <div className="space-y-4">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sticky top-20">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-4">
              <History className="w-4 h-4 text-indigo-600" />
              Upload &amp; Modification History
            </h2>

            {logs.length === 0 ? (
              <p className="text-xs text-slate-500">No banner changes recorded yet.</p>
            ) : (
              <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
                {logs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="px-2 py-0.5 rounded bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-bold text-[10px]">
                        {log.action}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {new Date(log.createdAt).toLocaleString()}
                      </span>
                    </div>
                    {log.bannerTitle && (
                      <div className="font-semibold text-slate-800 dark:text-slate-200 line-clamp-1">
                        {log.bannerTitle}
                      </div>
                    )}
                    {log.details && (
                      <p className="text-slate-600 dark:text-slate-400 mt-0.5">{log.details}</p>
                    )}
                    {log.actorName && (
                      <p className="text-[11px] text-slate-400 mt-1">By {log.actorName}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Create / Edit Banner Modal */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-8">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {editingBanner ? 'Edit Homepage Banner' : 'Add Homepage University Banner'}
              </h3>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
              {formError && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-xs font-medium text-red-700 dark:text-red-300">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    University Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.universityName}
                    onChange={(e) => setForm({ ...form, universityName: e.target.value })}
                    placeholder="e.g. Massachusetts Institute of Technology"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Slide Duration (seconds)
                  </label>
                  <input
                    type="number"
                    min={2}
                    max={30}
                    value={form.duration}
                    onChange={(e) =>
                      setForm({ ...form, duration: Math.min(30, Math.max(2, Number(e.target.value) || 5)) })
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Banner Headline / Campus Label *
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Great Dome & Killian Court — Engineering & Computation"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Brief engineering & academic highlight..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                />
              </div>

              {/* Desktop Banner Image */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Desktop Banner Image * (Max 10 MB: JPG, PNG, WEBP, AVIF)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      ref={desktopFileRef}
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp,.avif,image/jpeg,image/png,image/webp,image/avif"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleFileUpload(f, 'imageUrl');
                        e.target.value = '';
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => desktopFileRef.current?.click()}
                      disabled={uploadingDesktop}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      {uploadingDesktop ? 'Uploading...' : 'Upload Image'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLibrarySearch('');
                        setLibraryTargetField('imageUrl');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-semibold"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      Media Library
                    </button>
                  </div>
                </div>
                <input
                  type="text"
                  required
                  value={form.imageUrl}
                  onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                  placeholder="/universities/mit.jpg or Supabase Storage URL"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-white"
                />
                {form.imageUrl && (
                  <div className="h-32 rounded-xl overflow-hidden bg-slate-950 border border-slate-200 dark:border-slate-700">
                    <img src={form.imageUrl} alt="Desktop preview" className="w-full h-full object-cover" />
                  </div>
                )}
              </div>

              {/* Optional Mobile Image */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Mobile Portrait Image (Optional)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      ref={mobileFileRef}
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp,.avif,image/jpeg,image/png,image/webp,image/avif"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleFileUpload(f, 'mobileImageUrl');
                        e.target.value = '';
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => mobileFileRef.current?.click()}
                      disabled={uploadingMobile}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-50"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      {uploadingMobile ? 'Uploading...' : 'Upload Mobile'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLibrarySearch('');
                        setLibraryTargetField('mobileImageUrl');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-semibold"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      Pick Media
                    </button>
                  </div>
                </div>
                <input
                  type="text"
                  value={form.mobileImageUrl}
                  onChange={(e) => setForm({ ...form, mobileImageUrl: e.target.value })}
                  placeholder="Optional dedicated portrait crop URL for mobile screens"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Attribution / Photographer Credit
                  </label>
                  <input
                    type="text"
                    value={form.attribution}
                    onChange={(e) => setForm({ ...form, attribution: e.target.value })}
                    placeholder="e.g. Wikimedia Commons (CC BY-SA 4.0)"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Image Source URL
                  </label>
                  <input
                    type="url"
                    value={form.sourceUrl}
                    onChange={(e) => setForm({ ...form, sourceUrl: e.target.value })}
                    placeholder="https://commons.wikimedia.org/wiki/File:..."
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                  className="w-4 h-4 rounded border-slate-300 text-blue-600"
                />
                <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Enable &amp; publish immediately on the live homepage slideshow
                </span>
              </label>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (form.imageUrl) {
                      setPreviewViewport('desktop');
                      setPreviewBanner(form);
                    }
                  }}
                  disabled={!form.imageUrl}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold disabled:opacity-40"
                >
                  <Eye className="w-4 h-4" />
                  Preview Before Publishing
                </button>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setEditorOpen(false)}
                    className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-600 dark:text-slate-300"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingForm || uploadingDesktop || uploadingMobile}
                    className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold shadow-md shadow-blue-500/20 disabled:opacity-50"
                  >
                    {savingForm
                      ? 'Publishing...'
                      : editingBanner
                      ? 'Save & Publish Changes'
                      : 'Create & Publish Banner'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Media Library Picker Modal */}
      {libraryTargetField && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-4xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  University &amp; Uploaded Media Library
                </h3>
                <p className="text-xs text-slate-500">
                  Select an authentic university campus photo or custom Supabase Storage upload
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLibraryTargetField(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-6 py-3 border-b border-slate-200 dark:border-slate-800">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={librarySearch}
                  onChange={(e) => setLibrarySearch(e.target.value)}
                  placeholder="Search MIT, BUET, ETH Zurich, IIT, Oxford, Tsinghua..."
                  className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {filteredLibrary.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setForm((prev) => ({
                      ...prev,
                      [libraryTargetField]: item.imageUrl,
                      universityName:
                        prev.universityName ||
                        (item.category === 'University Archive' ? item.universityName : prev.universityName),
                      title:
                        prev.title ||
                        (item.category === 'University Archive' ? item.title : prev.title),
                      description:
                        prev.description ||
                        (item.category === 'University Archive' ? item.description : prev.description),
                      sourceUrl: prev.sourceUrl || item.sourceUrl,
                      attribution: prev.attribution || item.attribution,
                    }));
                    setLibraryTargetField(null);
                  }}
                  className="text-left rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 hover:border-blue-500 hover:ring-2 hover:ring-blue-500/30 transition-all bg-slate-50 dark:bg-slate-800/50 group"
                >
                  <div className="h-32 bg-slate-950 overflow-hidden relative">
                    <img
                      src={item.imageUrl}
                      alt={item.universityName}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-slate-950/75 text-[10px] font-semibold text-cyan-300">
                      {item.category}
                    </span>
                  </div>
                  <div className="p-3">
                    <div className="font-bold text-xs text-slate-900 dark:text-white truncate">
                      {item.label}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {item.universityName}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Live Preview Modal (Desktop & Mobile) */}
      {previewBanner && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-4xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                Banner Live Preview — {previewBanner.universityName || 'University Banner'}
              </h3>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewViewport('desktop')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                    previewViewport === 'desktop'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" /> Desktop
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewViewport('mobile')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                    previewViewport === 'mobile'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" /> Mobile
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewBanner(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6 bg-slate-100 dark:bg-slate-950 flex justify-center">
              <div
                className={`relative overflow-hidden rounded-2xl border border-slate-700 bg-[#040d21] text-white shadow-xl transition-all ${
                  previewViewport === 'mobile' ? 'w-[340px] h-[540px]' : 'w-full h-[380px]'
                }`}
              >
                <img
                  src={
                    previewViewport === 'mobile' && previewBanner.mobileImageUrl
                      ? previewBanner.mobileImageUrl
                      : previewBanner.imageUrl
                  }
                  alt={previewBanner.universityName}
                  className="absolute inset-0 w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-[#040d21]/75 via-[#081a3e]/70 to-[#040d21]/92" />

                <div className="relative z-10 h-full p-6 flex flex-col justify-between">
                  <div className="text-center mt-6">
                    <span className="text-[11px] font-black tracking-[0.2em] text-cyan-300 uppercase">
                      EXAMPORTAL • LEARN. PRACTICE. PERFORM. EXCEL.
                    </span>
                    <h4 className="mt-2 text-2xl sm:text-3xl font-extrabold text-white">
                      Teacher-Led Classrooms &amp; Online Exams
                    </h4>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-950/70 backdrop-blur-md border border-white/15 text-xs">
                    <div className="font-bold text-cyan-300">{previewBanner.universityName}</div>
                    <div className="text-slate-100 font-medium mt-0.5">{previewBanner.title}</div>
                    {previewBanner.description && (
                      <div className="text-slate-300 text-[11px] mt-0.5 line-clamp-2">
                        {previewBanner.description}
                      </div>
                    )}
                    {previewBanner.attribution && (
                      <div className="text-slate-400 text-[10px] mt-1">{previewBanner.attribution}</div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Delete Banner?</h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
              Are you sure you want to remove{' '}
              <span className="font-semibold text-slate-900 dark:text-white">
                {deleteTarget.universityName}
              </span>{' '}
              from the homepage slideshow? Any unreferenced uploaded image in Supabase Storage will also be deleted.
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteConfirm}
                disabled={deleting}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-bold disabled:opacity-50"
              >
                {deleting ? 'Deleting...' : 'Delete Banner'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
