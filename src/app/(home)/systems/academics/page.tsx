'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  FiLayers,
  FiSliders,
  FiCpu,
  FiShield,
  FiUsers,
  FiCheckCircle,
  FiServer,
  FiCalendar,
  FiBookOpen,
  FiAward,
} from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';

const HIERARCHY_MODELS = [
  {
    title: 'Class & Section Model',
    audience: 'Primary Schools, High Schools & K-12',
    anchor: 'Class / Grade',
    flow: ['Academic Year', 'Class / Grade', 'Section (Optional)'],
    rules: 'Department hidden • Academic Year required • Class required • Section optional',
    desc: 'Designed for standard schools where students enroll directly into grade levels grouped by academic sessions and optional classroom sections.',
  },
  {
    title: 'Department, Class & Section Model',
    audience: 'Colleges, Morning/Day Shifts & Version Schools',
    anchor: 'Department',
    flow: ['Department (Stream / Shift)', 'Academic Year', 'Class', 'Section'],
    rules: 'Department required • Academic Year required • Class required • Section optional',
    desc: 'Organizes classes beneath overarching departments—such as Science, Commerce, Arts, Morning/Day shifts, or Bangla/English versions—with mandatory stream assignment.',
  },
  {
    title: 'Department & Cohort Model',
    audience: 'Universities, Institutes & Coaching Academies',
    anchor: 'Department',
    flow: ['Department / Faculty', 'Batch / Semester', 'Section / Cohort'],
    rules: 'Department required • Batch / Semester required • Class disabled • Section optional',
    desc: 'Removes rigid school-style grade levels completely so learners enroll directly into academic faculties and intake batches or semesters.',
  },
  {
    title: 'Custom Modular Toggle Mode',
    audience: 'Hybrid, Technical & Specialized Campuses',
    anchor: 'Administrator Selected Anchor',
    flow: ['Any combination of Department, Session, Class & Section + Custom Labels'],
    rules: 'Every dimension independently toggled • Custom required rules • Custom UI terminology',
    desc: 'Allows administrators to toggle any academic layer on or off, define mandatory enrollment rules, and rename institutional terms like changing Class to Semester or Cohort.',
  },
];

const CORE_PILLARS = [
  {
    icon: <FiSliders className="w-6 h-6 text-primary" />,
    title: 'Dynamic Hierarchy Engine',
    desc: 'Adaptable rules govern which academic dimensions appear across admissions, student registration, routines, and exams with zero code changes.',
  },
  {
    icon: <FiCpu className="w-6 h-6 text-secondary" />,
    title: 'Multi-Layer Context Caching',
    desc: 'Institutional academic rules stay warm in memory and distributed Redis layers so public pages, portals, and forms load instantaneously.',
  },
  {
    icon: <FiShield className="w-6 h-6 text-primary" />,
    title: 'Strict Role & Tenant Isolation',
    desc: 'Every request verifies campus ownership, package module entitlements, and fine-grained admin, faculty, student, and guardian permissions.',
  },
];

const ACADEMIC_DOMAINS = [
  {
    title: 'Hierarchy Rules & Vocabulary Personalization',
    badge: 'Configuration Layer',
    desc: 'Stores each campus’s selected hierarchy mode, mandatory field toggles, primary organizational anchor, and custom terminology labels across every interface.',
  },
  {
    title: 'Departments, Streams & Academic Leadership',
    badge: 'Division Layer',
    desc: 'Manages faculties, academic streams, shifts, or study versions alongside overview showcases, department fees, and assigned department heads.',
  },
  {
    title: 'Academic Years, Classes & Classroom Sections',
    badge: 'Structure Layer',
    desc: 'Tracks active academic sessions, grade catalogs, classroom room capacities, and homeroom class-teacher assignments cleanly scoped per campus.',
  },
  {
    title: 'Subject Catalog & Term Curriculum Offerings',
    badge: 'Curriculum Layer',
    desc: 'Separates reusable subject templates from active term offerings mapped precisely to active departments, sessions, classes, and sections.',
  },
  {
    title: 'Weekly Timetables & Teacher Resolution',
    badge: 'Scheduling Engine',
    desc: 'Combines configurable teaching days and bell periods with offered subjects and rooms—automatically resolving assigned subject teachers when needed.',
  },
  {
    title: 'Promotions, Merit Migration & Alumni Records',
    badge: 'Progression Layer',
    desc: 'Automates year-end promotions, roll-number transitions, historical enrollment audits, and graduation archiving into searchable alumni registries.',
  },
];

