'use client';
import React from 'react';
import Link from 'next/link';
import {
  BiLayer,
  BiMessageSquareDetail,
  BiShieldQuarter,
  BiRightArrowAlt,
  BiCheckCircle,
} from 'react-icons/bi';
import { CgGlobe } from 'react-icons/cg';
import { FaDollarSign, FaChartLine } from 'react-icons/fa';
import { FiSettings } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';

const HowWorks: React.FC = () => {
  const { t } = useTranslation('common');
  return (
    <section className="w-full py-16 sm:py-24 px-4 sm:px-6 lg:px-8 bg-bg border-b border-border transition-colors">
      <div className="w-full max-w-7xl mx-auto space-y-12">
        <div className="text-center space-y-3 max-w-3xl mx-auto">
          <h2 className="text-2xl sm:text-4xl lg:text-5xl font-semibold text-fg tracking-tight leading-snug">
            <span className="text-primary">{t("We")}</span> {t("Manage Every Institutional Workflow")}
          </h2>

          <p className="text-sm sm:text-base text-fg-muted leading-relaxed font-normal">
            {t("An all-in-one institutional management ecosystem built to automate daily operations, connect every stakeholder, and scale effortlessly.")}
          </p>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="magic-card col-span-1 p-6 space-y-3">
              <div className="w-10 h-10 rounded-md border border-border bg-secondary-soft text-secondary flex items-center justify-center text-xl">
                <FiSettings />
              </div>
              <h3 className="text-base font-semibold text-fg tracking-tight">
                {t("Control Panel")}
              </h3>
              <p className="text-xs sm:text-sm text-fg-muted leading-relaxed">
                {t("Teacher, Student, Staff, and Officer panels engineered to handle daily institutional workloads without friction.")}
              </p>
              <ul className="pt-2 space-y-1.5 text-xs text-fg-muted">
                <li className="flex items-center gap-2">
                  <BiCheckCircle className="text-secondary shrink-0 text-sm" />
                  <span>{t("Granular role-based access & permissions")}</span>
                </li>
                <li className="flex items-center gap-2">
                  <BiCheckCircle className="text-secondary shrink-0 text-sm" />
                  <span>{t("Dedicated dashboards for every user role")}</span>
                </li>
              </ul>
            </div>

            <div className="magic-card col-span-1 lg:col-span-2 p-6 space-y-3">
              <div className="w-10 h-10 rounded-md border border-border bg-secondary-soft text-secondary flex items-center justify-center text-xl">
                <CgGlobe />
              </div>
              <h3 className="text-base font-semibold text-fg tracking-tight">
                {t("Academic System")}
              </h3>
              <p className="text-xs sm:text-sm text-fg-muted leading-relaxed">
                {t("Manage admissions, dynamic class routines, co-curricular schedules, course content delivery, and automated examination grading in one connected engine.")}
              </p>
              <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-fg-muted">
                <div className="flex items-center gap-2">
                  <BiCheckCircle className="text-secondary shrink-0 text-sm" />
                  <span>{t("Clash-free class routines & syllabus tracking")}</span>
                </div>
                <div className="flex items-center gap-2">
                  <BiCheckCircle className="text-secondary shrink-0 text-sm" />
                  <span>{t("Online admissions & automated GPA tabulation")}</span>
                </div>
                <div className="flex items-center gap-2">
                  <BiCheckCircle className="text-secondary shrink-0 text-sm" />
                  <span>{t("Digital lecture library & assignment uploads")}</span>
                </div>
                <div className="flex items-center gap-2">
                  <BiCheckCircle className="text-secondary shrink-0 text-sm" />
                  <span>{t("Admit cards, seat plans & digital transcripts")}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="magic-card col-span-1 lg:col-span-2 p-6 space-y-3">
              <div className="w-10 h-10 rounded-md border border-border bg-secondary-soft text-secondary flex items-center justify-center text-xl">
                <FaDollarSign />
              </div>
              <h3 className="text-base font-semibold text-fg tracking-tight">
                {t("Financial Process")}
              </h3>
              <p className="text-xs sm:text-sm text-fg-muted leading-relaxed">
                {t("Collect admission, tuition, examination, residential, and course fees directly into one or multiple institutional merchant accounts with automated verification.")}
              </p>
              <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-fg-muted">
                <div className="flex items-center gap-2">
                  <BiCheckCircle className="text-secondary shrink-0 text-sm" />
                  <span>{t("Instant digital receipts & invoice generation")}</span>
                </div>
                <div className="flex items-center gap-2">
                  <BiCheckCircle className="text-secondary shrink-0 text-sm" />
                  <span>{t("Purpose-based gateway routing & failover")}</span>
                </div>
                <div className="flex items-center gap-2">
                  <BiCheckCircle className="text-secondary shrink-0 text-sm" />
                  <span>{t("Direct counter collection & due reminders")}</span>
                </div>
                <div className="flex items-center gap-2">
                  <BiCheckCircle className="text-secondary shrink-0 text-sm" />
                  <span>{t("Real-time balances & withdrawal audit logs")}</span>
                </div>
              </div>
            </div>

            <div className="magic-card col-span-1 p-6 space-y-3">
              <div className="w-10 h-10 rounded-md border border-border bg-secondary-soft text-secondary flex items-center justify-center text-xl">
                <BiLayer />
              </div>
              <h3 className="text-base font-semibold text-fg tracking-tight">
                {t("Worksheet")}
              </h3>
              <p className="text-xs sm:text-sm text-fg-muted leading-relaxed">
                {t("Handle attendance, applications, contacts, results, and performance sheets in a single structured workspace.")}
              </p>
              <ul className="pt-2 space-y-1.5 text-xs text-fg-muted">
                <li className="flex items-center gap-2">
                  <BiCheckCircle className="text-secondary shrink-0 text-sm" />
                  <span>{t("One-click CSV & PDF report exports")}</span>
                </li>
                <li className="flex items-center gap-2">
                  <BiCheckCircle className="text-secondary shrink-0 text-sm" />
                  <span>{t("Live attendance & leave tracking logs")}</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="magic-card p-6 space-y-3">
              <div className="w-10 h-10 rounded-md border border-border bg-secondary-soft text-secondary flex items-center justify-center text-xl">
                <BiMessageSquareDetail />
              </div>
              <h3 className="text-base font-semibold text-fg tracking-tight">
                {t("Smart Communication")}
              </h3>
              <p className="text-xs sm:text-sm text-fg-muted leading-relaxed">
                {t("Instant SMS, email, and in-app notice broadcasts to keep students, guardians, and faculty aligned in real time.")}
              </p>
            </div>

            <div className="magic-card p-6 space-y-3">
              <div className="w-10 h-10 rounded-md border border-border bg-secondary-soft text-secondary flex items-center justify-center text-xl">
                <FaChartLine />
              </div>
              <h3 className="text-base font-semibold text-fg tracking-tight">
                {t("Analytics & Insights")}
              </h3>
              <p className="text-xs sm:text-sm text-fg-muted leading-relaxed">
                {t("Visual progress reports, revenue summaries, and attendance trends that empower faster, data-backed decisions.")}
              </p>
            </div>

            <div className="magic-card p-6 space-y-3">
              <div className="w-10 h-10 rounded-md border border-border bg-secondary-soft text-secondary flex items-center justify-center text-xl">
                <BiShieldQuarter />
              </div>
              <h3 className="text-base font-semibold text-fg tracking-tight">
                {t("Cloud Security & Backup")}
              </h3>
              <p className="text-xs sm:text-sm text-fg-muted leading-relaxed">
                {t("Encrypted institutional records, tenant-isolated databases, and automated daily backups for continuous reliability.")}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link href="/systems" className="magic-btn-primary text-xs sm:text-sm">
            <span>{t("Read Full Details")}</span>
            <BiRightArrowAlt className="text-base" />
          </Link>
          <Link href="/packages" className="magic-btn-secondary text-xs sm:text-sm">
            <span>{t("Explore Packages")}</span>
          </Link>
        </div>
      </div>
    </section>
  );
};

export default HowWorks;
