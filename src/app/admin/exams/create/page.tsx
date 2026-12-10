'use client';

import React, { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/components/AuthContext';
import ExamEditor from '@/components/ExamEditor';

function CreateExamContent() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const classroomId = searchParams.get('classroomId') || undefined;

  useEffect(() => {
    if (!loading && (!user || (user.role !== 'ADMIN' && user.role !== 'TEACHER'))) {
      router.push('/login');
    }
  }, [user, loading, router]);

  if (loading || !user || (user.role !== 'ADMIN' && user.role !== 'TEACHER')) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  const redirectTo =
    user.role === 'TEACHER'
      ? classroomId
        ? `/teacher/classrooms/${classroomId}`
        : '/teacher/exams'
      : '/admin/exams';

  return (
    <ExamEditor
      mode="create"
      defaultClassroomId={classroomId}
      redirectTo={redirectTo}
    />
  );
}

export default function CreateExamPage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex items-center justify-center p-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
        </div>
      }
    >
      <CreateExamContent />
    </Suspense>
  );
}
