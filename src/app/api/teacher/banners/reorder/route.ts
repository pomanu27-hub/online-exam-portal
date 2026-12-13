import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { isTeacherOrAdmin, recordBannerAuditLog } from '@/lib/banners';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    if (!isTeacherOrAdmin(user)) {
      return NextResponse.json(
        { error: 'Forbidden: Only authorized teachers or admins can reorder homepage banners' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const rawIds: unknown[] = Array.isArray(body?.bannerIds) ? body.bannerIds : [];
    const orderedIds = Array.from<string>(
      new Set<string>(
        rawIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
      )
    );

    if (orderedIds.length === 0) {
      return NextResponse.json({ error: 'bannerIds array is required' }, { status: 400 });
    }

    const allBanners = await prisma.homepageBanner.findMany({
      select: { id: true },
      orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
    });
    const existingSet = new Set(allBanners.map((b) => b.id));
    const validOrdered = orderedIds.filter((id) => existingSet.has(id));
    const remaining = allBanners.map((b) => b.id).filter((id) => !validOrdered.includes(id));
    const finalOrder = [...validOrdered, ...remaining];

    await prisma.$transaction(
      finalOrder.map((id, idx) =>
        prisma.homepageBanner.update({
          where: { id },
          data: {
            displayOrder: idx,
            updatedBy: user.userId,
          },
        })
      )
    );

    await recordBannerAuditLog({
      action: 'REORDER',
      actor: user,
      details: `Reordered ${finalOrder.length} homepage slideshow banners`,
    });

    return NextResponse.json({ success: true, totalOrdered: finalOrder.length });
  } catch (error) {
    console.error('Error reordering banners:', error);
    return NextResponse.json({ error: 'Failed to reorder homepage banners' }, { status: 500 });
  }
}

export { POST as PATCH };
