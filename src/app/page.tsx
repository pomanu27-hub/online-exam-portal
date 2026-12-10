'use client';

import React from 'react';
import Link from 'next/link';
import { useAuth } from '@/components/AuthContext';
import {
  CheckCircle2,
  Upload,
  Layers,
  ArrowRight,
  GraduationCap,
} from 'lucide-react';

export default function HomePage() {
  const { user } = useAuth();

  return (
    <div className="flex-1 flex flex-col">
      {/* Hero Section */}
      <section className="relative overflow-hidden pt-12 pb-20 md:pt-20 md:pb-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-900 text-blue-700 dark:text-blue-300 text-xs font-semibold uppercase tracking-wider mb-6">
              <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
              Classroom & Online Exam Platform
            </div>

            <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold text-slate-900 dark:text-white tracking-tight leading-tight">
              Teacher-Led Classrooms &{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-indigo-600 dark:from-blue-400 dark:to-indigo-400">
                Split-Screen Online Exams
              </span>
            </h1>

            <p className="mt-6 text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
              শিক্ষক-নিয়ন্ত্রিত ক্লাসরুম ও অনলাইন পরীক্ষা ব্যবস্থা — জয়েনিং কোড ও ইনভাইটেশন লিংকের মাধ্যমে ক্লাসরুমে যোগদান, প্রশ্নপত্র ও ওএমআর স্প্লিট-স্ক্রিন, তাৎক্ষণিক নেগেটিভ মার্কিং সহ MCQ রেজাল্ট এবং সৃজনশীল (CQ) মূল্যায়ন।
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              {user ? (
                user.role === 'ADMIN' ? (
                  <Link
                    href="/admin"
                    className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-lg shadow-blue-500/25 flex items-center gap-2 transition-all"
                  >
                    Go to Platform Admin Console
                    <ArrowRight className="w-5 h-5" />
                  </Link>
                ) : user.role === 'TEACHER' ? (
                  <Link
                    href="/teacher/classrooms"
                    className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-lg shadow-indigo-500/25 flex items-center gap-2 transition-all"
                  >
                    Open Teacher Classrooms
                    <ArrowRight className="w-5 h-5" />
                  </Link>
                ) : (
                  <Link
                    href="/student/exams"
                    className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-lg shadow-blue-500/25 flex items-center gap-2 transition-all"
                  >
                    My Classrooms & Exams (আমার ক্লাসরুম)
                    <ArrowRight className="w-5 h-5" />
                  </Link>
                )
              ) : (
                <>
                  <Link
                    href="/login"
                    className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-lg shadow-blue-500/25 flex items-center gap-2 transition-all"
                  >
                    Sign In / প্রবেশ করুন
                    <ArrowRight className="w-5 h-5" />
                  </Link>
                  <Link
                    href="/register"
                    className="px-6 py-3 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 font-semibold transition-all"
                  >
                    Student Registration
                  </Link>
                  <Link
                    href="/register/teacher"
                    className="px-6 py-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 font-semibold transition-all"
                  >
                    Register as Teacher
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Feature Highlights Grid */}
      <section className="py-16 bg-white dark:bg-slate-900 border-y border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              Classroom & Exam Workflow
            </h2>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              Google Classroom-inspired teacher classrooms integrated with an authentic online exam hall
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60">
              <div className="w-12 h-12 rounded-xl bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-4">
                <GraduationCap className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
                Teacher Classrooms
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Teachers register independently, create unlimited classrooms, share joining codes or invite links, post announcements, and approve students.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60">
              <div className="w-12 h-12 rounded-xl bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-4">
                <Layers className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
                Split-Screen Exams
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Left panel renders PDF (via PDF.js) or Word (.docx) papers with zoom & page navigation. Right panel provides an OMR bubble sheet & autosave.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60">
              <div className="w-12 h-12 rounded-xl bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-4">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
                Instant MCQ Scoring
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Instant evaluation on submission with negative marking, skipped handling, and per-question solution explanations in English & বাংলা.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60">
              <div className="w-12 h-12 rounded-xl bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-4">
                <Upload className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
                CQ Uploads & Grading
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Students upload multiple PDF, image, or Word files per Creative Question; teachers preview files, enter marks, and leave feedback.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
