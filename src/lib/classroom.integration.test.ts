import { describe, it, expect, afterAll } from 'vitest';
import { NextRequest } from 'next/server';
import { prisma } from './prisma';
import { POST as loginHandler } from '@/app/api/auth/login/route';
import { POST as registerHandler } from '@/app/api/auth/register/route';
import { POST as registerTeacherHandler } from '@/app/api/auth/register-teacher/route';
import { GET as meHandler } from '@/app/api/auth/me/route';
import {
  GET as teacherClassroomsGet,
  POST as teacherClassroomsPost,
} from '@/app/api/teacher/classrooms/route';
import {
  GET as teacherClassroomDetailGet,
  PATCH as teacherClassroomDetailPatch,
} from '@/app/api/teacher/classrooms/[id]/route';
import { PATCH as memberDecisionPatch } from '@/app/api/teacher/classrooms/[id]/members/[memberId]/route';
import { POST as postAnnouncement } from '@/app/api/teacher/classrooms/[id]/announcements/route';
import { GET as invitePreviewGet } from '@/app/api/join/[codeOrToken]/route';
import { POST as studentJoinPost } from '@/app/api/student/classrooms/join/route';
import { GET as studentDashboardGet } from '@/app/api/student/dashboard/route';
import { GET as studentClassroomDetailGet } from '@/app/api/student/classrooms/[id]/route';
import { POST as createExamHandler } from '@/app/api/admin/exams/route';
import { PUT as updateExamHandler, GET as getExamHandler } from '@/app/api/admin/exams/[id]/route';
import { GET as getStudentExamHandler } from '@/app/api/student/exams/[id]/route';
import { POST as startExamHandler } from '@/app/api/student/exams/[id]/start/route';
import { POST as submitExamHandler } from '@/app/api/student/exams/[id]/submit/route';
import { GET as getResultHandler } from '@/app/api/student/exams/[id]/result/route';
import { POST as gradeCqHandler } from '@/app/api/admin/submissions/[id]/grade-cq/route';
import { PATCH as adminUpdateUserPatch } from '@/app/api/admin/users/[id]/route';

