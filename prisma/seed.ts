import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import fs from 'fs';
import path from 'path';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // Ensure uploads directories exist
  const uploadsDir = path.join(process.cwd(), 'public', 'uploads', 'papers');
  const cqUploadsDir = path.join(process.cwd(), 'public', 'uploads', 'cq');
  fs.mkdirSync(uploadsDir, { recursive: true });
  fs.mkdirSync(cqUploadsDir, { recursive: true });

  // Create demo question paper file (HTML & PDF placeholder if needed)
  const demoPaperPath = path.join(uploadsDir, 'demo-exam-paper.pdf');
  if (!fs.existsSync(demoPaperPath)) {
    // Write a clean minimal PDF file with standard PDF headers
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
    fs.writeFileSync(demoPaperPath, minimalPdf);
  }

  // 1. Create Admin user
  const adminPasswordHash = await bcrypt.hash('admin123', 10);
  const admin = await prisma.user.upsert({
    where: { username: 'admin' },
    update: {},
    create: {
      username: 'admin',
      name: 'System Admin',
      password: adminPasswordHash,
      role: 'ADMIN',
    },
  });
  console.log('Seeded Admin:', admin.username);

  // 2. Create Demo Student user
  const studentPasswordHash = await bcrypt.hash('student123', 10);
  const student = await prisma.user.upsert({
    where: { username: 'student' },
    update: {},
    create: {
      username: 'student',
      name: 'Rahim Ahmed (রাহিম আহমেদ)',
      password: studentPasswordHash,
      role: 'STUDENT',
    },
  });
  console.log('Seeded Student:', student.username);

  // 3. Create Demo Exam
  // Check if exam already exists
  const existingExam = await prisma.exam.findFirst({
    where: { title: 'Physics & ICT Model Test (পদার্থবিজ্ঞান ও তথ্যপ্রযুক্তি)' },
  });

  if (!existingExam) {
    const exam = await prisma.exam.create({
      data: {
        title: 'Physics & ICT Model Test (পদার্থবিজ্ঞান ও তথ্যপ্রযুক্তি)',
        description: 'Comprehensive exam covering mechanics, electricity, binary logic, and networking.',
        durationMinutes: 20,
        mcqMarks: 1.0,
        negativeMarks: 0.25,
        cqTotalMarks: 20.0,
        questionPaperUrl: '/uploads/papers/demo-exam-paper.pdf',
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
              explanation: 'The SI unit of electrical resistance is the Ohm (Ω), named after Georg Simon Ohm. / বৈদ্যুতিক রোধের এসআই একক হল ওহম (Ω)।',
            },
            {
              questionNumber: 2,
              numOptions: 4,
              correctOption: 'B',
              explanation: 'In binary arithmetic, 1 + 1 = 10 (decimal 2 with carry 1). / বাইনারি যোগে 1 + 1 = 10 হয়।',
            },
            {
              questionNumber: 3,
              numOptions: 4,
              correctOption: 'C',
              explanation: 'Newton’s second law states F = ma (Force = mass × acceleration). / নিউটনের দ্বিতীয় সূত্র: বল = ভর × ত্বরণ।',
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
              explanation: 'Work done is defined as Force multiplied by displacement in the direction of force (W = F·s·cosθ). Joule is the SI unit.',
            },
          ],
        },
        cqQuestions: {
          create: [
            {
              questionNumber: 1,
              title: 'CQ 1: Mechanics & Newton\'s Laws (বলবিদ্যা ও গতিসূত্র)',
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
    console.log('Seeded Exam:', exam.title);
  } else {
    console.log('Demo exam already exists.');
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