const PORTAL_EXPERIENCES = [
  {
    role: 'Admin Administration Studio',
    sub: 'Principals, Registrars & Coordinators',
    points: [
      'System & Architecture Studio to select hierarchy modes, toggle structural layers, and customize institutional vocabulary',
      'Department, academic year, class, section, classroom, and faculty leadership management',
      'Master subject creation, curriculum mapping, teaching days, periods, and weekly class routines',
      'Admission circular processing, bulk student onboarding, merit promotion, and alumni tracking',
      'Offline exams, timed online assessments, admit cards, transfer certificates, ID cards, and testimonials',
    ],
  },
  {
    role: 'Faculty & Teacher Workspace',
    sub: 'Instructors & Class Advisors',
    points: [
      'Assigned teaching load automatically scoped to active subject, class, department, and section bindings',
      'Daily classroom attendance recording and roll-call review tools',
      'Examination schedules, evaluation mark submission, and supervised assessment tools',
    ],
  },
  {
    role: 'Student & Learner Portal',
    sub: 'Enrolled Students & Families',
    points: [
      'Personalized curriculum subjects and live weekly timetable synchronized to current enrollment',
      'Transparent daily, monthly, and yearly attendance statistics',
      'Self-service admit cards, published report cards, exam schedules, and online assessments',
    ],
  },
  {
    role: 'Public Campus Website',
    sub: 'Prospective Applicants & Visitors',
    points: [
      'Adaptive admission application forms mirroring the campus’s active academic structure automatically',
      'Public department, class curriculum, and faculty showcase sections styled with campus branding',
      'Verifiable merit result notices and official academic credential lookups',
    ],
  },
];

const BACKEND_SERVICES = [
  {
    title: 'Configuration & Terminology Service',
    desc: 'Reads, validates, and updates tenant academic settings while guaranteeing at least one active dimension and refreshing distributed caches across all portals immediately.',
  },
  {
    title: 'Catalog & Timetable Scheduling Handlers',
    desc: 'Provides tenant-isolated creation, editing, filtering, and period-conflict checks across divisions, sessions, classes, sections, subjects, and weekly schedules.',
  },
  {
    title: 'Enrollment, Attendance & Merit Pipelines',
    desc: 'Translates approved admission candidates into active student records, validates bulk CSV imports, records daily/monthly attendance, and executes safe batch promotions.',
  },
  {
    title: 'Role-Scoped Portal Delivery Services',
    desc: 'Enforces admin module permissions alongside student and faculty session checks so every role receives accurate, privacy-isolated academic feeds.',
  },
];

