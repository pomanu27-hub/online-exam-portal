import { describe, it, expect, afterAll } from 'vitest';
import { NextRequest } from 'next/server';
import { prisma } from './prisma';
import { POST as loginHandler } from '@/app/api/auth/login/route';
import { POST as registerHandler } from '@/app/api/auth/register/route';
import { POST as createExamHandler, GET as listAdminExamsHandler } from '@/app/api/admin/exams/route';
import { PUT as updateExamHandler, DELETE as deleteExamHandler } from '@/app/api/admin/exams/[id]/route';
import { POST as uploadPaperHandler } from '@/app/api/admin/upload-paper/route';
import { GET as getStudentExamHandler } from '@/app/api/student/exams/[id]/route';
import { POST as startExamHandler } from '@/app/api/student/exams/[id]/start/route';
import { POST as autosaveHandler } from '@/app/api/student/exams/[id]/autosave/route';
import { POST as uploadCqHandler } from '@/app/api/student/exams/[id]/upload-cq/route';
import { POST as submitExamHandler } from '@/app/api/student/exams/[id]/submit/route';
import { GET as getResultHandler } from '@/app/api/student/exams/[id]/result/route';
import { POST as gradeCqHandler } from '@/app/api/admin/submissions/[id]/grade-cq/route';
import { GET as exportCsvHandler } from '@/app/api/admin/exams/[id]/submissions/export/route';
import { GET as docxPreviewHandler } from '@/app/api/docx-preview/route';

