'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/components/AuthContext';
import EngineeringIntro from '@/components/EngineeringIntro';
import UniversityBackdrop from '@/components/UniversityBackdrop';
import EngineeringOverlays from '@/components/EngineeringOverlays';
import { ENGINEERING_UNIVERSITIES, UniversitySlide } from '@/lib/universities';
import {
  CheckCircle2,
  Upload,
  Layers,
  ArrowRight,
  GraduationCap,
  Play,
  MapPin,
} from 'lucide-react';

const INTRO_SESSION_KEY = 'examportal_3d_intro_seen';

export default function HomePage() {
  const { user } = useAuth();
  const [showIntro, setShowIntro] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [slides, setSlides] = useState<UniversitySlide[]>(ENGINEERING_UNIVERSITIES);
  const [heroSlide, setHeroSlide] = useState<UniversitySlide>(ENGINEERING_UNIVERSITIES[0]);
  const [heroSlideIndex, setHeroSlideIndex] = useState(0);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);

    const handleMotionChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', handleMotionChange);

    // Play the short 3D intro automatically on fresh browser session unless reduced motion is preferred
    if (!mq.matches && !sessionStorage.getItem(INTRO_SESSION_KEY)) {
      setShowIntro(true);
    }

    // Fetch live teacher-published homepage banners immediately without redeploying
    let cancelled = false;
    fetch('/api/banners', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data && Array.isArray(data.slides) && data.slides.length > 0) {
          setSlides(data.slides);
          setHeroSlide(data.slides[0]);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      mq.removeEventListener('change', handleMotionChange);
    };
  }, []);

  const handleIntroComplete = useCallback(() => {
    sessionStorage.setItem(INTRO_SESSION_KEY, '1');
    setShowIntro(false);
  }, []);

  const handleReplayIntro = () => {
    setShowIntro(true);
  };

  return (
    <div className="flex-1 flex flex-col">
      {/* Full-Screen 3D Engineering Intro Overlay (5-7 seconds, Skippable) */}
      <EngineeringIntro
        open={showIntro}
        reducedMotion={reducedMotion}
        slides={slides}
        onComplete={handleIntroComplete}
      />

      {/* Cinematic Engineering & University Hero Section */}
      <section className="relative overflow-hidden min-h-[540px] flex items-center pt-12 pb-20 md:pt-20 md:pb-24 bg-[#040d21] text-white">
        {/* Continuous Automatic University Campus Slideshow (teacher-configurable duration & order) */}
        <UniversityBackdrop
          slides={slides}
          reducedMotion={reducedMotion}
          startIndex={0}
          overlayStrength="medium"
          onSlideChange={(slide, index) => {
            setHeroSlide(slide);
            setHeroSlideIndex(index);
          }}
        />

        {/* Subtle Moving 3D CAD, Gears, Bridges, Equations & Fluid Overlays */}
        <EngineeringOverlays reducedMotion={reducedMotion} subtle={true} />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
          <div className="text-center max-w-3xl mx-auto">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-cyan-400/30 text-cyan-200 text-xs font-semibold uppercase tracking-wider mb-5">
              <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
              Classroom &amp; Online Exam Platform
            </div>

            <div className="mb-3">
              <span className="text-xs sm:text-sm font-black tracking-[0.22em] text-cyan-300 uppercase">
                EXAMPORTAL • &ldquo;Learn. Practice. Perform. Excel.&rdquo;
              </span>
            </div>

            <h1 className="text-3xl sm:text-5xl md:text-6xl font-extrabold text-white tracking-tight leading-tight drop-shadow-lg">
              Teacher-Led Classrooms &amp;{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-blue-300 to-indigo-300">
                Split-Screen Online Exams
              </span>
            </h1>

            <p className="mt-3 text-sm sm:text-base font-medium text-cyan-100/90">
              A Smarter Way to Learn, Teach &amp; Evaluate.
            </p>

            <p className="mt-4 text-base sm:text-lg text-slate-200 leading-relaxed">
              শিক্ষক-নিয়ন্ত্রিত ক্লাসরুম ও অনলাইন পরীক্ষা ব্যবস্থা — জয়েনিং কোড ও ইনভাইটেশন লিংকের মাধ্যমে ক্লাসরুমে যোগদান, প্রশ্নপত্র ও ওএমআর স্প্লিট-স্ক্রিন, তাৎক্ষণিক নেগেটিভ মার্কিং সহ MCQ রেজাল্ট এবং সৃজনশীল (CQ) মূল্যায়ন।
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
              {user ? (
                user.role === 'ADMIN' ? (
                  <Link
                    href="/admin"
                    className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold shadow-lg shadow-blue-500/30 flex items-center gap-2 transition-all"
                  >
                    Go to Platform Admin Console
                    <ArrowRight className="w-5 h-5" />
                  </Link>
                ) : user.role === 'TEACHER' ? (
                  <Link
                    href="/teacher/classrooms"
                    className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold shadow-lg shadow-indigo-500/30 flex items-center gap-2 transition-all"
                  >
                    Open Teacher Classrooms
                    <ArrowRight className="w-5 h-5" />
                  </Link>
                ) : (
                  <Link
                    href="/student/exams"
                    className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold shadow-lg shadow-blue-500/30 flex items-center gap-2 transition-all"
                  >
                    My Classrooms &amp; Exams (আমার ক্লাসরুম)
                    <ArrowRight className="w-5 h-5" />
                  </Link>
                )
              ) : (
                <>
                  <Link
                    href="/login"
                    className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold shadow-lg shadow-blue-500/30 flex items-center gap-2 transition-all"
                  >
                    Sign In / প্রবেশ করুন
                    <ArrowRight className="w-5 h-5" />
                  </Link>
                  <Link
                    href="/register"
                    className="px-6 py-3 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-md text-white border border-white/25 font-semibold transition-all"
                  >
                    Student Registration
                  </Link>
                  <Link
                    href="/register/teacher"
                    className="px-6 py-3 rounded-xl bg-indigo-500/25 hover:bg-indigo-500/40 backdrop-blur-md text-indigo-100 border border-indigo-400/40 font-semibold transition-all"
                  >
                    Register as Teacher
                  </Link>
                </>
              )}

              <button
                type="button"
                onClick={handleReplayIntro}
                className="px-4 py-3 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 backdrop-blur-md text-cyan-200 border border-cyan-400/40 font-semibold text-sm flex items-center gap-2 transition-all cursor-pointer"
              >
                <Play className="w-4 h-4" />
                Replay Intro
              </button>
            </div>
          </div>

          {/* Active Campus Label Badge */}
          <div className="mt-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="inline-flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-slate-950/65 backdrop-blur-md border border-white/15 text-left max-w-2xl">
              <MapPin className="w-4 h-4 text-cyan-300 shrink-0" />
              <div className="text-xs leading-snug">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-cyan-300">{heroSlide.shortName}</span>
                  <span className="text-slate-200 font-medium">— {heroSlide.name}</span>
                  <span className="px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-semibold text-cyan-100">
                    {heroSlideIndex + 1} / {slides.length}
                  </span>
                </div>
                {heroSlide.title && (
                  <p className="text-[11px] text-slate-300 mt-0.5 line-clamp-1">
                    {heroSlide.title}
                  </p>
                )}
              </div>
            </div>

            {heroSlide.attribution && (
              <div className="text-[11px] text-slate-300/80 bg-slate-950/50 backdrop-blur-md px-3 py-1.5 rounded-xl border border-white/10 self-start sm:self-auto">
                {heroSlide.attribution}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Feature Highlights Grid */}
      <section className="py-16 bg-white dark:bg-slate-900 border-y border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              Classroom &amp; Exam Workflow
            </h2>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              Google Classroom-inspired teacher classrooms integrated with an authentic online exam hall
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60">
              <div className="w-12 h-12 rounded-xl bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-4">
                <GraduationCap className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
                Teacher Classrooms
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Teachers register independently, create unlimited classrooms, share joining codes or invite links, post announcements, and approve students.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60">
              <div className="w-12 h-12 rounded-xl bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-4">
                <Layers className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
                Split-Screen Exams
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Left panel renders PDF (via PDF.js) or Word (.docx) papers with zoom &amp; page navigation. Right panel provides an OMR bubble sheet &amp; autosave.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60">
              <div className="w-12 h-12 rounded-xl bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-4">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
                Instant MCQ Scoring
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Instant evaluation on submission with negative marking, skipped handling, and per-question solution explanations in English &amp; বাংলা.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60">
              <div className="w-12 h-12 rounded-xl bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-4">
                <Upload className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
                CQ Uploads &amp; Grading
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Students upload multiple PDF, image, or Word files per Creative Question; teachers preview files, enter marks, and leave feedback.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
