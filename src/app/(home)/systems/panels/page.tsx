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
    <div className="w-full min-h-screen bg-bg text-fg py-16 px-4 sm:px-6 lg:px-8 transition-colors">
      <div className="w-full max-w-7xl mx-auto space-y-12">
        <div className="max-w-3xl space-y-4">
          <span className="magic-pill magic-pill-primary uppercase tracking-wider">
            {t("Role-Scoped Portals")} • {SITE_NAME}
          </span>
          <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-fg leading-tight">
            {t("Six purpose-built panels for every stakeholder")}
          </h1>
          <p className="text-sm sm:text-base text-fg-muted leading-relaxed">
            {t("Every institutional tenant receives isolated authentication, Redis-cached permissions, and responsive interfaces tailored to each role's daily workflow.")}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {PANELS.map((panel) => {
            const Icon = panel.icon;
            return (
              <div key={panel.title} className="magic-card p-6 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-md bg-secondary-soft border border-secondary-border text-secondary flex items-center justify-center text-xl shrink-0">
                    <Icon />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-fg tracking-tight">{t(panel.title)}</h2>
                    <p className="text-[11px] text-fg-muted">{t(panel.audience)}</p>
                  </div>
                </div>

                <ul className="space-y-2 text-xs text-fg-muted">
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
          <Link href="/packages" className="magic-btn-primary text-xs">
            <span>{t("Compare Plans")}</span>
            <BiRightArrowAlt className="text-base" />
          </Link>
          <Link href="/systems" className="magic-btn-secondary text-xs">
            {t("Back to Systems Overview")}
          </Link>
        </div>
      </div>
    </div>
  );
}