function makeJsonReq(url: string, method: string, body?: any, token?: string) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return new NextRequest(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

describe('Online Exam API Integration Tests', () => {
  const createdExamIds: string[] = [];
  const createdUserIds: string[] = [];
  const createdClassroomIds: string[] = [];
  let adminToken = '';
  let adminUserId = '';
  let studentToken = '';
  let testStudentId = '';
  let testClassroomId = '';
  let examId = '';
  let submissionId = '';

  afterAll(async () => {
    for (const id of createdExamIds) {
      await prisma.exam.deleteMany({ where: { id } }).catch(() => {});
    }
    for (const id of createdClassroomIds) {
      await prisma.classroom.deleteMany({ where: { id } }).catch(() => {});
    }
    for (const id of createdUserIds) {
      await prisma.user.deleteMany({ where: { id } }).catch(() => {});
    }
    await prisma.$disconnect();
  });

  it('authenticates seeded admin and registers a new student', async () => {
    const adminRes = await loginHandler(
      makeJsonReq('http://localhost/api/auth/login', 'POST', {
        username: 'admin',
        password: 'admin123',
      })
    );
    expect(adminRes.status).toBe(200);
    const adminData = await adminRes.json();
    expect(adminData.user.role).toBe('ADMIN');
    adminToken = adminData.token;
    adminUserId = adminData.user.id;

    const uniqueUser = `teststudent_${Date.now()}`;
    const regRes = await registerHandler(
      makeJsonReq('http://localhost/api/auth/register', 'POST', {
        username: uniqueUser,
        name: 'Test Student বাংলা',
        password: 'password123',
      })
    );
    expect(regRes.status).toBe(200);
    const regData = await regRes.json();
    expect(regData.user.role).toBe('STUDENT');
    studentToken = regData.token;
    testStudentId = regData.user.id;
    createdUserIds.push(regData.user.id);

    // Create a test classroom and enroll the test student as APPROVED
    const cls = await prisma.classroom.create({
      data: {
        name: 'Integration Test Classroom',
        subject: 'Physics',
        teacherId: adminUserId,
        joinCode: `ITC-${Date.now().toString().slice(-4)}`,
        invitationToken: `itc_tok_${Date.now()}`,
        status: 'ACTIVE',
        members: {
          create: {
            studentId: testStudentId,
            status: 'APPROVED',
          },
        },
      },
    });
    createdClassroomIds.push(cls.id);
    testClassroomId = cls.id;
  });

  it('prevents students from accessing admin routes', async () => {
    const res = await listAdminExamsHandler(
      makeJsonReq('http://localhost/api/admin/exams', 'GET', undefined, studentToken)
    );
    expect(res.status).toBe(403);

    const createRes = await createExamHandler(
      makeJsonReq(
        'http://localhost/api/admin/exams',
        'POST',
        { title: 'Unauthorized Exam' },
        studentToken
      )
    );
    expect(createRes.status).toBe(403);
  });

  it('validates file type and magic bytes on paper upload', async () => {
    const badForm = new FormData();
    badForm.append('file', new File(['not a pdf'], 'malicious.exe', { type: 'application/octet-stream' }));
    const req1 = new NextRequest('http://localhost/api/admin/upload-paper', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: badForm,
    });
    const res1 = await uploadPaperHandler(req1);
    expect(res1.status).toBe(400);

    const fakePdfForm = new FormData();
    fakePdfForm.append('file', new File(['<html>not pdf</html>'], 'fake.pdf', { type: 'application/pdf' }));
    const req2 = new NextRequest('http://localhost/api/admin/upload-paper', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: fakePdfForm,
    });
    const res2 = await uploadPaperHandler(req2);
    expect(res2.status).toBe(400);

    // 20 MB limit check on paper upload
    const bigPdf = new File([new Uint8Array(20 * 1024 * 1024 + 10)], 'huge.pdf', {
      type: 'application/pdf',
    });
    const bigForm = new FormData();
    bigForm.append('file', bigPdf);
    const req3 = new NextRequest('http://localhost/api/admin/upload-paper', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: bigForm,
    });
    const res3 = await uploadPaperHandler(req3);
    expect(res3.status).toBe(400);
    const data3 = await res3.json();
    expect(data3.error).toContain('20 MB');

    // Docx preview auth & directory traversal check
    const unauthDocx = await docxPreviewHandler(
      new NextRequest('http://localhost/api/docx-preview?url=storage://exam-papers/papers/demo.docx')
    );
    expect(unauthDocx.status).toBe(401);

    const traversalDocx = await docxPreviewHandler(
      makeJsonReq(
        'http://localhost/api/docx-preview?url=../../package.json',
        'GET',
        undefined,
        studentToken
      )
    );
    expect(traversalDocx.status).toBe(403);
  });

  it('allows admin to create draft, publish, and edit published exam', async () => {
    const createRes = await createExamHandler(
      makeJsonReq(
        'http://localhost/api/admin/exams',
        'POST',
        {
          title: 'Integration Test Exam (ইন্টিগ্রেশন পরীক্ষা)',
          durationMinutes: 15,
          mcqMarks: 2,
          negativeMarks: 0.5,
          cqTotalMarks: 10,
          classroomId: testClassroomId,
          status: 'DRAFT',
          optionsPerMcqGlobal: 4,
          mcqQuestions: [
            { questionNumber: 1, numOptions: 4, correctOption: 'A', explanation: 'Expl 1' },
            { questionNumber: 2, numOptions: 5, correctOption: 'E', explanation: 'Expl 2' },
            { questionNumber: 3, numOptions: 4, correctOption: 'C', explanation: 'Expl 3' },
          ],
          cqQuestions: [{ questionNumber: 1, title: 'CQ 1 বাংলা', marks: 10 }],
        },
        adminToken
      )
    );
    expect(createRes.status).toBe(200);
    const created = await createRes.json();
    examId = created.exam.id;
    createdExamIds.push(examId);
    expect(created.exam.status).toBe('DRAFT');

    // Draft exam should not be accessible to student
    const hiddenRes = await getStudentExamHandler(
      makeJsonReq(`http://localhost/api/student/exams/${examId}`, 'GET', undefined, studentToken),
      { params: Promise.resolve({ id: examId }) }
    );
    expect(hiddenRes.status).toBe(404);

    // Publish and edit
    const editRes = await updateExamHandler(
      makeJsonReq(
        `http://localhost/api/admin/exams/${examId}`,
        'PUT',
        {
          title: 'Integration Test Exam Published',
          durationMinutes: 15,
          mcqMarks: 2,
          negativeMarks: 0.5,
          cqTotalMarks: 10,
          classroomId: testClassroomId,
          status: 'PUBLISHED',
          optionsPerMcqGlobal: 4,
          mcqQuestions: [
            { questionNumber: 1, numOptions: 4, correctOption: 'A', explanation: 'Expl 1' },
            { questionNumber: 2, numOptions: 5, correctOption: 'E', explanation: 'Expl 2' },
            { questionNumber: 3, numOptions: 4, correctOption: 'C', explanation: 'Expl 3' },
          ],
          cqQuestions: [{ questionNumber: 1, title: 'CQ 1 বাংলা', marks: 10 }],
        },
        adminToken
      ),
      { params: Promise.resolve({ id: examId }) }
    );
    expect(editRes.status).toBe(200);
    const edited = await editRes.json();
    expect(edited.exam.status).toBe('PUBLISHED');
  });

  it('hides answer keys before submit, supports autosave, CQ uploads, submit, and prevents duplicate attempts', async () => {
    const viewRes = await getStudentExamHandler(
      makeJsonReq(`http://localhost/api/student/exams/${examId}`, 'GET', undefined, studentToken),
      { params: Promise.resolve({ id: examId }) }
    );
    expect(viewRes.status).toBe(200);
    const viewData = await viewRes.json();
    for (const q of viewData.exam.mcqQuestions) {
      expect(q.correctOption).toBeUndefined();
      expect(q.explanation).toBeUndefined();
    }

    // Result endpoint must block before submit
    const preResultRes = await getResultHandler(
      makeJsonReq(`http://localhost/api/student/exams/${examId}/result`, 'GET', undefined, studentToken),
      { params: Promise.resolve({ id: examId }) }
    );
    expect(preResultRes.status).toBe(404);

    // Start exam
    const startRes = await startExamHandler(
      makeJsonReq(`http://localhost/api/student/exams/${examId}/start`, 'POST', {}, studentToken),
      { params: Promise.resolve({ id: examId }) }
    );
    expect(startRes.status).toBe(200);
    const startData = await startRes.json();
    submissionId = startData.submission.id;

    // Autosave
    const autosaveRes = await autosaveHandler(
      makeJsonReq(
        `http://localhost/api/student/exams/${examId}/autosave`,
        'POST',
        { answers: { '1': 'A', '2': 'B' }, markedForReview: [2] },
        studentToken
      ),
      { params: Promise.resolve({ id: examId }) }
    );
    expect(autosaveRes.status).toBe(200);

    // Upload CQ file
    const cqForm = new FormData();
    cqForm.append('cqQuestionNumber', '1');
    cqForm.append('file', new File(['sample answer content'], 'answer1.txt', { type: 'text/plain' }));
    const cqUploadRes = await uploadCqHandler(
      new NextRequest(`http://localhost/api/student/exams/${examId}/upload-cq`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${studentToken}` },
        body: cqForm,
      }),
      { params: Promise.resolve({ id: examId }) }
    );
    expect(cqUploadRes.status).toBe(200);
    const cqUploadData = await cqUploadRes.json();
    expect(cqUploadData.file.fileUrl).toBeTruthy();

    // Submit exam (Q1 correct = +2, Q2 wrong = -0.5, Q3 skipped = 0 -> 1.5)
    const submitRes = await submitExamHandler(
      makeJsonReq(
        `http://localhost/api/student/exams/${examId}/submit`,
        'POST',
        { answers: { '1': 'A', '2': 'B' } },
        studentToken
      ),
      { params: Promise.resolve({ id: examId }) }
    );
    expect(submitRes.status).toBe(200);
    const submitData = await submitRes.json();
    expect(submitData.scoring.correctCount).toBe(1);
    expect(submitData.scoring.wrongCount).toBe(1);
    expect(submitData.scoring.skippedCount).toBe(1);
    expect(submitData.scoring.finalScore).toBe(1.5);

    // Duplicate attempt blocked
    const dupRes = await startExamHandler(
      makeJsonReq(`http://localhost/api/student/exams/${examId}/start`, 'POST', {}, studentToken),
      { params: Promise.resolve({ id: examId }) }
    );
    expect(dupRes.status).toBe(400);
  });

  it('shows explanations and pending CQ before grading, then reflects admin CQ grading and CSV export', async () => {
    const res1 = await getResultHandler(
      makeJsonReq(`http://localhost/api/student/exams/${examId}/result`, 'GET', undefined, studentToken),
      { params: Promise.resolve({ id: examId }) }
    );
    expect(res1.status).toBe(200);
    const data1 = await res1.json();
    expect(data1.cqStats.isPending).toBe(true);
    expect(data1.reviewQuestions[0].explanation).toBe('Expl 1');

    // Admin grades CQ
    const gradeRes = await gradeCqHandler(
      makeJsonReq(
        `http://localhost/api/admin/submissions/${submissionId}/grade-cq`,
        'POST',
        {
          evaluations: [{ cqQuestionNumber: 1, marksAwarded: 8.5, feedback: 'Well written' }],
        },
        adminToken
      ),
      { params: Promise.resolve({ id: submissionId }) }
    );
    expect(gradeRes.status).toBe(200);

    // Student sees updated total score (1.5 + 8.5 = 10.0)
    const res2 = await getResultHandler(
      makeJsonReq(`http://localhost/api/student/exams/${examId}/result`, 'GET', undefined, studentToken),
      { params: Promise.resolve({ id: examId }) }
    );
    const data2 = await res2.json();
    expect(data2.cqStats.isPending).toBe(false);
    expect(data2.cqStats.awardedScore).toBe(8.5);
    expect(data2.totalScore).toBe(10);

    // CSV export
    const csvRes = await exportCsvHandler(
      makeJsonReq(
        `http://localhost/api/admin/exams/${examId}/submissions/export`,
        'GET',
        undefined,
        adminToken
      ),
      { params: Promise.resolve({ id: examId }) }
    );
    expect(csvRes.status).toBe(200);
    const csvText = await csvRes.text();
    expect(csvText).toContain('Test Student বাংলা');
    expect(csvText).toContain('10.00');
  });

  it('enforces server-side deadline on submit by ignoring post-deadline answers', async () => {
    // Create a short exam and backdate startedAt beyond deadline + grace
    const createRes = await createExamHandler(
      makeJsonReq(
        'http://localhost/api/admin/exams',
        'POST',
        {
          title: 'Deadline Enforcement Exam',
          durationMinutes: 1,
          mcqMarks: 1,
          negativeMarks: 0,
          cqTotalMarks: 0,
          classroomId: testClassroomId,
          status: 'PUBLISHED',
          mcqQuestions: [{ questionNumber: 1, numOptions: 4, correctOption: 'A' }],
          cqQuestions: [],
        },
        adminToken
      )
    );
    const created = await createRes.json();
    const shortExamId = created.exam.id;
    createdExamIds.push(shortExamId);

    const startRes = await startExamHandler(
      makeJsonReq(`http://localhost/api/student/exams/${shortExamId}/start`, 'POST', {}, studentToken),
      { params: Promise.resolve({ id: shortExamId }) }
    );
    const started = await startRes.json();

    // Backdate startedAt to 5 minutes ago (1 min exam + 15s grace exceeded)
    await prisma.submission.update({
      where: { id: started.submission.id },
      data: { startedAt: new Date(Date.now() - 5 * 60 * 1000) },
    });

    // Late submit trying to send correct answer 'A' should be ignored, keeping empty autosaved answers (score 0)
    const lateSubmitRes = await submitExamHandler(
      makeJsonReq(
        `http://localhost/api/student/exams/${shortExamId}/submit`,
        'POST',
        { answers: { '1': 'A' } },
        studentToken
      ),
      { params: Promise.resolve({ id: shortExamId }) }
    );
    expect(lateSubmitRes.status).toBe(200);
    const lateData = await lateSubmitRes.json();
    expect(lateData.autoFinalizedByDeadline).toBe(true);
    expect(lateData.scoring.finalScore).toBe(0);

    // Cleanup exam
    const delRes = await deleteExamHandler(
      makeJsonReq(`http://localhost/api/admin/exams/${shortExamId}`, 'DELETE', undefined, adminToken),
      { params: Promise.resolve({ id: shortExamId }) }
    );
    expect(delRes.status).toBe(200);
  });
});
