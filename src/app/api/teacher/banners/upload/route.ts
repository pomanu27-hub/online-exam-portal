import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { isTeacherOrAdmin, recordBannerAuditLog } from '@/lib/banners';
import {
  sanitizeFileName,
  uploadBannerToPublicStorage,
  validateBannerImageFile,
} from '@/lib/storage';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    if (!isTeacherOrAdmin(user)) {
      return NextResponse.json(
        { error: 'Forbidden: Only authorized teachers or admins can upload banner images' },
        { status: 403 }
      );
    }

    const formData = await req.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'No image file provided' }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const validation = validateBannerImageFile(file.name, file.type, buffer);
    if (!validation.valid) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const { base } = sanitizeFileName(file.name, validation.ext);
    const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const objectKey = `uploads/${uniqueSuffix}-${base}${validation.ext}`;

    const uploaded = await uploadBannerToPublicStorage({
      objectKey,
      buffer,
      contentType: validation.contentType,
    });

    await recordBannerAuditLog({
      action: 'UPLOAD',
      actor: user,
      details: `Uploaded banner image "${file.name}" (${Math.round(buffer.length / 1024)} KB) to Supabase Storage`,
    });

    return NextResponse.json(
      {
        storageRef: uploaded.storageRef,
        publicUrl: uploaded.publicUrl,
        fileName: file.name,
        fileSize: buffer.length,
        contentType: validation.contentType,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('Banner image upload error:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to upload banner image' },
      { status: 500 }
    );
  }
}
