import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import fs from 'fs';
import path from 'path';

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
        submission: true,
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

    // Delete record from DB
    await prisma.cqSubmissionFile.delete({
      where: { id: fileId },
    });

    // Optionally delete from disk
    try {
      const filePath = path.join(process.cwd(), 'public', fileRecord.fileUrl.replace(/^\//, ''));
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch (fsErr) {
      console.warn('Could not delete file from disk:', fsErr);
    }

    return NextResponse.json({ success: true, message: 'File removed successfully' });
  } catch (error: any) {
    console.error('Delete CQ file error:', error);
    return NextResponse.json({ error: error.message || 'Failed to remove file' }, { status: 500 });
  }
}
