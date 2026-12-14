import React from 'react';
import Link from 'next/link';
import {
  BiUserPlus,
  BiCalendar,
  BiBookOpen,
  BiAward,
  BiRightArrowAlt,
  BiCheckCircle,
  BiFile,
  BiClipboard,
} from 'react-icons/bi';

export default function AcademicSystem() {
  return (
    <section className="w-full py-16 sm:py-24 px-4 sm:px-6 lg:px-8 bg-slate-50 dark:bg-slate-950 border-b border-slate-200/80 dark:border-slate-800 transition-colors">
      <div className="w-full space-y-12">
        {/* Centered Header */}
        <div className="text-center space-y-4 max-w-3xl mx-auto">
          <h2 className="text-2xl sm:text-4xl lg:text-5xl font-semibold text-slate-900 dark:text-white tracking-tight leading-snug">
            Complete academic system built for modern institutions
          </h2>

          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed font-normal">
            Manage admissions, dynamic class routines, digital course content, and automated examination results seamlessly from a single unified platform.
          </p>
        </div>

        {/* Row 1: Core 4 Academic Pillars */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs hover:shadow-md hover:border-secondary dark:hover:border-secondary-dark transition-all space-y-3">
            <div className="w-12 h-12 rounded-2xl text-secondary dark:text-secondary-dark flex items-center justify-center text-2xl">
              <BiUserPlus />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Smart Admission & Intake
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Paperless online applications, document verification, automated merit lists, and instant student ID generation.
            </p>
          </div>

          <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs hover:shadow-md hover:border-secondary dark:hover:border-secondary-dark transition-all space-y-3">
            <div className="w-12 h-12 rounded-2xl text-secondary dark:text-secondary-dark flex items-center justify-center text-2xl">
              <BiCalendar />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Curriculum & Class Routines
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Build clash-free teacher schedules, manage room allocations, assign substitutes, and track syllabus progress daily.
            </p>
          </div>

          <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs hover:shadow-md hover:border-secondary dark:hover:border-secondary-dark transition-all space-y-3">
            <div className="w-12 h-12 rounded-2xl text-secondary dark:text-secondary-dark flex items-center justify-center text-2xl">
              <BiBookOpen />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Course Content & Homework
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Share lecture notes, PDFs, video lessons, and assignments with deadline reminders and online submission tracking.
            </p>
          </div>

          <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs hover:shadow-md hover:border-secondary dark:hover:border-secondary-dark transition-all space-y-3">
            <div className="w-12 h-12 rounded-2xl text-secondary dark:text-secondary-dark flex items-center justify-center text-2xl">
              <BiAward />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Examination & Result Engine
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Generate admit cards, seat plans, and multi-criteria mark sheets with instant GPA/CGPA tabulation and transcripts.
            </p>
          </div>
        </div>

        {/* Row 2: Extended Academic Operations Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs hover:shadow-md hover:border-secondary dark:hover:border-secondary-dark transition-all space-y-3">
            <div className="w-12 h-12 rounded-2xl text-secondary dark:text-secondary-dark flex items-center justify-center text-2xl">
              <BiClipboard />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Co-Curricular & Events
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Organize academic calendars, sports days, club activities, and holiday schedules visible across all portals.
            </p>
          </div>

          <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs hover:shadow-md hover:border-secondary dark:hover:border-secondary-dark transition-all space-y-3">
            <div className="w-12 h-12 rounded-2xl text-secondary dark:text-secondary-dark flex items-center justify-center text-2xl">
              <BiCheckCircle />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Attendance & Leave Logs
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Record daily period-wise student and faculty attendance with automated absence alerts for guardians.
            </p>
          </div>

          <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs hover:shadow-md hover:border-secondary dark:hover:border-secondary-dark transition-all space-y-3">
            <div className="w-12 h-12 rounded-2xl text-secondary dark:text-secondary-dark flex items-center justify-center text-2xl">
              <BiFile />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Digital Certificates & TC
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Issue verifiable testimonials, transfer certificates, and academic transcripts with one click.
            </p>
          </div>

          <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs hover:shadow-md hover:border-secondary dark:hover:border-secondary-dark transition-all space-y-3">
            <div className="w-12 h-12 rounded-2xl text-secondary dark:text-secondary-dark flex items-center justify-center text-2xl">
              <BiRightArrowAlt className="text-3xl" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Batch Promotion & Archive
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Seamlessly promote eligible students to the next academic session while preserving historical records.
            </p>
          </div>
        </div>

        {/* Bottom Dual CTA Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-4 pt-4">
          <Link
            href="/systems/academics"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-primary hover:bg-primary-dark text-light font-bold text-xs shadow-md transition-all"
          >
            <span>Explore Academic Architecture</span>
            <BiRightArrowAlt className="text-base" />
          </Link>
          <Link
            href="/systems"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-secondary hover:bg-secondary-dark text-white font-bold text-xs shadow-md transition-all"
          >
            <span>Learn More</span>
          </Link>
        </div>
      </div>
    </section>
  );
}