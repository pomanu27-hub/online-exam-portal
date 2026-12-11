'use client';

import React, { useEffect, useState } from 'react';
import { ENGINEERING_UNIVERSITIES, UniversitySlide } from '@/lib/universities';

interface UniversityBackdropProps {
  intervalMs?: number;
  reducedMotion?: boolean;
  startIndex?: number;
  overlayStrength?: 'strong' | 'medium';
  onSlideChange?: (slide: UniversitySlide, index: number) => void;
}

export default function UniversityBackdrop({
  intervalMs = 4500,
  reducedMotion = false,
  startIndex = 0,
  overlayStrength = 'strong',
  onSlideChange,
}: UniversityBackdropProps) {
  const [activeIndex, setActiveIndex] = useState(startIndex % ENGINEERING_UNIVERSITIES.length);
  const [prevIndex, setPrevIndex] = useState<number | null>(null);

  // Preload ONLY the next upcoming campus photograph for smooth zero-flicker crossfades
  useEffect(() => {
    const nextIdx = (activeIndex + 1) % ENGINEERING_UNIVERSITIES.length;
    const preloader = new window.Image();
    preloader.src = ENGINEERING_UNIVERSITIES[nextIdx].image;
  }, [activeIndex]);

  // Notify parent of active slide
  useEffect(() => {
    if (onSlideChange) {
      onSlideChange(ENGINEERING_UNIVERSITIES[activeIndex], activeIndex);
    }
  }, [activeIndex, onSlideChange]);

  // Advance slide automatically every 4-5 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      setActiveIndex((curr) => {
        setPrevIndex(curr);
        return (curr + 1) % ENGINEERING_UNIVERSITIES.length;
      });
    }, intervalMs);

    return () => clearInterval(timer);
  }, [intervalMs]);

  const activeSlide = ENGINEERING_UNIVERSITIES[activeIndex];
  const prevSlide = prevIndex !== null ? ENGINEERING_UNIVERSITIES[prevIndex] : null;

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden bg-[#040d21]">
      {/* Outgoing slide during crossfade */}
      {prevSlide && prevSlide.id !== activeSlide.id && (
        <img
          key={`prev-${prevSlide.id}-${activeIndex}`}
          src={prevSlide.image}
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover opacity-0 transition-opacity duration-1000"
        />
      )}

      {/* Active campus photograph with subtle Ken Burns zoom */}
      <img
        key={`active-${activeSlide.id}-${activeIndex}`}
        src={activeSlide.image}
        alt={`${activeSlide.name} campus`}
        loading={activeIndex === startIndex ? 'eager' : 'lazy'}
        decoding="async"
        className={`absolute inset-0 w-full h-full object-cover opacity-100 transition-opacity duration-1000 ${
          reducedMotion ? '' : 'animate-kenburns'
        }`}
      />

      {/* Dark Navy Cinematic Overlay for Crisp Readability */}
      <div
        className={`absolute inset-0 ${
          overlayStrength === 'strong'
            ? 'bg-gradient-to-br from-[#030b1e]/85 via-[#07193a]/78 to-[#0b1128]/88'
            : 'bg-gradient-to-b from-[#040d21]/80 via-[#081a3e]/75 to-[#040d21]/92'
        }`}
      />
    </div>
  );
}
