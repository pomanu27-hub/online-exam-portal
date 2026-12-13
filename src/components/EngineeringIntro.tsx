'use client';

import React, { useEffect, useState } from 'react';
import { MapPin, Sparkles, FastForward } from 'lucide-react';
import UniversityBackdrop from './UniversityBackdrop';
import EngineeringOverlays from './EngineeringOverlays';
import { ENGINEERING_UNIVERSITIES, UniversitySlide } from '@/lib/universities';

const INTRO_DURATION_MS = 6000;
const FADE_DURATION_MS = 650;

interface EngineeringIntroProps {
  open: boolean;
  reducedMotion: boolean;
  slides?: UniversitySlide[];
  onComplete: () => void;
}

export default function EngineeringIntro({
  open,
  reducedMotion,
  slides,
  onComplete,
}: EngineeringIntroProps) {
  const effectiveSlides = slides && slides.length > 0 ? slides : ENGINEERING_UNIVERSITIES;
  const [exiting, setExiting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentSlide, setCurrentSlide] = useState<UniversitySlide>(effectiveSlides[0]);

  useEffect(() => {
    if (!open) {
      setExiting(false);
      setProgress(0);
      return;
    }

    const duration = reducedMotion ? 2200 : INTRO_DURATION_MS;
    const start = Date.now();

    const progressTimer = setInterval(() => {
      const elapsed = Date.now() - start;
      const pct = Math.min(100, Math.round((elapsed / duration) * 100));
      setProgress(pct);
    }, 50);

    const exitTimer = setTimeout(() => {
      setExiting(true);
    }, duration - FADE_DURATION_MS);

    const completeTimer = setTimeout(() => {
      onComplete();
    }, duration);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleSkip();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      clearInterval(progressTimer);
      clearTimeout(exitTimer);
      clearTimeout(completeTimer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, reducedMotion, onComplete]);

  const handleSkip = () => {
    if (exiting) return;
    setExiting(true);
    setTimeout(onComplete, reducedMotion ? 50 : 350);
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-label="ExamPortal 3D Engineering Introduction"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[#040d21] text-white transition-all duration-700 ${
        exiting ? 'opacity-0 scale-105 pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Automatic Engineering University Slideshow (switches every 2.5s in intro so multiple campuses appear) */}
      <UniversityBackdrop
        slides={effectiveSlides}
        intervalMs={2600}
        reducedMotion={reducedMotion}
        overlayStrength="strong"
        onSlideChange={(slide) => setCurrentSlide(slide)}
      />

      {/* Floating 3D Engineering Wireframes, Gears, Bridge & Skyscraper Blueprints, Equations */}
      <EngineeringOverlays reducedMotion={reducedMotion} subtle={false} />

      {/* Top Bar: Engineering Showcase Pill & Skip Intro */}
      <div className="relative z-20 w-full max-w-7xl mx-auto px-4 sm:px-8 pt-6 flex items-center justify-between">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-cyan-400/30 text-[11px] font-mono uppercase tracking-wider text-cyan-200">
          <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
          <span>Global &amp; Bangladesh Engineering Excellence</span>
        </div>

        <button
          type="button"
          onClick={handleSkip}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/25 text-xs sm:text-sm font-semibold text-white shadow-lg transition-all cursor-pointer"
        >
          <span>Skip Intro</span>
          <FastForward className="w-4 h-4" />
        </button>
      </div>

      {/* Central 3D ExamPortal Brand Reveal */}
      <div className="relative z-20 flex-1 flex flex-col items-center justify-center px-6 text-center max-w-4xl mx-auto">
        <div className="animate-3d-reveal flex flex-col items-center">
          {/* 3D Layered Geometric Engineering Emblem */}
          <div className="relative mb-6 flex items-center justify-center">
            <div className="absolute w-28 h-28 rounded-full bg-cyan-500/25 blur-2xl" />
            <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-gradient-to-br from-cyan-400 via-blue-600 to-indigo-700 p-[2px] shadow-2xl shadow-cyan-500/30">
              <div className="w-full h-full rounded-2xl bg-[#071530]/90 flex items-center justify-center">
                <svg viewBox="0 0 64 64" className="w-12 h-12 sm:w-14 sm:h-14" fill="none">
                  <polygon
                    points="32,4 56,18 56,46 32,60 8,46 8,18"
                    stroke="#38bdf8"
                    strokeWidth="2.5"
                    fill="rgba(56,189,248,0.12)"
                  />
                  <polygon
                    points="32,12 48,21 48,43 32,52 16,43 16,21"
                    stroke="#818cf8"
                    strokeWidth="1.5"
                    strokeDasharray="3 2"
                  />
                  <path
                    d="M23 33 L30 40 L43 24"
                    stroke="#ffffff"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            </div>
          </div>

          {/* 3D Title */}
          <h1 className="text-4xl sm:text-6xl md:text-7xl font-black tracking-[0.18em] text-transparent bg-clip-text bg-gradient-to-r from-white via-cyan-200 to-indigo-200 examportal-3d-text">
            EXAMPORTAL
          </h1>

          {/* Primary Tagline */}
          <p className="mt-4 text-lg sm:text-2xl font-bold tracking-wide text-cyan-300">
            &ldquo;Learn. Practice. Perform. Excel.&rdquo;
          </p>

          {/* Secondary Subtitle */}
          <p className="mt-2 text-sm sm:text-base text-slate-200/90 font-medium max-w-xl">
            A Smarter Way to Learn, Teach &amp; Evaluate.
          </p>

          {/* Intro Progress Bar */}
          <div className="mt-8 w-56 sm:w-72">
            <div className="h-1 w-full rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-cyan-400 via-blue-400 to-indigo-400 transition-all duration-100"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Bottom University Label & Attribution */}
      <div className="relative z-20 w-full max-w-7xl mx-auto px-4 sm:px-8 pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="inline-flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-slate-950/65 backdrop-blur-md border border-white/15">
          <div className="w-8 h-8 rounded-lg bg-cyan-500/20 text-cyan-300 flex items-center justify-center shrink-0">
            <MapPin className="w-4 h-4" />
          </div>
          <div className="text-left">
            <div className="flex items-center gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-cyan-300">
                {currentSlide.shortName}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-semibold text-slate-200">
                {currentSlide.region}
              </span>
            </div>
            <div className="text-xs sm:text-sm font-semibold text-white">
              {currentSlide.name}
            </div>
            <div className="text-[11px] text-slate-300">
              {currentSlide.location} • {currentSlide.credit} ({currentSlide.license})
            </div>
          </div>
        </div>

        <div className="text-[11px] font-mono text-slate-300/80 hidden sm:block">
          Engineering &amp; Innovation Campus Showcase
        </div>
      </div>
    </div>
  );
}
