import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import {
  clampSlideDuration,
  cleanupOrphanedBannerImage,
  isTeacherOrAdmin,
  isValidBannerImageUrl,
  recordBannerAuditLog,
  resolvePublicBannerUrl,
  sanitizeOptionalHttpUrl,
} from '@/lib/banners';

export const dynamic = 'force-dynamic';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    if (!isTeacherOrAdmin(user)) {
      return NextResponse.json(
        { error: 'Forbidden: Only authorized teachers or admins can update homepage banners' },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const existing = await prisma.homepageBanner.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Banner not found' }, { status: 404 });
    }

    const body = await req.json();
    const updateData: {
      title?: string;
      description?: string | null;
      universityName?: string;
      imageUrl?: string;
      mobileImageUrl?: string | null;
      sourceUrl?: string | null;
      attribution?: string | null;
      displayOrder?: number;
      isActive?: boolean;
      duration?: number;
      updatedBy: string;
    } = {
      updatedBy: user.userId,
    };

    if (body.universityName !== undefined) {
      const val = String(body.universityName).trim();
      if (!val) {
        return NextResponse.json({ error: 'University name cannot be empty' }, { status: 400 });
      }
      updateData.universityName = val;
    }

    if (body.title !== undefined) {
      const val = String(body.title).trim();
      if (!val) {
        return NextResponse.json({ error: 'Banner title cannot be empty' }, { status: 400 });
      }
      updateData.title = val;
    }

    if (body.description !== undefined) {
      updateData.description = typeof body.description === 'string' ? body.description.trim() || null : null;
    }

    if (body.imageUrl !== undefined) {
      const img = String(body.imageUrl).trim();
      if (!isValidBannerImageUrl(img)) {
        return NextResponse.json({ error: 'Invalid desktop banner image URL' }, { status: 400 });
      }
      updateData.imageUrl = img;
    }

    if (body.mobileImageUrl !== undefined) {
      const mob = typeof body.mobileImageUrl === 'string' ? body.mobileImageUrl.trim() : '';
      if (mob && !isValidBannerImageUrl(mob)) {
        return NextResponse.json({ error: 'Invalid mobile banner image URL' }, { status: 400 });
      }
      updateData.mobileImageUrl = mob || null;
    }

    if (body.sourceUrl !== undefined) {
      const srcCheck = sanitizeOptionalHttpUrl(body.sourceUrl);
      if (!srcCheck.valid) {
        return NextResponse.json({ error: 'Source URL must be a valid http(s) URL' }, { status: 400 });
      }
      updateData.sourceUrl = srcCheck.value;
    }

    if (body.attribution !== undefined) {
      updateData.attribution = typeof body.attribution === 'string' ? body.attribution.trim() || null : null;
    }

    if (body.isActive !== undefined) {
      updateData.isActive = Boolean(body.isActive);
    }

    if (body.duration !== undefined) {
      updateData.duration = clampSlideDuration(body.duration);
    }

    if (body.displayOrder !== undefined && Number.isFinite(Number(body.displayOrder))) {
      updateData.displayOrder = Math.max(0, Math.round(Number(body.displayOrder)));
    }

    const updated = await prisma.homepageBanner.update({
      where: { id },
      data: updateData,
      include: {
        creator: { select: { id: true, name: true, role: true } },
        updater: { select: { id: true, name: true, role: true } },
      },
    });

    // Remove replaced custom image objects from Supabase Storage if no longer referenced
    if (updateData.imageUrl && updateData.imageUrl !== existing.imageUrl) {
      await cleanupOrphanedBannerImage(existing.imageUrl);
    }
    if (updateData.mobileImageUrl !== undefined && updateData.mobileImageUrl !== existing.mobileImageUrl) {
      await cleanupOrphanedBannerImage(existing.mobileImageUrl);
    }

    const isToggleOnly =
      Object.keys(body).length === 1 && body.isActive !== undefined;

    await recordBannerAuditLog({
      bannerId: updated.id,
      bannerTitle: `${updated.universityName} — ${updated.title}`,
      action: isToggleOnly ? 'TOGGLE' : 'UPDATE',
      actor: user,
      details: isToggleOnly
        ? `${updated.isActive ? 'Enabled' : 'Disabled'} banner on homepage slideshow`
        : `Updated banner fields (${Object.keys(updateData).filter((k) => k !== 'updatedBy').join(', ')})`,
    });

    return NextResponse.json({
      banner: {
        ...updated,
        imageUrl: resolvePublicBannerUrl(updated.imageUrl),
        mobileImageUrl: updated.mobileImageUrl ? resolvePublicBannerUrl(updated.mobileImageUrl) : null,
      },
    });
  } catch (error) {
    console.error('Error updating banner:', error);
    return NextResponse.json({ error: 'Failed to update homepage banner' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    if (!isTeacherOrAdmin(user)) {
      return NextResponse.json(
        { error: 'Forbidden: Only authorized teachers or admins can delete homepage banners' },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const existing = await prisma.homepageBanner.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Banner not found' }, { status: 404 });
    }

    await prisma.homepageBanner.delete({ where: { id } });

    const [removedDesktop, removedMobile] = await Promise.all([
      cleanupOrphanedBannerImage(existing.imageUrl),
      cleanupOrphanedBannerImage(existing.mobileImageUrl),
    ]);

    await recordBannerAuditLog({
      bannerId: null,
      bannerTitle: `${existing.universityName} — ${existing.title}`,
      action: 'DELETE',
      actor: user,
      details: `Deleted banner${removedDesktop || removedMobile ? ' and cleaned up unused Supabase Storage image(s)' : ''}`,
    });

    return NextResponse.json({
      success: true,
      deletedId: id,
      cleanedStorageFiles: Number(removedDesktop) + Number(removedMobile),
    });
  } catch (error) {
    console.error('Error deleting banner:', error);
    return NextResponse.json({ error: 'Failed to delete homepage banner' }, { status: 500 });
  }
}
