import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getExamTiming, finalizeSubmissionOnServer } from '@/lib/examSession';
import { deleteFromPrivateStorage } from '@/lib/storage';

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; fileId: string }> }
) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id, fileId } = await params;

    const fileRecord = await prisma.cqSubmissionFile.findUnique({
      where: { id: fileId },
      include: {
        submission: {
          include: {
            exam: { select: { durationMinutes: true, endTime: true } },
          },
        },
      },
    });

    if (!fileRecord) {
      return NextResponse.json({ error: 'File record not found' }, { status: 404 });
    }

    if (
      fileRecord.submission.studentId !== user.userId ||
      fileRecord.submission.examId !== id
    ) {
      return NextResponse.json({ error: 'Unauthorized to delete this file' }, { status: 403 });
    }

    if (fileRecord.submission.status !== 'IN_PROGRESS') {
      return NextResponse.json({ error: 'Cannot remove files after submission' }, { status: 400 });
    }

    const timing = getExamTiming(
      fileRecord.submission.startedAt,
      fileRecord.submission.exam.durationMinutes,
      Date.now(),
      fileRecord.submission.exam.endTime
    );
    if (timing.isHardExpired) {
      await finalizeSubmissionOnServer(fileRecord.submission.id);
      return NextResponse.json({ error: 'Exam time has expired' }, { status: 403 });
    }

    await prisma.cqSubmissionFile.delete({
      where: { id: fileId },
    });

    await deleteFromPrivateStorage(fileRecord.fileUrl);

    return NextResponse.json({ success: true, message: 'File removed successfully' });
  } catch (error: any) {
    console.error('Delete CQ file error:', error);
    return NextResponse.json({ error: error.message || 'Failed to remove file' }, { status: 500 });
  }
}
