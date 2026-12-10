import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { findClassroomByCodeOrToken } from '@/lib/classroomCode';
import { createSignedReadUrl } from '@/lib/storage';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ codeOrToken: string }> }
) {
  try {
    const { codeOrToken } = await params;
    const classroom = await findClassroomByCodeOrToken(codeOrToken);

    if (!classroom) {
      return NextResponse.json(
        { error: 'Invalid classroom code or invitation link.' },
        { status: 404 }
      );
    }

    const user = await getCurrentUser(req);
    let membershipStatus: 'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED' = 'NONE';

    if (user) {
      const membership = await prisma.classroomMember.findUnique({
        where: {
          classroomId_studentId: {
            classroomId: classroom.id,
            studentId: user.userId,
          },
        },
        select: { status: true },
      });
      if (membership) {
        membershipStatus = membership.status as any;
      }
    }

    return NextResponse.json({
      classroom: {
        id: classroom.id,
        name: classroom.name,
        subject: classroom.subject,
        description: classroom.description,
        grade: classroom.grade,
        institution: classroom.institution,
        imageUrl: classroom.imageUrl ? await createSignedReadUrl(classroom.imageUrl, 3600) : null,
        status: classroom.status,
        joiningEnabled: classroom.joiningEnabled,
        approvalRequired: classroom.approvalRequired,
        teacher: {
          name: classroom.teacher.name,
          institution: classroom.teacher.institution,
        },
        memberCount: classroom._count.members,
        examCount: classroom._count.exams,
      },
      membershipStatus,
    });
  } catch (error: any) {
    console.error('Get join preview error:', error);
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}
