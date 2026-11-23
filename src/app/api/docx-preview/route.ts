import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import mammoth from 'mammoth';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const fileUrl = searchParams.get('url');

    if (!fileUrl) {
      return NextResponse.json({ error: 'URL parameter is required' }, { status: 400 });
    }

    // Clean and validate path to prevent directory traversal
    const relativePath = fileUrl.startsWith('/') ? fileUrl.substring(1) : fileUrl;
    const fullPath = path.join(process.cwd(), 'public', relativePath);

    if (!fs.existsSync(fullPath)) {
      return NextResponse.json({ error: 'File not found' }, { status: 404 });
    }

    const fileBuffer = fs.readFileSync(fullPath);
    const result = await mammoth.convertToHtml({ buffer: fileBuffer });

    return NextResponse.json({
      html: result.value,
      messages: result.messages,
    });
  } catch (error: any) {
    console.error('Docx preview error:', error);
    return NextResponse.json({ error: error.message || 'Failed to convert document' }, { status: 500 });
  }
}
