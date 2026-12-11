import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { formatLockdownWarning } from './examSession';

// Mock Prisma & Auth & Authorization for deterministic unit testing of the lockdown route logic
const mockState = {
  submission: {
    id: 'sub_1',
    examId: 'exam_1',
    studentId: 'student_1',
    startedAt: new Date(Date.now() - 60_000),
    submittedAt: null as Date | null,
    status: 'IN_PROGRESS',
    violationCount: 0,
    submissionReason: 'MANUAL_SUBMIT',
    terminatedAt: null as Date | null,
    answersJson: '{"1":"A"}',
    markedForReviewJson: '[]',
    mcqScore: null as number | null,
    mcqCorrect: null as number | null,
    mcqWrong: null as number | null,
    mcqSkipped: null as number | null,
    cqScore: null as number | null,
    totalScore: null as number | null,
    exam: {
      id: 'exam_1',
      durationMinutes: 30,
      endTime: null,
      lockdownEnabled: true,
      maxViolations: 2,
      lockdownWarningMessage: null as string | null,
      autoSubmitOnViolation: true,
      mcqMarks: 1,
      negativeMarks: 0.25,
      mcqQuestions: [
        { questionNumber: 1, correctOption: 'A' },
        { questionNumber: 2, correctOption: 'B' },
      ],
      cqQuestions: [{ questionNumber: 1, marks: 10 }],
    },
  },
  violations: [] as any[],
};

vi.mock('@/lib/auth', () => ({
  getCurrentUser: vi.fn(async () => ({
    userId: 'student_1',
    username: 'stu1',
    name: 'Student One',
    role: 'STUDENT',
  })),
}));

vi.mock('@/lib/classroomCode', () => ({
  authorizeStudentForClassroomExam: vi.fn(async () => ({ ok: true })),
}));

vi.mock('@/lib/prisma', () => {
  const prismaMock: any = {
    submission: {
      findUnique: vi.fn(async ({ where }: any) => {
        if (
          where?.id === mockState.submission.id ||
          (where?.examId_studentId?.examId === 'exam_1' &&
            where?.examId_studentId?.studentId === 'student_1')
        ) {
          return { ...mockState.submission };
        }
        return null;
      }),
      update: vi.fn(async ({ data }: any) => {
        if (data?.violationCount?.increment) {
          mockState.submission.violationCount += data.violationCount.increment;
        }
        if (data?.answersJson !== undefined) {
          mockState.submission.answersJson = data.answersJson;
        }
        return { ...mockState.submission };
      }),
      updateMany: vi.fn(async ({ where, data }: any) => {
        if (
          where?.id === mockState.submission.id &&
          where?.status === mockState.submission.status
        ) {
          Object.assign(mockState.submission, data);
          return { count: 1 };
        }
        return { count: 0 };
      }),
    },
    examViolation: {
      findFirst: vi.fn(async ({ where }: any) => {
        const prefix = where?.details?.startsWith;
        if (!prefix) return null;
        return mockState.violations.find((v) => String(v.details || '').startsWith(prefix)) || null;
      }),
      create: vi.fn(async ({ data }: any) => {
        const row = { id: `viol_${mockState.violations.length + 1}`, occurredAt: new Date(), ...data };
        mockState.violations.push(row);
        return row;
      }),
    },
    $transaction: vi.fn(async (cb: any) => cb(prismaMock)),
  };
  return { prisma: prismaMock };
});

import { POST as violationHandler } from '@/app/api/student/exams/[id]/violation/route';
import { POST as submitHandler } from '@/app/api/student/exams/[id]/submit/route';

