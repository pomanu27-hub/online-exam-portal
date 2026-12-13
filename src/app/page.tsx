'use client';

import React from 'react';
import Link from 'next/link';
import { useAuth } from '@/components/AuthContext';
import UniversityBackdrop from '@/components/UniversityBackdrop';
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
      {/* Minimalist Academic Header */}
      <section className="bg-slate-950 text-white py-12 sm:py-16 border-b border-slate-800/80">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <p className="text-xs sm:text-sm font-semibold uppercase tracking-[0.2em] text-slate-300">
            ExamPortal &bull; Learn. Practice. Perform. Excel.
          </p>

          <h1 className="mt-3 text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-tight">
            Teacher-Led Classrooms &amp;{' '}
            <span className="text-slate-200">Split-Screen Online Exams</span>
          </h1>

          <p className="mt-4 text-sm sm:text-base text-slate-300 max-w-2xl mx-auto leading-relaxed">
            শিক্ষক-নিয়ন্ত্রিত ক্লাসরুম ও অনলাইন পরীক্ষা ব্যবস্থা — জয়েনিং কোড ও ইনভাইটেশন লিংকের মাধ্যমে ক্লাসরুমে যোগদান, প্রশ্নপত্র ও ওএমআর স্প্লিট-স্ক্রিন, তাৎক্ষণিক নেগেটিভ মার্কিং সহ MCQ রেজাল্ট এবং সৃজনশীল (CQ) মূল্যায়ন।
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
            {user ? (
              user.role === 'ADMIN' ? (
                <Link
                  href="/admin"
                  className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold shadow-sm flex items-center gap-2 transition-colors"
                >
                  Go to Platform Admin Console
                  <ArrowRight className="w-5 h-5" />
                </Link>
              ) : user.role === 'TEACHER' ? (
                <Link
                  href="/teacher/classrooms"
                  className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold shadow-sm flex items-center gap-2 transition-colors"
                >
                  Open Teacher Classrooms
                  <ArrowRight className="w-5 h-5" />
                </Link>
              ) : (
                <Link
                  href="/student/exams"
                  className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold shadow-sm flex items-center gap-2 transition-colors"
                >
                  My Classrooms &amp; Exams (আমার ক্লাসরুম)
                  <ArrowRight className="w-5 h-5" />
                </Link>
              )
            ) : (
              <>
                <Link
                  href="/login"
                  className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold shadow-sm flex items-center gap-2 transition-colors"
                >
                  Sign In / প্রবেশ করুন
                  <ArrowRight className="w-5 h-5" />
                </Link>
                <Link
                  href="/register"
                  className="px-6 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 font-semibold transition-colors"
                >
                  Student Registration
                </Link>
                <Link
                  href="/register/teacher"
                  className="px-6 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 font-semibold transition-colors"
                >
                  Register as Teacher
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Full-Width Continuous Left-to-Right Engineering University Slideshow */}
      <section aria-label="Global Engineering Campuses Showcase" className="w-full">
        <UniversityBackdrop />
      </section>

      {/* Feature Highlights Grid */}
      <section className="py-16 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              Classroom &amp; Exam Workflow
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
                Left panel renders PDF (via PDF.js) or Word (.docx) papers with zoom &amp; page navigation. Right panel provides an OMR bubble sheet &amp; autosave.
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
                Instant evaluation on submission with negative marking, skipped handling, and per-question solution explanations in English &amp; বাংলা.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60">
              <div className="w-12 h-12 rounded-xl bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-4">
                <Upload className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
                CQ Uploads &amp; Grading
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
