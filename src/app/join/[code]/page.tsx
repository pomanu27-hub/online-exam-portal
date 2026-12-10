'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/components/AuthContext';
import {
  GraduationCap,
  Users,
  FileText,
  CheckCircle2,
  Clock,
  AlertCircle,
  ArrowRight,
  LogIn,
  UserPlus,
} from 'lucide-react';

export default function JoinClassroomPage() {
  const params = useParams();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const codeOrToken = decodeURIComponent((params?.code as string) || '');

  const [classroom, setClassroom] = useState<any>(null);
  const [membershipStatus, setMembershipStatus] = useState<
    'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED'
  >('NONE');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [joining, setJoining] = useState(false);
  const [joinMessage, setJoinMessage] = useState('');

  const loadInvite = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await fetch(`/api/join/${encodeURIComponent(codeOrToken)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Invalid classroom invitation link');
      setClassroom(data.classroom);
      setMembershipStatus(data.membershipStatus || 'NONE');
    } catch (err: any) {
      setError(err.message || 'Classroom not found');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading && codeOrToken) {
      loadInvite();
    }
  }, [authLoading, codeOrToken, user?.id]);

  const handleJoin = async () => {
    setJoining(true);
    setError('');
    try {
      const res = await fetch('/api/student/classrooms/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ codeOrToken }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not join classroom');

      setMembershipStatus(data.status);
      setJoinMessage(data.message);
      if (data.status === 'APPROVED') {
        setTimeout(() => {
          router.push(`/student/classrooms/${data.classroom.id}`);
        }, 800);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to join classroom');
    } finally {
      setJoining(false);
    }
  };

  if (loading || authLoading) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  if (error && !classroom) {
    return (
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center shadow-lg">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-3" />
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            Invitation Unavailable
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">{error}</p>
          <Link
            href="/"
            className="mt-6 inline-block px-5 py-2.5 bg-blue-600 text-white rounded-xl text-xs font-semibold"
          >
            Go Home
          </Link>
        </div>
      </div>
    );
  }

  const redirectPath = `/join/${encodeURIComponent(codeOrToken)}`;

  return (
    <div className="flex-1 flex items-center justify-center p-4">
      <div className="max-w-lg w-full bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xl">
        {/* Banner */}
        <div className="h-32 bg-gradient-to-r from-blue-600 to-indigo-600 relative p-6 flex flex-col justify-end text-white">
          {classroom.imageUrl && (
            <img
              src={classroom.imageUrl}
              alt={classroom.name}
              className="absolute inset-0 w-full h-full object-cover opacity-35"
            />
          )}
          <div className="relative z-10">
            <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-[11px] font-bold uppercase">
              {classroom.subject}
              {classroom.grade ? ` • ${classroom.grade}` : ''}
            </span>
            <h1 className="text-2xl font-extrabold mt-1 leading-tight">{classroom.name}</h1>
          </div>
        </div>

        <div className="p-6 sm:p-8">
          <div className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Teacher:{' '}
            <span className="font-bold text-slate-800 dark:text-slate-200">
              {classroom.teacher.name}
            </span>
            {classroom.institution && ` • ${classroom.institution}`}
          </div>

          {classroom.description && (
            <p className="text-sm text-slate-600 dark:text-slate-300 mb-5 leading-relaxed">
              {classroom.description}
            </p>
          )}

          <div className="grid grid-cols-2 gap-3 mb-6 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 text-xs">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-500" />
              <span>
                <strong className="text-slate-900 dark:text-white">{classroom.memberCount}</strong>{' '}
                Students
              </span>
            </div>
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-indigo-500" />
              <span>
                <strong className="text-slate-900 dark:text-white">{classroom.examCount}</strong>{' '}
                Published Exams
              </span>
            </div>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-600 dark:text-red-400">
              {error}
            </div>
          )}

          {joinMessage && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300">
              {joinMessage}
            </div>
          )}

          {!user ? (
            <div className="space-y-3">
              <p className="text-xs text-slate-500 dark:text-slate-400 text-center">
                Please sign in or register as a student to join this classroom.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Link
                  href={`/login?redirect=${encodeURIComponent(redirectPath)}`}
                  className="py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl text-xs flex items-center justify-center gap-1.5"
                >
                  <LogIn className="w-4 h-4" />
                  Sign In to Join
                </Link>
                <Link
                  href={`/register?redirect=${encodeURIComponent(redirectPath)}`}
                  className="py-2.5 px-4 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold rounded-xl text-xs flex items-center justify-center gap-1.5"
                >
                  <UserPlus className="w-4 h-4" />
                  Register as Student
                </Link>
              </div>
            </div>
          ) : user.role !== 'STUDENT' ? (
            <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-300 text-center">
              You are signed in as a <strong>{user.role}</strong>. Only student accounts can join classrooms.
            </div>
          ) : membershipStatus === 'APPROVED' ? (
            <Link
              href={`/student/classrooms/${classroom.id}`}
              className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl text-sm flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              Already Enrolled — Open Classroom
              <ArrowRight className="w-4 h-4" />
            </Link>
          ) : membershipStatus === 'PENDING' ? (
            <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-300 flex items-center justify-center gap-2">
              <Clock className="w-4 h-4" />
              Your join request is pending teacher approval.
            </div>
          ) : membershipStatus === 'REJECTED' ? (
            <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 text-center">
              Your request to join this classroom was declined by the teacher.
            </div>
          ) : classroom.status !== 'ACTIVE' || !classroom.joiningEnabled ? (
            <div className="p-4 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-600 dark:text-slate-400 text-center">
              {classroom.status !== 'ACTIVE'
                ? 'This classroom is archived.'
                : 'Joining is currently disabled by the teacher.'}
            </div>
          ) : (
            <button
              onClick={handleJoin}
              disabled={joining}
              className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl shadow-md shadow-blue-500/20 text-sm flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <GraduationCap className="w-5 h-5" />
              {joining
                ? 'Joining...'
                : classroom.approvalRequired
                ? 'Request to Join Classroom'
                : 'Join Classroom'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
