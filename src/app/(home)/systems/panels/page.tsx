'use client';
import Link from 'next/link';
import { BiUserCheck, BiBookReader, BiBriefcase, BiUser, BiPlayCircle, BiBuildingHouse, BiRightArrowAlt } from 'react-icons/bi';
import { SITE_NAME } from 'src/lib/database/secret';
import useTranslation from 'next-translate/useTranslation';

const PANELS = [
  {
    icon: BiBuildingHouse,
    title: 'Creator Studio',
    audience: 'Institution Owners & IT Leads',
    points: [
      'Provision custom institutional subdomains and DNS records',
      'Customize themes, brand colors, and homepage layout modules',
      'Manage subscriptions, billing invoices, and staff access grants',
    ],
  },
  {
    icon: BiUserCheck,
    title: 'Staff Control Panel',
    audience: 'Registrars & Operations Teams',
    points: [
      'Configure academic years, departments, classes, sessions, and semesters',
      'Handle student admissions, document issuance, library, clubs, and fee rules',
      'Monitor counter collections, gateway routing, and withdrawals',
    ],
  },
  {
    icon: BiBookReader,
    title: 'Teacher Panel',
    audience: 'Faculty & Hall Provosts',
    points: [
      'Publish classroom topics, study links, and video playlists for assigned subjects',
      'Submit examination marks, track attendance, and review hall seat allocations',
      'Communicate inside course learner chats securely',
    ],
  },
  {
    icon: BiBriefcase,
    title: 'Officer Panel',
    audience: 'Finance & Accounts Officers',
    points: [
      'Collect verified manual counter fees with full audit trails',
      'Reconcile admission, exam, course, and monthly tuition ledgers',
      'Manage balance withdrawals and settlement records',
    ],
  },
  {
    icon: BiUser,
    title: 'Student Portal',
    audience: 'Enrolled Campus Students',
    points: [
      'Access classroom resources, exam routines, results, and admit cards',
      'Track pending tuition dues and pay via institutional gateways',
      'View library borrows, hall residence status, and campus notices',
    ],
  },
  {
    icon: BiPlayCircle,
    title: 'Learner Portal',
    audience: 'Online Course & Certification Enrollees',
    points: [
      'Watch protected course video playlists and study modules',
      'Participate in instructor-moderated course discussions',
      'Manage enrollments and downloadable payment receipts',
    ],
  },
];

export default function SystemsPanelsPage() {
  const { t } = useTranslation('common');
  return (
    <div className="w-full min-h-screen bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 py-16 sm:py-24 px-4 sm:px-6 lg:px-8 transition-colors">
      <div className="w-full space-y-12">
        <div className="max-w-3xl space-y-4">
          <span className="text-xs font-semibold uppercase tracking-widest text-primary">
            {t("Role-Scoped Portals")}{" •"}{' '}{SITE_NAME}
          </span>
          <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-slate-900 dark:text-white leading-tight">
            {t("Six purpose-built panels for every stakeholder")}</h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            {t("Every institutional tenant receives isolated authentication, Redis-cached permissions, and responsive interfaces tailored to each role's daily workflow.")}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {PANELS.map((panel) => {
            const Icon = panel.icon;
            return (
              <div
                key={panel.title}
                className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4 shadow-xs"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-secondary/10 text-secondary flex items-center justify-center text-xl shrink-0">
                    <Icon />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-slate-900 dark:text-white">{t(panel.title)}</h2>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{t(panel.audience)}</p>
                  </div>
                </div>

                <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                  {panel.points.map((point) => (
                    <li key={point} className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-primary mt-1.5 shrink-0" />
                      <span>{t(point)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Link
            href="/packages"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-primary text-white font-semibold text-xs hover:bg-primary/90 transition-colors"
          >
            <span>{t("Compare Plans")}</span>
            <BiRightArrowAlt className="text-base" />
          </Link>
          <Link
            href="/systems"
            className="px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors"
          >
            {t("Back to Systems Overview")}</Link>
        </div>
      </div>
    </div>
  );
}
