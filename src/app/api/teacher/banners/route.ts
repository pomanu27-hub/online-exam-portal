import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import {
  clampSlideDuration,
  ensureDefaultBannersSeeded,
  isTeacherOrAdmin,
  isValidBannerImageUrl,
  recordBannerAuditLog,
  resolvePublicBannerUrl,
  sanitizeOptionalHttpUrl,
} from '@/lib/banners';
import { listUploadedBannerFiles } from '@/lib/storage';
import { ENGINEERING_UNIVERSITIES } from '@/lib/universities';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    if (!isTeacherOrAdmin(user)) {
      return NextResponse.json(
        { error: 'Forbidden: Only authorized teachers or admins can manage homepage banners' },
        { status: 403 }
      );
    }

    await ensureDefaultBannersSeeded();

    const [banners, logs, uploadedFiles] = await Promise.all([
      prisma.homepageBanner.findMany({
        orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
        include: {
          creator: { select: { id: true, name: true, role: true } },
          updater: { select: { id: true, name: true, role: true } },
        },
      }),
      prisma.homepageBannerLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 40,
      }),
      listUploadedBannerFiles(),
    ]);

    const resolvedBanners = banners.map((b) => ({
      ...b,
      imageUrl: resolvePublicBannerUrl(b.imageUrl),
      mobileImageUrl: b.mobileImageUrl ? resolvePublicBannerUrl(b.mobileImageUrl) : null,
      rawImageUrl: b.imageUrl,
      rawMobileImageUrl: b.mobileImageUrl,
    }));

    const mediaLibrary = [
      ...ENGINEERING_UNIVERSITIES.map((uni) => ({
        id: `builtin-${uni.id}`,
        label: uni.shortName,
        universityName: uni.name,
        title: uni.title,
        description: uni.description,
        imageUrl: uni.image,
        sourceUrl: uni.sourceUrl,
        attribution: `${uni.attribution} (${uni.license})`,
        category: 'University Archive',
      })),
      ...uploadedFiles.map((file) => ({
        id: `upload-${file.key}`,
        label: file.key.replace(/^uploads\//, ''),
        universityName: 'Uploaded Banner Media',
        title: file.key.replace(/^uploads\//, ''),
        description: 'Custom image stored in Supabase Storage',
        imageUrl: file.publicUrl,
        sourceUrl: '',
        attribution: 'Teacher Upload',
        category: 'Custom Uploads',
      })),
    ];

    return NextResponse.json({
      banners: resolvedBanners,
      logs,
      mediaLibrary,
    });
  } catch (error) {
    console.error('Error fetching teacher banners:', error);
    return NextResponse.json({ error: 'Failed to load homepage banners' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    if (!isTeacherOrAdmin(user)) {
      return NextResponse.json(
        { error: 'Forbidden: Only authorized teachers or admins can create homepage banners' },
        { status: 403 }
      );
    }

    const body = await req.json();

    if (body?.action === 'restore_defaults') {
      const existing = await prisma.homepageBanner.findMany({
        select: { imageUrl: true, displayOrder: true },
      });
      const existingUrls = new Set(existing.map((e) => e.imageUrl));
      let nextOrder =
        existing.length > 0 ? Math.max(...existing.map((e) => e.displayOrder)) + 1 : 0;

      const missing = ENGINEERING_UNIVERSITIES.filter((uni) => !existingUrls.has(uni.image));
      if (missing.length > 0) {
        await prisma.homepageBanner.createMany({
          data: missing.map((uni) => ({
            title: uni.title,
            description: uni.description,
            universityName: uni.name,
            imageUrl: uni.image,
            mobileImageUrl: null,
            sourceUrl: uni.sourceUrl,
            attribution: `${uni.attribution} (${uni.license})`,
            displayOrder: nextOrder++,
            isActive: true,
            duration: uni.duration,
            createdBy: user.userId,
            updatedBy: user.userId,
          })),
        });

        await recordBannerAuditLog({
          action: 'SEED',
          actor: user,
          details: `Restored ${missing.length} default authentic university banners`,
        });
      }

      return NextResponse.json({ addedCount: missing.length });
    }

    const universityName = typeof body.universityName === 'string' ? body.universityName.trim() : '';
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const description = typeof body.description === 'string' ? body.description.trim() || null : null;
    const imageUrl = typeof body.imageUrl === 'string' ? body.imageUrl.trim() : '';
    const mobileImageUrl =
      typeof body.mobileImageUrl === 'string' && body.mobileImageUrl.trim()
        ? body.mobileImageUrl.trim()
        : null;
    const attribution = typeof body.attribution === 'string' ? body.attribution.trim() || null : null;
    const isActive = body.isActive !== undefined ? Boolean(body.isActive) : true;
    const duration = clampSlideDuration(body.duration);

    if (!universityName || !title) {
      return NextResponse.json(
        { error: 'University name and banner title are required' },
        { status: 400 }
      );
    }

    if (!isValidBannerImageUrl(imageUrl)) {
      return NextResponse.json(
        { error: 'A valid desktop banner image URL or uploaded file is required' },
        { status: 400 }
      );
    }

    if (mobileImageUrl && !isValidBannerImageUrl(mobileImageUrl)) {
      return NextResponse.json(
        { error: 'Invalid mobile banner image URL' },
        { status: 400 }
      );
    }

    const sourceCheck = sanitizeOptionalHttpUrl(body.sourceUrl);
    if (!sourceCheck.valid) {
      return NextResponse.json(
        { error: 'Source URL must be a valid http(s) link' },
        { status: 400 }
      );
    }

    const maxAgg = await prisma.homepageBanner.aggregate({
      _max: { displayOrder: true },
    });
    const nextOrder = (maxAgg._max.displayOrder ?? -1) + 1;

    const banner = await prisma.homepageBanner.create({
      data: {
        title,
        description,
        universityName,
        imageUrl,
        mobileImageUrl,
        sourceUrl: sourceCheck.value,
        attribution,
        displayOrder: nextOrder,
        isActive,
        duration,
        createdBy: user.userId,
        updatedBy: user.userId,
      },
      include: {
        creator: { select: { id: true, name: true, role: true } },
        updater: { select: { id: true, name: true, role: true } },
      },
    });

    await recordBannerAuditLog({
      bannerId: banner.id,
      bannerTitle: `${banner.universityName} — ${banner.title}`,
      action: 'CREATE',
      actor: user,
      details: `Created banner (${isActive ? 'published' : 'disabled'}, ${duration}s duration)`,
    });

    return NextResponse.json(
      {
        banner: {
          ...banner,
          imageUrl: resolvePublicBannerUrl(banner.imageUrl),
          mobileImageUrl: banner.mobileImageUrl ? resolvePublicBannerUrl(banner.mobileImageUrl) : null,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error creating banner:', error);
    return NextResponse.json({ error: 'Failed to create homepage banner' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    if (!isTeacherOrAdmin(user)) {
      return NextResponse.json(
        { error: 'Forbidden: Only authorized teachers or admins can update slideshow settings' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const duration = clampSlideDuration(body.duration);

    await prisma.homepageBanner.updateMany({
      data: {
        duration,
        updatedBy: user.userId,
      },
    });

    await recordBannerAuditLog({
      action: 'UPDATE',
      actor: user,
      details: `Updated global slideshow duration to ${duration}s across all banners`,
    });

    return NextResponse.json({ success: true, duration });
  } catch (error) {
    console.error('Error updating global slideshow duration:', error);
    return NextResponse.json({ error: 'Failed to update slideshow duration' }, { status: 500 });
  }
}
