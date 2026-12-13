'use client';

import React, { useEffect, useState } from 'react';
import { ENGINEERING_UNIVERSITIES } from '@/lib/universities';

/**
 * Full-width seamless continuous left-to-right carousel showcasing authentic
 * engineering university campus photographs worldwide. Zero counters, zero pagination,
 * and full reduced-motion accessibility support.
 */
export default function UniversityBackdrop() {
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);

    // Preload remaining campus images in gentle background steps
    let index = 0;
    const batchPreload = () => {
      const end = Math.min(ENGINEERING_UNIVERSITIES.length, index + 6);
      for (; index < end; index++) {
        const img = new window.Image();
        img.src = ENGINEERING_UNIVERSITIES[index].image;
      }
      if (index < ENGINEERING_UNIVERSITIES.length) {
        timer = window.setTimeout(batchPreload, 900);
      }
    };

    let timer = window.setTimeout(batchPreload, 400);
    return () => {
      window.clearTimeout(timer);
      mq.removeEventListener('change', onChange);
    };
  }, []);

  const renderCards = (prefix: string, isDuplicateTrack: boolean) =>
    ENGINEERING_UNIVERSITIES.map((uni, idx) => (
      <figure
        key={`${prefix}-${uni.id}`}
        aria-hidden={isDuplicateTrack ? 'true' : undefined}
        className="relative shrink-0 w-[72vw] sm:w-[44vw] md:w-[32vw] lg:w-[24vw] h-[250px] sm:h-[310px] md:h-[350px] lg:h-[390px] overflow-hidden bg-slate-900 select-none border-r border-slate-950/60"
      >
        <img
          src={uni.image}
          alt={isDuplicateTrack ? '' : `${uni.name} campus`}
          loading={!isDuplicateTrack && idx < 6 ? 'eager' : 'lazy'}
          decoding="async"
          className="w-full h-full object-cover object-center"
        />

        {/* Subtle photographic bottom vignette for crisp university identification */}
        <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/40 to-transparent px-4 pt-10 pb-3.5 text-left">
          <div className="text-xs sm:text-sm font-semibold text-white tracking-tight truncate">
            {uni.shortName}
          </div>
          <div className="text-[11px] text-slate-200/85 truncate">
            {uni.location}
          </div>
        </figcaption>
      </figure>
    ));

  return (
    <div
      aria-label="Engineering Universities Showcase"
      className={`w-full bg-slate-950 ${
        reducedMotion ? 'overflow-x-auto' : 'overflow-hidden'
      }`}
    >
      <div
        className={`flex flex-nowrap w-max ${
          reducedMotion ? '' : 'animate-university-marquee-ltr'
        }`}
      >
        {renderCards('track-a', false)}
        {!reducedMotion && renderCards('track-b', true)}
      </div>
    </div>
  );
}
