import crypto from 'crypto';
import { prisma } from './prisma';

const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

/**
 * Generates a unique classroom join code like MAT-7K92 or PHY-8A31.
 */
export function generateJoinCode(subject?: string | null): string {
  const cleanPrefix =
    (subject || 'CLS')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 3) || 'CLS';

  const bytes = crypto.randomBytes(4);
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return `${cleanPrefix}-${suffix}`;
}

/**
 * Generates a secure random invitation link token.
 */
export function generateInvitationToken(): string {
  return crypto.randomBytes(12).toString('hex');
}

/**
 * Allocates a collision-free joinCode in DB.
 */
export async function allocateUniqueJoinCode(subject?: string | null): Promise<string> {
  for (let i = 0; i < 15; i++) {
    const code = generateJoinCode(subject);
    const exists = await prisma.classroom.findUnique({
      where: { joinCode: code },
      select: { id: true },
    });
    if (!exists) return code;
  }
  return generateJoinCode('CLS') + crypto.randomBytes(1).toString('hex').toUpperCase();
}

/**
 * Allocates a collision-free invitationToken in DB.
 */
export async function allocateUniqueInvitationToken(): Promise<string> {
  for (let i = 0; i < 10; i++) {
    const token = generateInvitationToken();
    const exists = await prisma.classroom.findUnique({
      where: { invitationToken: token },
      select: { id: true },
    });
    if (!exists) return token;
  }
  return crypto.randomBytes(16).toString('hex');
}

/**
 * Extracts raw joinCode or invitationToken whether the student typed a code
 * (e.g. "MAT-7K92") or pasted a full invitation URL ("https://.../join/MAT-7K92").
 */
export function extractJoinIdentifier(rawInput: string): string {
  const trimmed = rawInput.trim();
  const joinMatch = trimmed.match(/\/join\/([^/?#\s]+)/i);
  if (joinMatch && joinMatch[1]) {
    return decodeURIComponent(joinMatch[1]).trim();
  }
  return trimmed;
}

/**
 * Finds a classroom by either its joinCode (case-insensitive) or invitationToken.
 */
export async function findClassroomByCodeOrToken(codeOrToken: string) {
  const identifier = extractJoinIdentifier(codeOrToken);
  if (!identifier) return null;

  const upper = identifier.toUpperCase();
  const lower = identifier.toLowerCase();

  return prisma.classroom.findFirst({
    where: {
      OR: [{ joinCode: upper }, { invitationToken: lower }, { invitationToken: identifier }],
    },
    include: {
      teacher: {
        select: { id: true, name: true, institution: true },
      },
      _count: {
        select: {
          members: { where: { status: 'APPROVED' } },
          exams: { where: { status: 'PUBLISHED' } },
        },
      },
    },
  });
}

/**
 * Enforces server-side classroom membership and exam availability for a student.
 */
export async function authorizeStudentForClassroomExam(
  studentId: string,
  examId: string,
  options: { allowCompletedForResult?: boolean } = {}
) {
  const exam = await prisma.exam.findUnique({
    where: { id: examId },
    include: {
      classroom: {
        include: {
          teacher: { select: { id: true, name: true } },
        },
      },
    },
  });

  if (!exam || exam.status !== 'PUBLISHED') {
    return {
      ok: false as const,
      status: 404,
      error: 'Exam not found or not published',
    };
  }

  if (!exam.classroomId || !exam.classroom) {
    return {
      ok: false as const,
      status: 403,
      error: 'This examination is not assigned to a classroom.',
    };
  }

  const membership = await prisma.classroomMember.findUnique({
    where: {
      classroomId_studentId: {
        classroomId: exam.classroomId,
        studentId,
      },
    },
  });

  if (!membership || membership.status !== 'APPROVED') {
    return {
      ok: false as const,
      status: 403,
      error: 'You are not enrolled in this classroom. Join the classroom first to access this examination.',
    };
  }

  // Check if student already has a submission
  const submission = await prisma.submission.findUnique({
    where: {
      examId_studentId: {
        examId,
        studentId,
      },
    },
  });

  if (options.allowCompletedForResult && submission && submission.status !== 'IN_PROGRESS') {
    return {
      ok: true as const,
      exam,
      classroom: exam.classroom,
      submission,
    };
  }

  // If archived classroom and no submission in progress
  if (exam.classroom.status !== 'ACTIVE' && (!submission || submission.status !== 'IN_PROGRESS')) {
    return {
      ok: false as const,
      status: 403,
      error: 'This classroom has been archived by the teacher.',
    };
  }

  // Check exam availability dates if not already IN_PROGRESS or completed
  if (!submission) {
    const now = Date.now();
    if (exam.startTime && now < new Date(exam.startTime).getTime()) {
      return {
        ok: false as const,
        status: 403,
        error: 'This examination has not started yet.',
      };
    }
    if (exam.endTime && now > new Date(exam.endTime).getTime()) {
      return {
        ok: false as const,
        status: 403,
        error: 'This examination availability window has expired.',
      };
    }
  }

  return {
    ok: true as const,
    exam,
    classroom: exam.classroom,
    submission,
  };
}