export default function AcademicsPage() {
  const { t } = useTranslation('common');
  const fadeUp: any = {
    hidden: { opacity: 0, y: 30 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.7, ease: [0.16, 1, 0.3, 1] } },
  };
  const stagger: any = {
    hidden: {},
    visible: { transition: { staggerChildren: 0.12 } },
  };

  return (
    <div className="text-fg bg-bg w-full antialiased pt-6">
      <section className="w-full p-4 md:p-10 lg:p-20 bg-bg-subtle magic-grid-bg border-b border-border">
        <motion.div initial="hidden" animate="visible" variants={stagger} className="w-full max-w-6xl mx-auto">
          <motion.span variants={fadeUp} className="magic-pill uppercase tracking-[0.2em] text-xs font-semibold text-fg-muted mb-6">
            {t("Tenant Academic Architecture")}
          </motion.span>

          <motion.h1 variants={fadeUp} className="text-4xl sm:text-5xl lg:text-7xl font-semibold leading-[1.05] tracking-tight text-fg mb-8">
            <>
              {t("Modular Systems for")}<br />
              <span className="text-primary">{t("Academic Operations")}</span>
            </>
          </motion.h1>

          <motion.p variants={fadeUp} className="text-xl md:text-2xl font-medium leading-snug text-fg-muted mb-6 max-w-4xl">
            <>
              {t("One adaptable academic engine engineered to")}{' '}
              <span className="text-fg font-semibold">
                {t("mirror schools, colleges, coaching centers, and universities effortlessly.")}
              </span>
            </>
          </motion.p>

          <motion.p variants={fadeUp} className="text-base text-fg-muted leading-relaxed mb-10 max-w-4xl">
            {t('From admissions and hierarchy setup to curriculum mapping, weekly timetables, attendance tracking, examinations, promotions, and alumni archives—every institutional portal adapts dynamically with complete tenant isolation.')}
          </motion.p>

          <motion.div variants={fadeUp} className="flex flex-col sm:flex-row gap-3">
            <Link href="/systems/payment-handlers" className="magic-btn-primary px-6 py-3 text-sm">
              {t("Explore Payment Handlers")} →
            </Link>
            <Link href="/packages" className="magic-btn-secondary px-6 py-3 text-sm">
              {t("View Plans & Modules")}
            </Link>
          </motion.div>
        </motion.div>
      </section>

      <section className="w-full py-20 px-6 max-w-7xl mx-auto border-b border-border">
        <motion.div initial="hidden" whileInView="visible" viewport={{ once: false, margin: '-40px' }} variants={stagger} className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {CORE_PILLARS.map((value, i) => (
            <motion.div key={i} variants={fadeUp} className="magic-card p-6 flex flex-col gap-4">
              <div className="p-2.5 bg-surface-muted rounded-md w-fit border border-border">
                {value.icon}
              </div>
              <h2 className="text-lg font-semibold text-fg tracking-tight">{t(value.title)}</h2>
              <p className="text-sm text-fg-muted leading-relaxed">{t(value.desc)}</p>
            </motion.div>
          ))}
        </motion.div>
      </section>

      <section className="w-full py-20 px-6 bg-bg-subtle border-b border-border">
        <div className="max-w-6xl mx-auto grid md:grid-cols-[1fr_2fr] gap-16 items-start">
          <motion.div className="md:sticky md:top-24" initial="hidden" whileInView="visible" viewport={{ once: false }} variants={fadeUp}>
            <span className="magic-pill magic-pill-primary uppercase tracking-wider mb-3">{t("Hierarchy Engine")}</span>
            <h2 className="text-3xl md:text-4xl font-semibold text-fg leading-tight mb-4 tracking-tight">
              {t("Four Institutional")}<br />{t("Structure Models")}
            </h2>
            <p className="text-base text-fg-muted leading-relaxed">
              {t("Institutions select their structure inside the Admin System & Architecture Studio. Every registration form, class roster, timetable, and exam filters automatically to match the chosen model.")}
            </p>
          </motion.div>

          <motion.div className="flex flex-col gap-0" initial="hidden" whileInView="visible" viewport={{ once: false, margin: '-80px' }} variants={stagger}>
            {HIERARCHY_MODELS.map((model, idx) => (
              <motion.div key={model.title} variants={fadeUp} className="relative pl-8 pb-12 border-l border-border last:border-transparent group">
                <div className="absolute -left-2 top-1 w-3.5 h-3.5 rounded-full bg-surface border-2 border-border group-hover:border-primary group-hover:bg-primary-soft transition-all duration-200" />
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-primary tabular-nums">
                    0{idx + 1} • {t(model.audience)}
                  </span>
                  <span className="magic-pill text-[11px]">
                    {t("Primary Anchor")}: {t(model.anchor)}
                  </span>
                </div>
                <h3 className="text-xl font-semibold text-fg mb-2 tracking-tight">{t(model.title)}</h3>
                <p className="text-sm text-fg-muted leading-relaxed mb-4">{t(model.desc)}</p>
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  {model.flow.map((step, sIdx) => (
                    <React.Fragment key={sIdx}>
                      <span className="magic-pill text-xs font-medium text-fg">{t(step)}</span>
                      {sIdx < model.flow.length - 1 && (<span className="text-fg-subtle text-xs font-semibold">&rarr;</span>)}
                    </React.Fragment>
                  ))}
                </div>
                <p className="text-xs text-fg-subtle">{t(model.rules)}</p>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      <section className="w-full py-20 px-6 max-w-7xl mx-auto">
        <motion.div initial="hidden" whileInView="visible" viewport={{ once: false }} variants={stagger} className="text-center mb-12 max-w-3xl mx-auto">
          <motion.span variants={fadeUp} className="magic-pill magic-pill-primary uppercase tracking-wider mb-3">
            {t("Relational Architecture")}
          </motion.span>
          <motion.h2 variants={fadeUp} className="text-3xl sm:text-4xl font-semibold tracking-tight text-fg mb-3">
            {t("How Tenant Academic Records Connect")}
          </motion.h2>
          <motion.p variants={fadeUp} className="text-sm sm:text-base text-fg-muted">
            {t("Every institution runs inside strict multi-tenant relational boundaries connecting divisions, intake years, curriculum offerings, timetables, assessments, and alumni archives.")}
          </motion.p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {ACADEMIC_DOMAINS.map((domain) => (
            <div key={domain.title} className="magic-card p-6 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="magic-pill magic-pill-secondary text-[11px] uppercase tracking-wider">{t(domain.badge)}</span>
                <FiLayers className="text-fg-subtle" />
              </div>
              <h3 className="text-lg font-semibold text-fg tracking-tight">{t(domain.title)}</h3>
              <p className="text-xs sm:text-sm text-fg-muted leading-relaxed">{t(domain.desc)}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="w-full py-20 px-6 bg-bg-subtle border-y border-border magic-dot-bg">
        <motion.div className="mx-auto text-center flex flex-col items-center max-w-5xl" initial="hidden" whileInView="visible" viewport={{ once: false }} variants={fadeUp}>
          <span className="magic-pill magic-pill-primary uppercase tracking-wider mb-4">{t("End-to-End Student Lifecycle")}</span>
          <h2 className="text-3xl sm:text-5xl font-semibold tracking-tight leading-[1.08] text-fg mb-8">
            {t("Admission to Alumni.")}<br />{t("Unified in One Core.")}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 w-full text-left mt-2">
            <div className="magic-card p-6 space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-fg">
                <FiCalendar className="text-primary" /> {t("Admissions & Enrollment")}
              </div>
              <p className="text-xs text-fg-muted leading-relaxed">
                {t("Approved applicants convert seamlessly into active students preserving their department, class, session, and section assignments without duplicate data entry.")}
              </p>
            </div>
            <div className="magic-card p-6 space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-fg">
                <FiBookOpen className="text-secondary" /> {t("Teaching, Attendance & Exams")}
              </div>
              <p className="text-xs text-fg-muted leading-relaxed">
                {t("Curriculum offerings drive period timetables, daily attendance tracking, term marksheets, and timed online assessments from one coordinated record set.")}
              </p>
            </div>
            <div className="magic-card p-6 space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-fg">
                <FiAward className="text-primary" /> {t("Promotion & Credentials")}
              </div>
              <p className="text-xs text-fg-muted leading-relaxed">
                {t("Merit migration records full promotion histories while feeding customizable ID cards, admit cards, testimonials, and transfer certificate studios.")}
              </p>
            </div>
          </div>
        </motion.div>
      </section>

      <section className="w-full py-20 px-6 max-w-7xl mx-auto border-b border-border">
        <div className="text-center mb-12 max-w-3xl mx-auto">
          <span className="magic-pill magic-pill-primary uppercase tracking-wider mb-3">{t("Frontend Portals")}</span>
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-fg">
            {t("Tailored Interfaces for Every Campus Role")}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {PORTAL_EXPERIENCES.map((portal) => (
            <div key={portal.role} className="magic-card p-6 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-border">
                <div className="flex items-center gap-2.5">
                  <FiUsers className="text-primary" />
                  <h3 className="text-base font-semibold text-fg">{t(portal.role)}</h3>
                </div>
                <span className="text-xs text-fg-muted">{t(portal.sub)}</span>
              </div>
              <ul className="space-y-2.5">
                {portal.points.map((pt, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-xs sm:text-sm text-fg-muted">
                    <FiCheckCircle className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                    <span>{t(pt)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="w-full py-20 px-6 max-w-7xl mx-auto">
        <motion.div initial="hidden" whileInView="visible" viewport={{ once: false }} variants={stagger} className="text-center mb-12 max-w-3xl mx-auto">
          <motion.span variants={fadeUp} className="magic-pill magic-pill-primary uppercase tracking-wider mb-3">{t("Backend Service Layer")}</motion.span>
          <motion.h2 variants={fadeUp} className="text-3xl sm:text-4xl font-semibold tracking-tight text-fg">
            {t("How Academic Server Handlers Operate")}
          </motion.h2>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {BACKEND_SERVICES.map((svc) => (
            <div key={svc.title} className="magic-card p-6 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-fg text-base">
                <FiServer className="w-5 h-5 text-primary shrink-0" />
                <span>{t(svc.title)}</span>
              </div>
              <p className="text-fg-muted text-xs sm:text-sm leading-relaxed pl-7">{t(svc.desc)}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
