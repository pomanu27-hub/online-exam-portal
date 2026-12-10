'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthContext';
import ExamEditor, { ExamFormData } from '@/components/ExamEditor';

export default function EditExamPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const params = useParams();
  const id = params?.id as string;

  const [examData, setExamData] = useState<ExamFormData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!authLoading) {
      if (!user || (user.role !== 'ADMIN' && user.role !== 'TEACHER')) {
        router.push('/login');
        return;
      }

      const fetchExam = async () => {
        try {
          const res = await fetch(`/api/admin/exams/${id}`);
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Failed to load exam');
          setExamData(data.exam);
        } catch (err: any) {
          setError(err.message || 'Error loading exam');
        } finally {
          setLoading(false);
        }
      };

      if (id) fetchExam();
    }
  }, [user, authLoading, id, router]);

  if (authLoading || loading || !user || (user.role !== 'ADMIN' && user.role !== 'TEACHER')) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  if (error || !examData) {
    return (
      <div className="max-w-xl mx-auto p-8 text-center">
        <p className="text-red-600 dark:text-red-400 font-medium">{error || 'Exam not found'}</p>
      </div>
    );
  }

  const redirectTo =
    user.role === 'TEACHER'
      ? examData.classroomId
        ? `/teacher/classrooms/${examData.classroomId}`
        : '/teacher/exams'
      : '/admin/exams';

  return <ExamEditor initialData={examData} mode="edit" redirectTo={redirectTo} />;
}
