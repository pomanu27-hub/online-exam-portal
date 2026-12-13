import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  DEFAULT_SLIDE_DURATION_SECONDS,
  clampSlideDuration,
  ensureDefaultBannersSeeded,
  mapBannerToUniversitySlide,
} from '@/lib/banners';
import { ENGINEERING_UNIVERSITIES } from '@/lib/universities';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await ensureDefaultBannersSeeded();

    const activeBanners = await prisma.homepageBanner.findMany({
      where: { isActive: true },
      orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
    });

    const slides = activeBanners.map(mapBannerToUniversitySlide);
    const defaultDuration =
      slides.length > 0 ? clampSlideDuration(slides[0].duration) : DEFAULT_SLIDE_DURATION_SECONDS;

    return NextResponse.json(
      {
        slides,
        defaultDuration,
        totalActive: slides.length,
        source: 'database',
      },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
        },
      }
    );
  } catch (error) {
    console.error('Public banners load fallback:', error);
    return NextResponse.json(
      {
        slides: ENGINEERING_UNIVERSITIES,
        defaultDuration: DEFAULT_SLIDE_DURATION_SECONDS,
        totalActive: ENGINEERING_UNIVERSITIES.length,
        source: 'fallback',
      },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
        },
      }
    );
  }
}
