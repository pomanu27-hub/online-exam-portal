import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { generateInvitationToken } from '../src/lib/classroomCode';
import {
  PAPERS_BUCKET,
  isSupabaseStorageConfigured,
  makeStorageRef,
  uploadBufferToPrivateStorage,
} from '../src/lib/storage';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding PostgreSQL database...');

  const minimalPdf = `%PDF-1.4
1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj
2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj
3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj
4 0 obj << /Length 380 >> stream
BT
/F1 18 Tf
50 720 Td
(Online Exam System - Demo Question Paper) Tj
0 -30 Td
/F1 12 Tf
(Subject: Physics & ICT / Total Time: 20 Minutes) Tj
0 -30 Td
(PART A: Multiple Choice Questions (MCQ)) Tj
0 -20 Td
(Q1. Which unit is used to measure electric resistance?) Tj
0 -15 Td
(A) Volt   (B) Ohm   (C) Ampere   (D) Watt) Tj
0 -25 Td
(Q2. In a binary number system, what is 1 + 1 equal to?) Tj
0 -15 Td
(A) 2   (B) 10   (C) 11   (D) 0) Tj
0 -25 Td
(PART B: Creative Questions (CQ)) Tj
0 -20 Td
(CQ1. Explain Newton's third law with real world examples. [10 Marks]) Tj
0 -20 Td
(CQ2. Describe the OSI 7-layer reference model in computer networking. [10 Marks]) Tj
ET
endstream
endobj
5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj
xref
0 6
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000244 00000 n 
0000000676 00000 n 
trailer << /Size 6 /Root 1 0 R >>
startxref
751
%%EOF`;

  let demoPaperRef = makeStorageRef(PAPERS_BUCKET, 'papers/demo-exam-paper.pdf');
  if (isSupabaseStorageConfigured()) {
    demoPaperRef = await uploadBufferToPrivateStorage({
      bucket: PAPERS_BUCKET,
      objectKey: 'papers/demo-exam-paper.pdf',
      buffer: Buffer.from(minimalPdf, 'utf-8'),
      contentType: 'application/pdf',
    });
    console.log('Uploaded demo question paper to private Supabase bucket:', demoPaperRef);
  } else {
    console.warn('Supabase credentials not detected during seed; stored canonical ref:', demoPaperRef);
  }

  // 1. Seed Platform Admin
  const adminPasswordHash = await bcrypt.hash('admin123', 10);
  const admin = await prisma.user.upsert({
    where: { username: 'admin' },
    update: { email: 'admin@examportal.local', role: 'ADMIN', status: 'ACTIVE' },
    create: {
      username: 'admin',
      email: 'admin@examportal.local',
      name: 'Platform Admin',
      password: adminPasswordHash,
      role: 'ADMIN',
      status: 'ACTIVE',
    },
  });
  console.log('Seeded Admin:', admin.username);

  // 2. Seed Demo Teacher
  const teacherPasswordHash = await bcrypt.hash('teacher123', 10);
  const teacher = await prisma.user.upsert({
    where: { username: 'teacher' },
    update: { email: 'teacher@examportal.local', role: 'TEACHER', status: 'ACTIVE' },
    create: {
      username: 'teacher',
      email: 'teacher@examportal.local',
      name: 'Prof. Kamal Uddin (অধ্যাপক কামাল উদ্দিন)',
      password: teacherPasswordHash,
      role: 'TEACHER',
      status: 'ACTIVE',
      institution: 'Dhaka Model College',
      phone: '+8801700000001',
    },
  });
  console.log('Seeded Teacher:', teacher.email);

  // 3. Seed Demo Student
  const studentPasswordHash = await bcrypt.hash('student123', 10);
  const student = await prisma.user.upsert({
    where: { username: 'student' },
    update: { email: 'student@examportal.local', role: 'STUDENT', status: 'ACTIVE' },
    create: {
      username: 'student',
      email: 'student@examportal.local',
      name: 'Rahim Ahmed (রাহিম আহমেদ)',
      password: studentPasswordHash,
      role: 'STUDENT',
      status: 'ACTIVE',
    },
  });
  console.log('Seeded Student:', student.username);

  // 4. Seed Demo Classrooms owned by Demo Teacher
  let physicsClassroom = await prisma.classroom.findUnique({
    where: { joinCode: 'PHY-2027' },
  });

  if (!physicsClassroom) {
    physicsClassroom = await prisma.classroom.create({
      data: {
        name: 'HSC Physics 2027',
        subject: 'Physics & ICT',
        description:
          'Interactive Physics & ICT classroom covering mechanics, electricity, binary logic, and computer networking.',
        grade: 'HSC (Class 11-12)',
        institution: 'Dhaka Model College',
        teacherId: teacher.id,
        joinCode: 'PHY-2027',
        invitationToken: generateInvitationToken(),
        approvalRequired: false,
        joiningEnabled: true,
        status: 'ACTIVE',
      },
    });
  }

  let mathClassroom = await prisma.classroom.findUnique({
    where: { joinCode: 'MAT-2027' },
  });

  if (!mathClassroom) {
    mathClassroom = await prisma.classroom.create({
      data: {
        name: 'HSC Mathematics 2027',
        subject: 'Mathematics',
        description: 'Higher Mathematics calculus, matrices, and trigonometry classroom.',
        grade: 'HSC (Class 11-12)',
        institution: 'Dhaka Model College',
        teacherId: teacher.id,
        joinCode: 'MAT-2027',
        invitationToken: generateInvitationToken(),
        approvalRequired: false,
        joiningEnabled: true,
        status: 'ACTIVE',
      },
    });
  }

  // Enroll demo student in HSC Physics 2027
  await prisma.classroomMember.upsert({
    where: {
      classroomId_studentId: {
        classroomId: physicsClassroom.id,
        studentId: student.id,
      },
    },
    update: { status: 'APPROVED' },
    create: {
      classroomId: physicsClassroom.id,
      studentId: student.id,
      status: 'APPROVED',
    },
  });

  // Seed welcome announcement if none exists
  const existingAnnouncements = await prisma.classroomAnnouncement.count({
    where: { classroomId: physicsClassroom.id },
  });
  if (existingAnnouncements === 0) {
    await prisma.classroomAnnouncement.create({
      data: {
        classroomId: physicsClassroom.id,
        teacherId: teacher.id,
        title: 'Welcome to HSC Physics 2027! (স্বাগতম)',
        content:
          'Welcome students! Please review the model test question paper and complete both MCQ and CQ sections before the deadline.',
      },
    });
  }

  // 5. Link or create Demo Exam inside HSC Physics 2027 Classroom
  const existingExam = await prisma.exam.findFirst({
    where: { title: 'Physics & ICT Model Test (পদার্থবিজ্ঞান ও তথ্যপ্রযুক্তি)' },
  });

  if (!existingExam) {
    await prisma.exam.create({
      data: {
        title: 'Physics & ICT Model Test (পদার্থবিজ্ঞান ও তথ্যপ্রযুক্তি)',
        description:
          'Comprehensive exam covering mechanics, electricity, binary logic, and networking.',
        classroomId: physicsClassroom.id,
        teacherId: teacher.id,
        durationMinutes: 20,
        mcqMarks: 1.0,
        negativeMarks: 0.25,
        cqTotalMarks: 20.0,
        questionPaperUrl: demoPaperRef,
        questionPaperType: 'pdf',
        questionPaperName: 'demo-exam-paper.pdf',
        status: 'PUBLISHED',
        optionsPerMcqGlobal: 4,
        mcqQuestions: {
          create: [
            {
              questionNumber: 1,
              numOptions: 4,
              correctOption: 'B',
              explanation:
                'The SI unit of electrical resistance is the Ohm (Ω), named after Georg Simon Ohm. / বৈদ্যুতিক রোধের এসআই একক হল ওহম (Ω)।',
            },
            {
              questionNumber: 2,
              numOptions: 4,
              correctOption: 'B',
              explanation:
                'In binary arithmetic, 1 + 1 = 10 (decimal 2 with carry 1). / বাইনারি যোগে 1 + 1 = 10 হয়।',
            },
            {
              questionNumber: 3,
              numOptions: 4,
              correctOption: 'C',
              explanation:
                'Newton’s second law states F = ma (Force = mass × acceleration). / নিউটনের দ্বিতীয় সূত্র: বল = ভর × ত্বরণ।',
            },
            {
              questionNumber: 4,
              numOptions: 4,
              correctOption: 'A',
              explanation: 'HTTP runs by default over TCP port 80; HTTPS runs over port 443.',
            },
            {
              questionNumber: 5,
              numOptions: 4,
              correctOption: 'D',
              explanation:
                'Work done is defined as Force multiplied by displacement in the direction of force (W = F·s·cosθ). Joule is the SI unit.',
            },
          ],
        },
        cqQuestions: {
          create: [
            {
              questionNumber: 1,
              title: "CQ 1: Mechanics & Newton's Laws (বলবিদ্যা ও গতিসূত্র)",
              marks: 10.0,
            },
            {
              questionNumber: 2,
              title: 'CQ 2: Computer Networking & OSI Model (নেটওয়ার্কিং ও ওএসআই মডেল)',
              marks: 10.0,
            },
          ],
        },
      },
    });
    console.log('Seeded Demo Exam inside HSC Physics 2027');
  } else if (!existingExam.classroomId) {
    await prisma.exam.update({
      where: { id: existingExam.id },
      data: {
        classroomId: physicsClassroom.id,
        teacherId: teacher.id,
      },
    });
    console.log('Linked existing Demo Exam to HSC Physics 2027');
  }

  console.log('Seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
