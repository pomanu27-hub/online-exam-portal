import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user || user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized: Platform Admin access required' }, { status: 403 });
    }

    const classrooms = await prisma.classroom.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        teacher: {
          select: {
            id: true,
            name: true,
            email: true,
            username: true,
            institution: true,
            status: true,
          },
        },
        _count: {
          select: {
            members: { where: { status: 'APPROVED' } },
            exams: true,
            announcements: true,
          },
        },
      },
    });

    return NextResponse.json({ classrooms });
  } catch (error: any) {
    console.error('Admin list classrooms error:', error);
    return NextResponse.json({ error: error.message || 'Failed to list classrooms' }, { status: 500 });
  }
}
