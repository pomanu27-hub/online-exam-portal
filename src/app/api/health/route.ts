import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { isSupabaseStorageConfigured } from '@/lib/storage';

export const dynamic = 'force-dynamic';

export async function GET() {
  let dbStatus: 'connected' | 'unconfigured' | 'error' = 'unconfigured';

  if (process.env.DATABASE_URL) {
    try {
      await prisma.$queryRaw`SELECT 1`;
      dbStatus = 'connected';
    } catch {
      dbStatus = 'error';
    }
  }

  return NextResponse.json({
    ok: dbStatus !== 'error',
    service: 'online-exam-portal',
    database: dbStatus,
    storage: isSupabaseStorageConfigured() ? 'supabase-private' : 'unconfigured',
    timestamp: new Date().toISOString(),
  });
}
