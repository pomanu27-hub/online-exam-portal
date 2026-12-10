import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import {
  MAX_COVER_SIZE,
  PAPERS_BUCKET,
  createSignedReadUrl,
  createSignedUploadTarget,
  parseStorageRef,
  sanitizeFileName,
  uploadBufferToPrivateStorage,
} from '@/lib/storage';
import path from 'path';

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user || (user.role !== 'TEACHER' && user.role !== 'ADMIN')) {
      return NextResponse.json({ error: 'Unauthorized: Teacher access required' }, { status: 403 });
    }

    const contentType = req.headers.get('content-type') || '';

    if (contentType.includes('application/json')) {
      const body = await req.json();
      if (body.action === 'sign') {
        const fileName = String(body.fileName || '');
        const fileSize = Number(body.fileSize || 0);
        const ext = path.extname(fileName).toLowerCase();

        if (!['.png', '.jpg', '.jpeg', '.webp'].includes(ext)) {
          return NextResponse.json(
            { error: 'Only PNG, JPG, or WEBP images are supported' },
            { status: 400 }
          );
        }
        if (!Number.isFinite(fileSize) || fileSize <= 0 || fileSize > MAX_COVER_SIZE) {
          return NextResponse.json({ error: 'Cover image exceeds 5 MB limit' }, { status: 400 });
        }

        const { base } = sanitizeFileName(fileName, ext);
        const objectKey = `covers/cover_${user.userId}_${Date.now()}_${base}${ext}`;
        const signed = await createSignedUploadTarget({ bucket: PAPERS_BUCKET, objectKey });
        return NextResponse.json(signed);
      }

      if (body.action === 'confirm') {
        const storageRef = String(body.storageRef || '');
        const parsed = parseStorageRef(storageRef);
        if (!parsed || parsed.bucket !== PAPERS_BUCKET || !parsed.key.startsWith(`covers/cover_${user.userId}_`)) {
          return NextResponse.json({ error: 'Invalid cover reference' }, { status: 400 });
        }
        const previewUrl = await createSignedReadUrl(storageRef, 3600);
        return NextResponse.json({ url: storageRef, previewUrl });
      }
    }

    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    if (!file) {
      return NextResponse.json({ error: 'No image uploaded' }, { status: 400 });
    }
    if (file.size > MAX_COVER_SIZE) {
      return NextResponse.json({ error: 'Cover image exceeds 5 MB limit' }, { status: 400 });
    }

    const ext = path.extname(file.name).toLowerCase();
    if (!['.png', '.jpg', '.jpeg', '.webp'].includes(ext)) {
      return NextResponse.json(
        { error: 'Only PNG, JPG, or WEBP images are supported' },
        { status: 400 }
      );
    }

    const { base } = sanitizeFileName(file.name, ext);
    const objectKey = `covers/cover_${user.userId}_${Date.now()}_${base}${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    const storageRef = await uploadBufferToPrivateStorage({
      bucket: PAPERS_BUCKET,
      objectKey,
      buffer,
      contentType: file.type || 'image/jpeg',
    });
    const previewUrl = await createSignedReadUrl(storageRef, 3600);

    return NextResponse.json({ url: storageRef, previewUrl });
  } catch (error: any) {
    console.error('Upload cover error:', error);
    return NextResponse.json({ error: error.message || 'Upload failed' }, { status: 500 });
  }
}
