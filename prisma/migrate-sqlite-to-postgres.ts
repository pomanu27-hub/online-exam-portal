import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { PrismaClient } from '@prisma/client';
import { createClient } from '@supabase/supabase-js';

const requireFromHere = createRequire(import.meta.url);

const prisma = new PrismaClient();

const PAPERS_BUCKET = process.env.SUPABASE_PAPERS_BUCKET || 'exam-papers';
const SUBMISSIONS_BUCKET = process.env.SUPABASE_SUBMISSIONS_BUCKET || 'cq-submissions';

function toDate(val: any): Date | null {
  if (val === null || val === undefined || val === '') return null;
  if (typeof val === 'number') return new Date(val);
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? null : d;
}

function getSupabaseAdmin() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function ensurePrivateBucket(supabase: any, bucket: string) {
  const { data: existing } = await supabase.storage.getBucket(bucket);
  if (!existing) {
    const { error } = await supabase.storage.createBucket(bucket, {
      public: false,
      fileSizeLimit: 20 * 1024 * 1024,
    });
    if (error && !error.message?.toLowerCase().includes('already exists')) {
      throw error;
    }
  }
}

async function migrateLocalFileToSupabase(
  supabase: any,
  localUrl: string | null | undefined,
  defaultBucket: string,
  defaultFolder: string
): Promise<string | null> {
  if (!localUrl) return null;
  if (localUrl.startsWith('storage://')) return localUrl;
  if (localUrl.startsWith('http://') || localUrl.startsWith('https://')) return localUrl;

  const rel = localUrl.replace(/^\/+/, '');
  const cleanObjectKey = rel.startsWith('uploads/') ? rel.slice('uploads/'.length) : `${defaultFolder}/${path.basename(rel)}`;
  const targetRef = `storage://${defaultBucket}/${cleanObjectKey}`;

  if (!supabase) {
    console.warn(`[storage] SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY unset; rewrote ref only: ${targetRef}`);
    return targetRef;
  }

  const diskPath = path.join(process.cwd(), 'public', rel);
  if (!fs.existsSync(diskPath)) {
    console.warn(`[storage] Local file missing on disk, keeping ref: ${diskPath}`);
    return targetRef;
  }

  const buffer = fs.readFileSync(diskPath);
  const { error } = await supabase.storage.from(defaultBucket).upload(cleanObjectKey, buffer, {
    upsert: true,
    contentType: 'application/octet-stream',
  });
  if (error) {
    console.warn(`[storage] Upload warning for ${cleanObjectKey}: ${error.message}`);
  } else {
    console.log(`[storage] Uploaded ${diskPath} -> ${targetRef}`);
  }
  return targetRef;
}

function loadSqliteData() {
  const sqlitePath = path.join(process.cwd(), 'prisma', 'dev.db');
  const backupPath = path.join(process.cwd(), 'prisma', 'sqlite-backup.json');

  if (fs.existsSync(backupPath)) {
    console.log('Reading snapshot from prisma/sqlite-backup.json...');
    return JSON.parse(fs.readFileSync(backupPath, 'utf-8'));
  }

  if (fs.existsSync(sqlitePath)) {
    console.log('Reading directly from prisma/dev.db via node:sqlite...');
    const { DatabaseSync } = requireFromHere('node:sqlite') as {
      DatabaseSync: new (path: string, opts?: { readOnly?: boolean }) => any;
    };
    const db = new DatabaseSync(sqlitePath, { readOnly: true });
    const tables = [
      'User',
      'Classroom',
      'ClassroomMember',
      'ClassroomAnnouncement',
      'Exam',
      'McqQuestion',
      'CqQuestion',
      'Submission',
      'CqSubmissionFile',
      'CqEvaluation',
    ];
    const dump: Record<string, any[]> = {};
    for (const t of tables) {
      dump[t] = db.prepare(`SELECT * FROM "${t}"`).all();
    }
    return dump;
  }

  throw new Error('Neither prisma/sqlite-backup.json nor prisma/dev.db was found.');
}

