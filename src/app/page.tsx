'use client';

import React from 'react';
import Link from 'next/link';
import { useAuth } from '@/components/AuthContext';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  FileText,
  Upload,
  BarChart3,
  Shield,
  Layers,
  ArrowRight,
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
              Online Exam Portal & Evaluation System
            </div>

            <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold text-slate-900 dark:text-white tracking-tight leading-tight">
              Modern Online Exams with{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-indigo-600 dark:from-blue-400 dark:to-indigo-400">
                Split-Screen & Instant Grading
              </span>
            </h1>

            <p className="mt-6 text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
              অনলাইন পরীক্ষা ব্যবস্থা — প্রশ্নপত্র দেখা ও ওএমআর শিট পূরণের জন্য আধুনিক স্প্লিট-স্ক্রিন, তাৎক্ষণিক নেগেটিভ মার্কিং সহ MCQ রেজাল্ট এবং সৃজনশীল প্রশ্নের (CQ) ফাইল জমা ও মূল্যায়ন।
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              {user ? (
                user.role === 'ADMIN' ? (
                  <Link
                    href="/admin/exams"
                    className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-lg shadow-blue-500/25 flex items-center gap-2 transition-all"
                  >
                    Go to Admin Dashboard
                    <ArrowRight className="w-5 h-5" />
                  </Link>
                ) : (
                  <Link
                    href="/student/exams"
                    className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-lg shadow-blue-500/25 flex items-center gap-2 transition-all"
                  >
                    View Available Exams (পরীক্ষাসমূহ)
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
              Key Capabilities & Workflow
            </h2>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              Designed for authentic exam hall experience with modern web performance
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60">
              <div className="w-12 h-12 rounded-xl bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-4">
                <Layers className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
                Split-Screen Exam Taking
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Left panel renders uploaded PDF or Word (.docx) question paper with zoom & scroll. Right panel provides an OMR bubble sheet with mark-for-review and question palette.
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
                Instant evaluation on submission: correct, wrong, skipped, negative deductions (0.25 default), and per-question explanation review in English & Bengali.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60">
              <div className="w-12 h-12 rounded-xl bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-4">
                <Upload className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
                CQ Submissions & Grading
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Students can upload multiple files (PDF, images, Word, handwritten scans) per Creative Question. Teachers can view files, assign marks, and provide individual feedback.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
