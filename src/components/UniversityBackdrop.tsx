'use client';

import React, { useEffect, useState } from 'react';
import { ENGINEERING_UNIVERSITIES, UniversitySlide } from '@/lib/universities';

const SAFE_FALLBACK_IMAGE = '/universities/mit.jpg';

interface UniversityBackdropProps {
  slides?: UniversitySlide[];
  intervalMs?: number;
  reducedMotion?: boolean;
  startIndex?: number;
  overlayStrength?: 'strong' | 'medium';
  onSlideChange?: (slide: UniversitySlide, index: number) => void;
}

export default function UniversityBackdrop({
  slides,
  intervalMs,
  reducedMotion = false,
  startIndex = 0,
  overlayStrength = 'strong',
  onSlideChange,
}: UniversityBackdropProps) {
  const effectiveSlides = slides && slides.length > 0 ? slides : ENGINEERING_UNIVERSITIES;
  const totalSlides = effectiveSlides.length;

  const [activeIndex, setActiveIndex] = useState(startIndex % totalSlides);
  const [prevIndex, setPrevIndex] = useState<number | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  // Clamp index cleanly if the live banner list length shrinks after teacher edits
  useEffect(() => {
    setActiveIndex((curr) => (curr >= totalSlides ? 0 : curr));
    setPrevIndex((prev) => (prev !== null && prev >= totalSlides ? null : prev));
  }, [totalSlides]);

  const safeIndex = activeIndex % totalSlides;
  const activeSlide = effectiveSlides[safeIndex] || ENGINEERING_UNIVERSITIES[0];
  const prevSlide = prevIndex !== null ? effectiveSlides[prevIndex % totalSlides] : null;

  // Resolve image URL with broken-image fallback protection
  const getSafeDesktopUrl = (slide: UniversitySlide) =>
    brokenImages[slide.image] ? SAFE_FALLBACK_IMAGE : slide.image;

  const getSafeMobileUrl = (slide: UniversitySlide) =>
    slide.mobileImage && !brokenImages[slide.mobileImage] ? slide.mobileImage : null;

  // Preload the next upcoming campus photograph (both desktop & mobile if configured) for zero-flicker transitions
  useEffect(() => {
    if (totalSlides <= 1) return;
    const nextIdx = (safeIndex + 1) % totalSlides;
    const nextSlide = effectiveSlides[nextIdx];
    if (!nextSlide) return;

    const isMobileViewport = typeof window !== 'undefined' && window.innerWidth < 768;
    const preloadSrc =
      isMobileViewport && nextSlide.mobileImage
        ? getSafeMobileUrl(nextSlide) || getSafeDesktopUrl(nextSlide)
        : getSafeDesktopUrl(nextSlide);

    const preloader = new window.Image();
    preloader.src = preloadSrc;
  }, [safeIndex, totalSlides, effectiveSlides, brokenImages]);

  // Notify parent of active slide
  useEffect(() => {
    if (onSlideChange && activeSlide) {
      onSlideChange(activeSlide, safeIndex);
    }
  }, [safeIndex, activeSlide, onSlideChange]);

  // Advance slide automatically using teacher-configured duration (default 5s)
  const slideDelayMs =
    typeof intervalMs === 'number'
      ? intervalMs
      : Math.max(2000, (activeSlide?.duration || 5) * 1000);

  useEffect(() => {
    if (totalSlides <= 1) return;
    const timer = setTimeout(() => {
      setPrevIndex(safeIndex);
      setActiveIndex((safeIndex + 1) % totalSlides);
    }, slideDelayMs);

    return () => clearTimeout(timer);
  }, [safeIndex, totalSlides, slideDelayMs]);

  const activeDesktopSrc = getSafeDesktopUrl(activeSlide);
  const activeMobileSrc = getSafeMobileUrl(activeSlide);
  const prevDesktopSrc = prevSlide ? getSafeDesktopUrl(prevSlide) : null;
  const prevMobileSrc = prevSlide ? getSafeMobileUrl(prevSlide) : null;

  const markBroken = (src: string | null | undefined) => {
    if (!src || src === SAFE_FALLBACK_IMAGE) return;
    setBrokenImages((prev) => (prev[src] ? prev : { ...prev, [src]: true }));
  };

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden bg-[#040d21]">
      {/* Outgoing slide during crossfade */}
      {prevSlide && prevSlide.id !== activeSlide.id && prevDesktopSrc && (
        <picture>
          {prevMobileSrc && <source media="(max-width: 767px)" srcSet={prevMobileSrc} />}
          <img
            key={`prev-${prevSlide.id}-${safeIndex}`}
            src={prevDesktopSrc}
            alt=""
            aria-hidden="true"
            loading="lazy"
            decoding="async"
            onError={() => markBroken(prevSlide.image)}
            className="absolute inset-0 w-full h-full object-cover object-center opacity-0 transition-opacity duration-1000"
          />
        </picture>
      )}

      {/* Active campus photograph with subtle Ken Burns zoom & responsive crop */}
      <picture>
        {activeMobileSrc && <source media="(max-width: 767px)" srcSet={activeMobileSrc} />}
        <img
          key={`active-${activeSlide.id}-${safeIndex}`}
          src={activeDesktopSrc}
          alt={`${activeSlide.name} campus`}
          loading={safeIndex === startIndex % totalSlides ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => markBroken(activeSlide.image)}
          className={`absolute inset-0 w-full h-full object-cover object-center opacity-100 transition-opacity duration-1000 ${
            reducedMotion ? '' : 'animate-kenburns'
          }`}
        />
      </picture>

      {/* Dark Navy Cinematic Overlay for Crisp Readability */}
      <div
        className={`absolute inset-0 ${
          overlayStrength === 'strong'
            ? 'bg-gradient-to-br from-[#030b1e]/85 via-[#07193a]/78 to-[#0b1128]/88'
            : 'bg-gradient-to-b from-[#040d21]/82 via-[#081a3e]/75 to-[#040d21]/92'
        }`}
      />
    </div>
  );
}
