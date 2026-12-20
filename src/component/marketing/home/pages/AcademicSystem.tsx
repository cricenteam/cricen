'use client';
import React from 'react';
import Link from 'next/link';
import useTranslation from 'next-translate/useTranslation';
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

const ACADEMIC_CARDS = [
  {
    icon: BiUserPlus,
    title: 'Smart Admission & Intake',
    desc: 'Paperless online applications, document verification, automated merit lists, and instant student ID generation.',
  },
  {
    icon: BiCalendar,
    title: 'Curriculum & Class Routines',
    desc: 'Build clash-free teacher schedules, manage room allocations, assign substitutes, and track syllabus progress daily.',
  },
  {
    icon: BiBookOpen,
    title: 'Course Content & Homework',
    desc: 'Share lecture notes, PDFs, video lessons, and assignments with deadline reminders and online submission tracking.',
  },
  {
    icon: BiAward,
    title: 'Examination & Result Engine',
    desc: 'Generate admit cards, seat plans, and multi-criteria mark sheets with instant GPA/CGPA tabulation and transcripts.',
  },
  {
    icon: BiClipboard,
    title: 'Co-Curricular & Events',
    desc: 'Organize academic calendars, sports days, club activities, and holiday schedules visible across all portals.',
  },
  {
    icon: BiCheckCircle,
    title: 'Attendance & Leave Logs',
    desc: 'Record daily period-wise student and faculty attendance with automated absence alerts for guardians.',
  },
  {
    icon: BiFile,
    title: 'Digital Certificates & TC',
    desc: 'Issue verifiable testimonials, transfer certificates, and academic transcripts with one click.',
  },
  {
    icon: BiRightArrowAlt,
    title: 'Batch Promotion & Archive',
    desc: 'Seamlessly promote eligible students to the next academic session while preserving historical records.',
  },
];

export default function AcademicSystem() {
  const { t } = useTranslation('common');
  return (
    <section className="w-full py-16 sm:py-24 px-4 sm:px-6 lg:px-8 bg-bg border-b border-border transition-colors">
      <div className="w-full max-w-7xl mx-auto space-y-12">
        <div className="text-center space-y-3 max-w-3xl mx-auto">
          <h2 className="text-2xl sm:text-4xl lg:text-5xl font-semibold text-fg tracking-tight leading-snug">
            {t('home.academicTitle')}
          </h2>

          <p className="text-sm sm:text-base text-fg-muted leading-relaxed font-normal">
            {t('home.academicSubtitle')}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {ACADEMIC_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.title} className="magic-card p-6 space-y-3">
                <div className="w-10 h-10 rounded-md border border-border bg-secondary-soft text-secondary flex items-center justify-center text-xl">
                  <Icon />
                </div>
                <h3 className="text-base font-semibold text-fg tracking-tight">
                  {t(card.title)}
                </h3>
                <p className="text-xs sm:text-sm text-fg-muted leading-relaxed">
                  {t(card.desc)}
                </p>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link href="/systems/academics" className="magic-btn-primary text-xs sm:text-sm">
            <span>{t("Explore Academic Architecture")}</span>
            <BiRightArrowAlt className="text-base" />
          </Link>
          <Link href="/systems" className="magic-btn-secondary text-xs sm:text-sm">
            <span>{t("Learn More")}</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