describe('Examination Lockdown & Violation System', () => {
  beforeEach(() => {
    mockState.submission.status = 'IN_PROGRESS';
    mockState.submission.violationCount = 0;
    mockState.submission.submissionReason = 'MANUAL_SUBMIT';
    mockState.submission.terminatedAt = null;
    mockState.submission.submittedAt = null;
    mockState.submission.answersJson = '{"1":"A"}';
    mockState.submission.exam.lockdownEnabled = true;
    mockState.submission.exam.maxViolations = 2;
    mockState.submission.exam.autoSubmitOnViolation = true;
    mockState.submission.exam.lockdownWarningMessage = null;
    mockState.violations = [];
  });

  it('formats standard warning and auto-termination messages accurately', () => {
    expect(formatLockdownWarning(1, 2)).toBe(
      'Warning 1/2: You have left the examination environment. If you do this again, your examination will be automatically submitted and terminated.'
    );
    expect(formatLockdownWarning(2, 2)).toBe(
      'Your examination has been automatically submitted because you violated the examination rules twice.'
    );
    expect(formatLockdownWarning(1, 3, 'Stay inside the test tab.')).toBe(
      'Warning 1/3: Stay inside the test tab.'
    );
  });

  it('records 1st violation with warning, deduplicates same episode, and terminates on 2nd violation saving answers', async () => {
    // First tab switch
    const req1 = new NextRequest('http://localhost/api/student/exams/exam_1/violation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        violationType: 'TAB_SWITCH',
        episodeId: 'ep_1',
        answers: { '1': 'A' },
      }),
    });
    const res1 = await violationHandler(req1, { params: Promise.resolve({ id: 'exam_1' }) });
    expect(res1.status).toBe(200);
    const data1 = await res1.json();
    expect(data1.recorded).toBe(true);
    expect(data1.terminated).toBe(false);
    expect(data1.violationCount).toBe(1);
    expect(data1.message).toContain('Warning 1/2:');

    // Concurrent blur event with same episodeId must NOT double count
    const reqDupEp = new NextRequest('http://localhost/api/student/exams/exam_1/violation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        violationType: 'WINDOW_BLUR',
        episodeId: 'ep_1',
        answers: { '1': 'A' },
      }),
    });
    const resDupEp = await violationHandler(reqDupEp, { params: Promise.resolve({ id: 'exam_1' }) });
    const dataDupEp = await resDupEp.json();
    expect(dataDupEp.deduplicated).toBe(true);
    expect(dataDupEp.violationCount).toBe(1);
    expect(mockState.submission.status).toBe('IN_PROGRESS');

    // Second tab switch -> triggers auto-submit & EXAM_LOCKDOWN_VIOLATION
    const req2 = new NextRequest('http://localhost/api/student/exams/exam_1/violation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        violationType: 'TAB_SWITCH',
        episodeId: 'ep_2',
        answers: { '1': 'A', '2': 'B' },
      }),
    });
    const res2 = await violationHandler(req2, { params: Promise.resolve({ id: 'exam_1' }) });
    expect(res2.status).toBe(200);
    const data2 = await res2.json();
    expect(data2.recorded).toBe(true);
    expect(data2.terminated).toBe(true);
    expect(data2.violationCount).toBe(2);
    expect(data2.submissionReason).toBe('EXAM_LOCKDOWN_VIOLATION');
    expect(data2.message).toBe(
      'Your examination has been automatically submitted because you violated the examination rules twice.'
    );
    expect(data2.scoring.finalScore).toBe(2); // 2 correct answers preserved!
    expect(mockState.submission.status).toBe('SUBMITTED');
  });

  it('prevents duplicate submissions and extra violations after termination', async () => {
    mockState.submission.status = 'SUBMITTED';
    mockState.submission.violationCount = 2;
    mockState.submission.submissionReason = 'EXAM_LOCKDOWN_VIOLATION';

    // Repeated submit call rejected cleanly
    const dupSubmitRes = await submitHandler(
      new NextRequest('http://localhost/api/student/exams/exam_1/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers: { '1': 'A' } }),
      }),
      { params: Promise.resolve({ id: 'exam_1' }) }
    );
    expect(dupSubmitRes.status).toBe(400);

    // Extra violation call does not increment past termination
    const extraViolRes = await violationHandler(
      new NextRequest('http://localhost/api/student/exams/exam_1/violation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ violationType: 'TAB_SWITCH', episodeId: 'ep_3' }),
      }),
      { params: Promise.resolve({ id: 'exam_1' }) }
    );
    const extraViolData = await extraViolRes.json();
    expect(extraViolData.alreadySubmitted).toBe(true);
    expect(extraViolData.violationCount).toBe(2);
    expect(mockState.violations.length).toBe(0);
  });

  it('skips recording when lockdown is disabled by teacher', async () => {
    mockState.submission.exam.lockdownEnabled = false;

    const res = await violationHandler(
      new NextRequest('http://localhost/api/student/exams/exam_1/violation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ violationType: 'TAB_SWITCH', episodeId: 'ep_off' }),
      }),
      { params: Promise.resolve({ id: 'exam_1' }) }
    );
    const data = await res.json();
    expect(data.lockdownEnabled).toBe(false);
    expect(data.terminated).toBe(false);
    expect(mockState.submission.violationCount).toBe(0);
  });
});