function makeJsonReq(url: string, method: string, body?: any, token?: string) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return new NextRequest(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

describe('Teacher-Based Classroom Management Integration Tests (Section 11 Scenarios)', () => {
  const createdExamIds: string[] = [];
  const createdClassroomIds: string[] = [];
  const createdUserIds: string[] = [];

  let adminToken = '';
  let teacher1Token = '';
  let teacher2Token = '';
  let studentAToken = '';
  let studentBToken = '';

  let teacher1Class1: any = null;
  let teacher1Class2: any = null;
  let teacher2Class: any = null;
  let approvalClass: any = null;
  let class1ExamId = '';
  let class1SubmissionId = '';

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

  it('Scenario 1: Teacher can register and log in; student is blocked from teacher registration routes', async () => {
    const adminRes = await loginHandler(
      makeJsonReq('http://localhost/api/auth/login', 'POST', {
        username: 'admin',
        password: 'admin123',
      })
    );
    expect(adminRes.status).toBe(200);
    adminToken = (await adminRes.json()).token;

    const ts = Date.now();
    const t1Email = `teacher1_${ts}@test.edu`;
    const t1Reg = await registerTeacherHandler(
      makeJsonReq('http://localhost/api/auth/register-teacher', 'POST', {
        name: 'Prof. Anisur Rahman',
        email: t1Email,
        password: 'password123',
        confirmPassword: 'password123',
        institution: 'Dhaka College',
        phone: '01700000001',
      })
    );
    expect(t1Reg.status).toBe(200);
    const t1Data = await t1Reg.json();
    expect(t1Data.user.role).toBe('TEACHER');
    createdUserIds.push(t1Data.user.id);

    // Login using email address
    const t1Login = await loginHandler(
      makeJsonReq('http://localhost/api/auth/login', 'POST', {
        username: t1Email,
        password: 'password123',
      })
    );
    expect(t1Login.status).toBe(200);
    teacher1Token = (await t1Login.json()).token;

    // Second independent teacher
    const t2Reg = await registerTeacherHandler(
      makeJsonReq('http://localhost/api/auth/register-teacher', 'POST', {
        name: 'Prof. Farhana Kabir',
        email: `teacher2_${ts}@test.edu`,
        password: 'password123',
        confirmPassword: 'password123',
      })
    );
    expect(t2Reg.status).toBe(200);
    const t2Data = await t2Reg.json();
    teacher2Token = t2Data.token;
    createdUserIds.push(t2Data.user.id);

    // Register two students
    const sARes = await registerHandler(
      makeJsonReq('http://localhost/api/auth/register', 'POST', {
        username: `studentA_${ts}`,
        name: 'Student A',
        email: `studentA_${ts}@test.edu`,
        password: 'password123',
      })
    );
    const sAData = await sARes.json();
    studentAToken = sAData.token;
    createdUserIds.push(sAData.user.id);

    const sBRes = await registerHandler(
      makeJsonReq('http://localhost/api/auth/register', 'POST', {
        username: `studentB_${ts}`,
        name: 'Student B',
        email: `studentB_${ts}@test.edu`,
        password: 'password123',
      })
    );
    const sBData = await sBRes.json();
    studentBToken = sBData.token;
    createdUserIds.push(sBData.user.id);

    // Student cannot call teacher classroom creation endpoint
    const deniedRes = await teacherClassroomsPost(
      makeJsonReq(
        'http://localhost/api/teacher/classrooms',
        'POST',
        { name: 'Forbidden Class', subject: 'Math' },
        studentAToken
      )
    );
    expect(deniedRes.status).toBe(403);
  });

  it('Scenario 2 & 3: Teacher creates multiple classrooms with unique joinCodes and invitationTokens', async () => {
    const c1Res = await teacherClassroomsPost(
      makeJsonReq(
        'http://localhost/api/teacher/classrooms',
        'POST',
        {
          name: 'HSC Mathematics 2027',
          subject: 'Mathematics',
          description: 'Higher Math Section',
          grade: 'HSC',
          approvalRequired: false,
        },
        teacher1Token
      )
    );
    expect(c1Res.status).toBe(200);
    teacher1Class1 = (await c1Res.json()).classroom;
    createdClassroomIds.push(teacher1Class1.id);

    const c2Res = await teacherClassroomsPost(
      makeJsonReq(
        'http://localhost/api/teacher/classrooms',
        'POST',
        {
          name: 'Engineering Admission Physics',
          subject: 'Physics',
          approvalRequired: false,
        },
        teacher1Token
      )
    );
    expect(c2Res.status).toBe(200);
    teacher1Class2 = (await c2Res.json()).classroom;
    createdClassroomIds.push(teacher1Class2.id);

    const t2CRes = await teacherClassroomsPost(
      makeJsonReq(
        'http://localhost/api/teacher/classrooms',
        'POST',
        {
          name: 'Teacher 2 Private Chemistry',
          subject: 'Chemistry',
          approvalRequired: false,
        },
        teacher2Token
      )
    );
    expect(t2CRes.status).toBe(200);
    teacher2Class = (await t2CRes.json()).classroom;
    createdClassroomIds.push(teacher2Class.id);

    // Unique joinCodes & tokens
    expect(teacher1Class1.joinCode).toBeTruthy();
    expect(teacher1Class1.joinCode).not.toBe(teacher1Class2.joinCode);
    expect(teacher1Class1.invitationToken).not.toBe(teacher1Class2.invitationToken);

    // Post announcement to Class 1
    const annRes = await postAnnouncement(
      makeJsonReq(
        `http://localhost/api/teacher/classrooms/${teacher1Class1.id}/announcements`,
        'POST',
        { title: 'Welcome to HSC Math', content: 'First exam Friday!' },
        teacher1Token
      ),
      { params: Promise.resolve({ id: teacher1Class1.id }) }
    );
    expect(annRes.status).toBe(200);
  });

  it('Scenario 12: Teachers cannot access or edit other teachers private classrooms', async () => {
    // Teacher 1 lists only their own classrooms
    const listT1 = await teacherClassroomsGet(
      makeJsonReq('http://localhost/api/teacher/classrooms', 'GET', undefined, teacher1Token)
    );
    const listData = await listT1.json();
    const ids = listData.classrooms.map((c: any) => c.id);
    expect(ids).toContain(teacher1Class1.id);
    expect(ids).not.toContain(teacher2Class.id);

    // Teacher 1 cannot GET or PATCH Teacher 2's classroom
    const forbiddenGet = await teacherClassroomDetailGet(
      makeJsonReq(
        `http://localhost/api/teacher/classrooms/${teacher2Class.id}`,
        'GET',
        undefined,
        teacher1Token
      ),
      { params: Promise.resolve({ id: teacher2Class.id }) }
    );
    expect(forbiddenGet.status).toBe(403);

    const forbiddenPatch = await teacherClassroomDetailPatch(
      makeJsonReq(
        `http://localhost/api/teacher/classrooms/${teacher2Class.id}`,
        'PATCH',
        { name: 'Hijacked Name' },
        teacher1Token
      ),
      { params: Promise.resolve({ id: teacher2Class.id }) }
    );
    expect(forbiddenPatch.status).toBe(403);
  });

  it('Scenario 4, 5, 6, 7: Student joins via code and invitation link, joins multiple classrooms, duplicate prevented', async () => {
    // Join via code (Class 1)
    const joinCodeRes = await studentJoinPost(
      makeJsonReq(
        'http://localhost/api/student/classrooms/join',
        'POST',
        { codeOrToken: teacher1Class1.joinCode },
        studentAToken
      )
    );
    expect(joinCodeRes.status).toBe(200);
    expect((await joinCodeRes.json()).status).toBe('APPROVED');

    // Join link preview & join via full invitation URL (Teacher 2's class -> multi-teacher!)
    const previewRes = await invitePreviewGet(
      makeJsonReq(`http://localhost/api/join/${teacher2Class.invitationToken}`, 'GET'),
      { params: Promise.resolve({ codeOrToken: teacher2Class.invitationToken }) }
    );
    expect(previewRes.status).toBe(200);
    const previewData = await previewRes.json();
    expect(previewData.classroom.name).toBe('Teacher 2 Private Chemistry');

    const joinUrlRes = await studentJoinPost(
      makeJsonReq(
        'http://localhost/api/student/classrooms/join',
        'POST',
        { codeOrToken: `https://examportal.local/join/${teacher2Class.invitationToken}` },
        studentAToken
      )
    );
    expect(joinUrlRes.status).toBe(200);
    expect((await joinUrlRes.json()).status).toBe('APPROVED');

    // Student A now sees BOTH classrooms in Student Dashboard
    const dashRes = await studentDashboardGet(
      makeJsonReq('http://localhost/api/student/dashboard', 'GET', undefined, studentAToken)
    );
    const dashData = await dashRes.json();
    expect(dashData.classrooms.length).toBe(2);

    // Duplicate join attempt prevented
    const dupRes = await studentJoinPost(
      makeJsonReq(
        'http://localhost/api/student/classrooms/join',
        'POST',
        { codeOrToken: teacher1Class1.joinCode },
        studentAToken
      )
    );
    expect(dupRes.status).toBe(409);

    // Student B joins Class 2 only (NOT Class 1)
    const sBJoinRes = await studentJoinPost(
      makeJsonReq(
        'http://localhost/api/student/classrooms/join',
        'POST',
        { codeOrToken: teacher1Class2.joinCode },
        studentBToken
      )
    );
    expect(sBJoinRes.status).toBe(200);
  });

  it('Scenario 8: Approval-required classroom holds PENDING until teacher approves or rejects, and supports revoke/disable', async () => {
    const appRes = await teacherClassroomsPost(
      makeJsonReq(
        'http://localhost/api/teacher/classrooms',
        'POST',
        {
          name: 'Selective Batch',
          subject: 'ICT',
          approvalRequired: true,
        },
        teacher1Token
      )
    );
    approvalClass = (await appRes.json()).classroom;
    createdClassroomIds.push(approvalClass.id);

    // Student B requests join -> PENDING
    const reqJoin = await studentJoinPost(
      makeJsonReq(
        'http://localhost/api/student/classrooms/join',
        'POST',
        { codeOrToken: approvalClass.joinCode },
        studentBToken
      )
    );
    expect(reqJoin.status).toBe(200);
    expect((await reqJoin.json()).status).toBe('PENDING');

    // Student B cannot open classroom while still PENDING
    const blockedDetail = await studentClassroomDetailGet(
      makeJsonReq(
        `http://localhost/api/student/classrooms/${approvalClass.id}`,
        'GET',
        undefined,
        studentBToken
      ),
      { params: Promise.resolve({ id: approvalClass.id }) }
    );
    expect(blockedDetail.status).toBe(403);

    // Teacher fetches members & approves Student B
    const tDetailRes = await teacherClassroomDetailGet(
      makeJsonReq(
        `http://localhost/api/teacher/classrooms/${approvalClass.id}`,
        'GET',
        undefined,
        teacher1Token
      ),
      { params: Promise.resolve({ id: approvalClass.id }) }
    );
    const pendingMember = (await tDetailRes.json()).classroom.members.find(
      (m: any) => m.status === 'PENDING'
    );
    expect(pendingMember).toBeTruthy();

    const approveRes = await memberDecisionPatch(
      makeJsonReq(
        `http://localhost/api/teacher/classrooms/${approvalClass.id}/members/${pendingMember.id}`,
        'PATCH',
        { status: 'APPROVED' },
        teacher1Token
      ),
      { params: Promise.resolve({ id: approvalClass.id, memberId: pendingMember.id }) }
    );
    expect(approveRes.status).toBe(200);

    // Now Student B can open classroom detail
    const allowedDetail = await studentClassroomDetailGet(
      makeJsonReq(
        `http://localhost/api/student/classrooms/${approvalClass.id}`,
        'GET',
        undefined,
        studentBToken
      ),
      { params: Promise.resolve({ id: approvalClass.id }) }
    );
    expect(allowedDetail.status).toBe(200);

    // Revoke link makes old token return 404
    const oldToken = approvalClass.invitationToken;
    await teacherClassroomDetailPatch(
      makeJsonReq(
        `http://localhost/api/teacher/classrooms/${approvalClass.id}`,
        'PATCH',
        { action: 'revoke_link' },
        teacher1Token
      ),
      { params: Promise.resolve({ id: approvalClass.id }) }
    );
    const oldLinkJoin = await studentJoinPost(
      makeJsonReq(
        'http://localhost/api/student/classrooms/join',
        'POST',
        { codeOrToken: oldToken },
        studentAToken
      )
    );
    expect(oldLinkJoin.status).toBe(404);
  });

  it('Scenario 9, 10, 11, 13: Classroom exam creation, strict isolation from non-members & other teachers, and full submission/grading flow', async () => {
    // Teacher 2 cannot create exam inside Teacher 1's classroom
    const crossExamCreate = await createExamHandler(
      makeJsonReq(
        'http://localhost/api/admin/exams',
        'POST',
        {
          title: 'Cross-Teacher Injection',
          durationMinutes: 10,
          classroomId: teacher1Class1.id,
          mcqQuestions: [{ questionNumber: 1, numOptions: 4, correctOption: 'A' }],
          cqQuestions: [],
        },
        teacher2Token
      )
    );
    expect(crossExamCreate.status).toBe(403);

    // Teacher 1 creates exam inside Class 1
    const exRes = await createExamHandler(
      makeJsonReq(
        'http://localhost/api/admin/exams',
        'POST',
        {
          title: 'HSC Math Vector Test',
          durationMinutes: 20,
          mcqMarks: 1,
          negativeMarks: 0.25,
          cqTotalMarks: 5,
          classroomId: teacher1Class1.id,
          status: 'PUBLISHED',
          optionsPerMcqGlobal: 4,
          mcqQuestions: [
            { questionNumber: 1, numOptions: 4, correctOption: 'B', explanation: 'Dot product' },
          ],
          cqQuestions: [{ questionNumber: 1, title: 'Prove vector identity', marks: 5 }],
        },
        teacher1Token
      )
    );
    expect(exRes.status).toBe(200);
    class1ExamId = (await exRes.json()).exam.id;
    createdExamIds.push(class1ExamId);

    // Teacher 2 cannot inspect or edit Teacher 1's exam
    const t2GetEx = await getExamHandler(
      makeJsonReq(`http://localhost/api/admin/exams/${class1ExamId}`, 'GET', undefined, teacher2Token),
      { params: Promise.resolve({ id: class1ExamId }) }
    );
    expect(t2GetEx.status).toBe(403);

    const t2PutEx = await updateExamHandler(
      makeJsonReq(
        `http://localhost/api/admin/exams/${class1ExamId}`,
        'PUT',
        {
          title: 'Hijacked',
          durationMinutes: 20,
          classroomId: teacher2Class.id,
          mcqQuestions: [],
          cqQuestions: [],
        },
        teacher2Token
      ),
      { params: Promise.resolve({ id: class1ExamId }) }
    );
    expect(t2PutEx.status).toBe(403);

    // Scenario 11: Student B (not in Class 1) cannot access Class 1 exam via direct URL/API
    const sBView = await getStudentExamHandler(
      makeJsonReq(
        `http://localhost/api/student/exams/${class1ExamId}`,
        'GET',
        undefined,
        studentBToken
      ),
      { params: Promise.resolve({ id: class1ExamId }) }
    );
    expect(sBView.status).toBe(403);

    const sBStart = await startExamHandler(
      makeJsonReq(
        `http://localhost/api/student/exams/${class1ExamId}/start`,
        'POST',
        {},
        studentBToken
      ),
      { params: Promise.resolve({ id: class1ExamId }) }
    );
    expect(sBStart.status).toBe(403);

    // Scenario 10 & 13: Enrolled Student A can view, start, submit, and receive Teacher 1's CQ grade
    const sAView = await getStudentExamHandler(
      makeJsonReq(
        `http://localhost/api/student/exams/${class1ExamId}`,
        'GET',
        undefined,
        studentAToken
      ),
      { params: Promise.resolve({ id: class1ExamId }) }
    );
    expect(sAView.status).toBe(200);

    const sAStart = await startExamHandler(
      makeJsonReq(
        `http://localhost/api/student/exams/${class1ExamId}/start`,
        'POST',
        {},
        studentAToken
      ),
      { params: Promise.resolve({ id: class1ExamId }) }
    );
    expect(sAStart.status).toBe(200);
    class1SubmissionId = (await sAStart.json()).submission.id;

    const sASubmit = await submitExamHandler(
      makeJsonReq(
        `http://localhost/api/student/exams/${class1ExamId}/submit`,
        'POST',
        { answers: { '1': 'B' } },
        studentAToken
      ),
      { params: Promise.resolve({ id: class1ExamId }) }
    );
    expect(sASubmit.status).toBe(200);
    expect((await sASubmit.json()).scoring.finalScore).toBe(1);

    // Teacher 1 grades CQ
    const gradeRes = await gradeCqHandler(
      makeJsonReq(
        `http://localhost/api/admin/submissions/${class1SubmissionId}/grade-cq`,
        'POST',
        { evaluations: [{ cqQuestionNumber: 1, marksAwarded: 4, feedback: 'Good proof' }] },
        teacher1Token
      ),
      { params: Promise.resolve({ id: class1SubmissionId }) }
    );
    expect(gradeRes.status).toBe(200);

    const resCheck = await getResultHandler(
      makeJsonReq(
        `http://localhost/api/student/exams/${class1ExamId}/result`,
        'GET',
        undefined,
        studentAToken
      ),
      { params: Promise.resolve({ id: class1ExamId }) }
    );
    expect(resCheck.status).toBe(200);
    expect((await resCheck.json()).totalScore).toBe(5);
  });

  it('Platform Admin can suspend and reactivate accounts immediately blocking access', async () => {
    const meResBefore = await meHandler(
      makeJsonReq('http://localhost/api/auth/me', 'GET', undefined, teacher2Token)
    );
    const t2Id = (await meResBefore.json()).user.id;

    // Suspend Teacher 2
    const suspRes = await adminUpdateUserPatch(
      makeJsonReq(
        `http://localhost/api/admin/users/${t2Id}`,
        'PATCH',
        { status: 'SUSPENDED' },
        adminToken
      ),
      { params: Promise.resolve({ id: t2Id }) }
    );
    expect(suspRes.status).toBe(200);

    // Suspended teacher token rejected immediately on protected endpoint & /api/auth/me
    const blockedReq = await teacherClassroomsGet(
      makeJsonReq('http://localhost/api/teacher/classrooms', 'GET', undefined, teacher2Token)
    );
    expect(blockedReq.status).toBe(403);

    const blockedMe = await meHandler(
      makeJsonReq('http://localhost/api/auth/me', 'GET', undefined, teacher2Token)
    );
    expect(blockedMe.status).toBe(200);
    expect((await blockedMe.json()).user).toBeNull();

    // Reactivate Teacher 2
    const actRes = await adminUpdateUserPatch(
      makeJsonReq(
        `http://localhost/api/admin/users/${t2Id}`,
        'PATCH',
        { status: 'ACTIVE' },
        adminToken
      ),
      { params: Promise.resolve({ id: t2Id }) }
    );
    expect(actRes.status).toBe(200);
  });
});