async function main() {
  if (!process.env.DATABASE_URL?.startsWith('postgres')) {
    throw new Error('DATABASE_URL must point to PostgreSQL before running SQLite -> PostgreSQL migration.');
  }

  const data = loadSqliteData();
  const supabase = getSupabaseAdmin();

  if (supabase) {
    await ensurePrivateBucket(supabase, PAPERS_BUCKET);
    await ensurePrivateBucket(supabase, SUBMISSIONS_BUCKET);
  }

  console.log('Migrating Users...');
  for (const u of data.User || []) {
    await prisma.user.upsert({
      where: { id: u.id },
      update: {
        username: u.username,
        email: u.email || null,
        name: u.name,
        password: u.password,
        role: u.role,
        status: u.status,
        institution: u.institution || null,
        phone: u.phone || null,
      },
      create: {
        id: u.id,
        username: u.username,
        email: u.email || null,
        name: u.name,
        password: u.password,
        role: u.role,
        status: u.status,
        institution: u.institution || null,
        phone: u.phone || null,
        createdAt: toDate(u.createdAt) || new Date(),
      },
    });
  }

  console.log('Migrating Classrooms...');
  for (const c of data.Classroom || []) {
    const migratedCover = await migrateLocalFileToSupabase(supabase, c.imageUrl, PAPERS_BUCKET, 'covers');
    await prisma.classroom.upsert({
      where: { id: c.id },
      update: {
        name: c.name,
        subject: c.subject,
        description: c.description || null,
        grade: c.grade || null,
        institution: c.institution || null,
        imageUrl: migratedCover,
        teacherId: c.teacherId,
        joinCode: c.joinCode,
        invitationToken: c.invitationToken,
        approvalRequired: Boolean(c.approvalRequired),
        joiningEnabled: Boolean(c.joiningEnabled),
        status: c.status,
      },
      create: {
        id: c.id,
        name: c.name,
        subject: c.subject,
        description: c.description || null,
        grade: c.grade || null,
        institution: c.institution || null,
        imageUrl: migratedCover,
        teacherId: c.teacherId,
        joinCode: c.joinCode,
        invitationToken: c.invitationToken,
        approvalRequired: Boolean(c.approvalRequired),
        joiningEnabled: Boolean(c.joiningEnabled),
        status: c.status,
        createdAt: toDate(c.createdAt) || new Date(),
        updatedAt: toDate(c.updatedAt) || new Date(),
      },
    });
  }

  console.log('Migrating ClassroomMembers & Announcements...');
  for (const m of data.ClassroomMember || []) {
    await prisma.classroomMember.upsert({
      where: { id: m.id },
      update: { status: m.status },
      create: {
        id: m.id,
        classroomId: m.classroomId,
        studentId: m.studentId,
        status: m.status,
        joinedAt: toDate(m.joinedAt) || new Date(),
      },
    });
  }

  for (const a of data.ClassroomAnnouncement || []) {
    await prisma.classroomAnnouncement.upsert({
      where: { id: a.id },
      update: { title: a.title, content: a.content },
      create: {
        id: a.id,
        classroomId: a.classroomId,
        teacherId: a.teacherId,
        title: a.title,
        content: a.content,
        createdAt: toDate(a.createdAt) || new Date(),
      },
    });
  }

  console.log('Migrating Exams & Questions...');
  for (const ex of data.Exam || []) {
    const migratedPaper = await migrateLocalFileToSupabase(supabase, ex.questionPaperUrl, PAPERS_BUCKET, 'papers');
    await prisma.exam.upsert({
      where: { id: ex.id },
      update: {
        title: ex.title,
        description: ex.description || null,
        classroomId: ex.classroomId || null,
        teacherId: ex.teacherId || null,
        startTime: toDate(ex.startTime),
        endTime: toDate(ex.endTime),
        durationMinutes: Number(ex.durationMinutes),
        mcqMarks: Number(ex.mcqMarks),
        negativeMarks: Number(ex.negativeMarks),
        cqTotalMarks: Number(ex.cqTotalMarks),
        questionPaperUrl: migratedPaper,
        questionPaperType: ex.questionPaperType || null,
        questionPaperName: ex.questionPaperName || null,
        status: ex.status,
        optionsPerMcqGlobal: Number(ex.optionsPerMcqGlobal),
      },
      create: {
        id: ex.id,
        title: ex.title,
        description: ex.description || null,
        classroomId: ex.classroomId || null,
        teacherId: ex.teacherId || null,
        startTime: toDate(ex.startTime),
        endTime: toDate(ex.endTime),
        durationMinutes: Number(ex.durationMinutes),
        mcqMarks: Number(ex.mcqMarks),
        negativeMarks: Number(ex.negativeMarks),
        cqTotalMarks: Number(ex.cqTotalMarks),
        questionPaperUrl: migratedPaper,
        questionPaperType: ex.questionPaperType || null,
        questionPaperName: ex.questionPaperName || null,
        status: ex.status,
        optionsPerMcqGlobal: Number(ex.optionsPerMcqGlobal),
        createdAt: toDate(ex.createdAt) || new Date(),
        updatedAt: toDate(ex.updatedAt) || new Date(),
      },
    });
  }

  for (const mq of data.McqQuestion || []) {
    await prisma.mcqQuestion.upsert({
      where: { id: mq.id },
      update: {
        numOptions: Number(mq.numOptions),
        correctOption: mq.correctOption,
        explanation: mq.explanation || null,
      },
      create: {
        id: mq.id,
        examId: mq.examId,
        questionNumber: Number(mq.questionNumber),
        numOptions: Number(mq.numOptions),
        correctOption: mq.correctOption,
        explanation: mq.explanation || null,
      },
    });
  }

  for (const cq of data.CqQuestion || []) {
    await prisma.cqQuestion.upsert({
      where: { id: cq.id },
      update: { title: cq.title || null, marks: Number(cq.marks) },
      create: {
        id: cq.id,
        examId: cq.examId,
        questionNumber: Number(cq.questionNumber),
        title: cq.title || null,
        marks: Number(cq.marks),
      },
    });
  }

  console.log('Migrating Submissions, CQ Files & Evaluations...');
  for (const sub of data.Submission || []) {
    await prisma.submission.upsert({
      where: { id: sub.id },
      update: {
        status: sub.status,
        submittedAt: toDate(sub.submittedAt),
        mcqScore: sub.mcqScore !== null ? Number(sub.mcqScore) : null,
        cqScore: sub.cqScore !== null ? Number(sub.cqScore) : null,
        totalScore: sub.totalScore !== null ? Number(sub.totalScore) : null,
        mcqCorrect: sub.mcqCorrect !== null ? Number(sub.mcqCorrect) : null,
        mcqWrong: sub.mcqWrong !== null ? Number(sub.mcqWrong) : null,
        mcqSkipped: sub.mcqSkipped !== null ? Number(sub.mcqSkipped) : null,
        answersJson: sub.answersJson || null,
        markedForReviewJson: sub.markedForReviewJson || null,
      },
      create: {
        id: sub.id,
        examId: sub.examId,
        studentId: sub.studentId,
        startedAt: toDate(sub.startedAt) || new Date(),
        submittedAt: toDate(sub.submittedAt),
        status: sub.status,
        mcqScore: sub.mcqScore !== null ? Number(sub.mcqScore) : null,
        cqScore: sub.cqScore !== null ? Number(sub.cqScore) : null,
        totalScore: sub.totalScore !== null ? Number(sub.totalScore) : null,
        mcqCorrect: sub.mcqCorrect !== null ? Number(sub.mcqCorrect) : null,
        mcqWrong: sub.mcqWrong !== null ? Number(sub.mcqWrong) : null,
        mcqSkipped: sub.mcqSkipped !== null ? Number(sub.mcqSkipped) : null,
        answersJson: sub.answersJson || null,
        markedForReviewJson: sub.markedForReviewJson || null,
        createdAt: toDate(sub.createdAt) || new Date(),
        updatedAt: toDate(sub.updatedAt) || new Date(),
      },
    });
  }

  for (const cf of data.CqSubmissionFile || []) {
    const migratedUrl = await migrateLocalFileToSupabase(supabase, cf.fileUrl, SUBMISSIONS_BUCKET, 'cq');
    await prisma.cqSubmissionFile.upsert({
      where: { id: cf.id },
      update: {
        fileName: cf.fileName,
        fileUrl: migratedUrl || cf.fileUrl,
        fileType: cf.fileType,
        fileSize: Number(cf.fileSize),
      },
      create: {
        id: cf.id,
        submissionId: cf.submissionId,
        cqQuestionNumber: Number(cf.cqQuestionNumber),
        fileName: cf.fileName,
        fileUrl: migratedUrl || cf.fileUrl,
        fileType: cf.fileType,
        fileSize: Number(cf.fileSize),
        uploadedAt: toDate(cf.uploadedAt) || new Date(),
      },
    });
  }

  for (const ev of data.CqEvaluation || []) {
    await prisma.cqEvaluation.upsert({
      where: { id: ev.id },
      update: {
        marksAwarded: Number(ev.marksAwarded),
        maxMarks: Number(ev.maxMarks),
        feedback: ev.feedback || null,
      },
      create: {
        id: ev.id,
        submissionId: ev.submissionId,
        cqQuestionNumber: Number(ev.cqQuestionNumber),
        marksAwarded: Number(ev.marksAwarded),
        maxMarks: Number(ev.maxMarks),
        feedback: ev.feedback || null,
        evaluatedAt: toDate(ev.evaluatedAt) || new Date(),
      },
    });
  }

  console.log('SQLite -> PostgreSQL migration completed successfully!');
}

main()
  .catch((err) => {
    console.error('Migration failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
