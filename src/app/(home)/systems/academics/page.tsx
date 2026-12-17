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
    desc: 'Every request verifies campus ownership, package module entitlements, and fine-grained staff, faculty, student, and guardian permissions.',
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
    role: 'Staff Administration Studio',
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
    desc: 'Enforces staff module permissions alongside student and faculty session checks so every role receives accurate, privacy-isolated academic feeds.',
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
    <div className="text-slate-900 dark:text-slate-100 w-full antialiased pt-6">
      {/* Editorial Hero matching (home)/about */}
      <section className="w-full p-4 md:p-10 lg:p-20">
        <motion.div initial="hidden" animate="visible" variants={stagger} className="w-full">
          <motion.span
            variants={fadeUp}
            className="inline-block uppercase tracking-[0.25em] text-xs font-semibold text-slate-400 dark:text-slate-500 mb-8"
          >
            {t("Tenant Academic Architecture")}</motion.span>

          <motion.h1
            variants={fadeUp}
            className="text-4xl sm:text-5xl lg:text-8xl font-semibold leading-[1.05] tracking-tight text-slate-900 dark:text-white mb-10"
          >
            <>
              {t("Modular Systems for")}<br />
              <span className="text-transparent bg-clip-text bg-linear-to-r from-slate-900 via-primary to-secondary dark:from-white dark:via-primary-light dark:to-secondary-light">
                {t("Academic Operations")}
              </span>
            </>
          </motion.h1>

          <motion.p
            variants={fadeUp}
            className="text-2xl md:text-3xl font-medium leading-snug text-slate-600 dark:text-slate-300 mb-10 max-w-4xl"
          >
            <>
              {t("One adaptable academic engine engineered to")}{' '}
              <span className="text-slate-900 dark:text-white font-semibold">
                {t("mirror schools, colleges, coaching centers, and universities effortlessly.")}
              </span>
            </>
          </motion.p>

          <motion.p
            variants={fadeUp}
            className="text-lg text-slate-500 dark:text-slate-400 leading-relaxed mb-14 max-w-4xl"
          >
            {t('From admissions and hierarchy setup to curriculum mapping, weekly timetables, attendance tracking, examinations, promotions, and alumni archives—every institutional portal adapts dynamically with complete tenant isolation.')}
          </motion.p>

          <motion.div variants={fadeUp} className="flex flex-col sm:flex-row gap-4">
            <Link
              href="/systems/payment-handlers"
              className="inline-flex items-center justify-center px-8 py-4 bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-semibold rounded-full hover:bg-primary dark:hover:bg-primary dark:hover:text-white transition-all duration-300 shadow-md"
            >
              {t("Explore Payment Handlers")}{" →"}</Link>
            <Link
              href="/packages"
              className="inline-flex items-center justify-center px-8 py-4 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 font-semibold rounded-full hover:border-primary-light hover:text-primary hover:bg-primary/10 transition-all duration-300"
            >
              {t("View Plans & Modules")}</Link>
          </motion.div>
        </motion.div>
      </section>

      <div className="w-full h-px bg-slate-100 dark:bg-slate-800" />

      {/* 3 Core Architectural Pillars */}
      <section className="w-full py-24 px-6 mx-auto">
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: false, margin: '-40px' }}
          variants={stagger}
          className="grid grid-cols-1 md:grid-cols-3 gap-12"
        >
          {CORE_PILLARS.map((value, i) => (
            <motion.div key={i} variants={fadeUp} className="flex flex-col gap-4">
              <div className="p-3 bg-slate-50 dark:bg-slate-800/80 rounded-xl w-fit border border-slate-100 dark:border-slate-700">
                {value.icon}
              </div>
              <h2 className="text-xl font-semibold text-slate-900 dark:text-white tracking-tight">{t(value.title)}</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">{t(value.desc)}</p>
            </motion.div>
          ))}
        </motion.div>
      </section>

      <div className="w-full h-px bg-slate-100 dark:bg-slate-800" />

      {/* Sequential List of All 4 Academic Hierarchy Models */}
      <section className="w-full py-24 px-6 bg-slate-50 dark:bg-slate-900/40">
        <div className="mx-auto grid md:grid-cols-[1fr_2fr] gap-20 items-start">
          <motion.div
            className="md:sticky md:top-28"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: false }}
            variants={fadeUp}
          >
            <span className="text-xs font-semibold tracking-widest text-primary uppercase block mb-3">
              {t("Hierarchy Engine")}</span>
            <h2 className="text-4xl md:text-5xl font-semibold text-slate-900 dark:text-white leading-tight mb-6">
              {t("Four Institutional")}<br />
              {t("Structure Models")}</h2>
            <p className="text-lg text-slate-500 dark:text-slate-400 leading-relaxed">
              {t("Institutions select their structure inside the Staff System & Architecture Studio. Every registration form, class roster, timetable, and exam filters automatically to match the chosen model.")}</p>
          </motion.div>

          <motion.div
            className="flex flex-col gap-0"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: false, margin: '-80px' }}
            variants={stagger}
          >
            {HIERARCHY_MODELS.map((model, idx) => (
              <motion.div
                key={model.title}
                variants={fadeUp}
                className="relative pl-10 pb-14 border-l-2 border-slate-200 dark:border-slate-700 last:border-transparent group"
              >
                <div className="absolute -left-2.25 top-1 w-4 h-4 rounded-full bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-slate-600 group-hover:border-primary group-hover:bg-primary/10 transition-all duration-300" />
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                    0{idx + 1} • {t(model.audience)}
                  </span>
                  <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-medium">
                    {t("Primary Anchor")}{":"}{' '}{t(model.anchor)}
                  </span>
                </div>
                <h3 className="text-2xl font-semibold text-slate-900 dark:text-white mb-2">{t(model.title)}</h3>
                <p className="text-base text-slate-500 dark:text-slate-400 leading-relaxed mb-4">{t(model.desc)}</p>
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  {model.flow.map((step, sIdx) => (
                    <React.Fragment key={sIdx}>
                      <span className="px-3 py-1 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200">
                        {t(step)}
                      </span>
                      {sIdx < model.flow.length - 1 && (
                        <span className="text-slate-400 text-xs font-bold">&rarr;</span>
                      )}
                    </React.Fragment>
                  ))}
                </div>
                <p className="text-xs text-slate-400 dark:text-slate-500">{t(model.rules)}</p>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      <div className="w-full h-px bg-slate-100 dark:bg-slate-800" />

      {/* Relational Data Architecture */}
      <section className="w-full py-24 px-6">
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: false }}
          variants={stagger}
          className="text-center mb-16 max-w-3xl mx-auto"
        >
          <motion.span
            variants={fadeUp}
            className="text-xs font-semibold tracking-widest text-primary uppercase block mb-2"
          >
            {t("Relational Architecture")}</motion.span>
          <motion.h2
            variants={fadeUp}
            className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-white mb-4"
          >
            {t("How Tenant Academic Records Connect")}</motion.h2>
          <motion.p variants={fadeUp} className="text-sm sm:text-base text-slate-500 dark:text-slate-400">
            {t("Every institution runs inside strict multi-tenant relational boundaries connecting divisions, intake years, curriculum offerings, timetables, assessments, and alumni archives.")}</motion.p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {ACADEMIC_DOMAINS.map((domain) => (
            <div
              key={domain.title}
              className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs hover:shadow-md hover:border-secondary/60 dark:hover:border-secondary/60 transition-all space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-secondary">
                  {t(domain.badge)}
                </span>
                <FiLayers className="text-slate-400" />
              </div>
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">{t(domain.title)}</h3>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">{t(domain.desc)}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Dark Contrast Band */}
      <section className="w-full py-28 px-6 bg-slate-900">
        <motion.div
          className="mx-auto text-center flex flex-col items-center max-w-4xl"
          initial="hidden"
          whileInView="visible"
          viewport={{ once: false }}
          variants={fadeUp}
        >
          <span className="text-xs font-semibold tracking-widest text-primary-light uppercase mb-4">
            {t("End-to-End Student Lifecycle")}</span>
          <h2 className="text-4xl sm:text-6xl font-semibold tracking-tight leading-[1.08] text-white mb-8">
            {t("Admission to Alumni.")}<br />
            {t("Unified in One Core.")}</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full text-left mt-4">
            <div className="p-6 rounded-3xl bg-white/5 border border-white/10 space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <FiCalendar className="text-primary-light" /> {t("Admissions & Enrollment")}</div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {t("Approved applicants convert seamlessly into active students preserving their department, class, session, and section assignments without duplicate data entry.")}</p>
            </div>
            <div className="p-6 rounded-3xl bg-white/5 border border-white/10 space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <FiBookOpen className="text-secondary-light" /> {t("Teaching, Attendance & Exams")}</div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {t("Curriculum offerings drive period timetables, daily attendance tracking, term marksheets, and timed online assessments from one coordinated record set.")}</p>
            </div>
            <div className="p-6 rounded-3xl bg-white/5 border border-white/10 space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <FiAward className="text-primary-light" /> {t("Promotion & Credentials")}</div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {t("Merit migration records full promotion histories while feeding customizable ID cards, admit cards, testimonials, and transfer certificate studios.")}</p>
            </div>
          </div>
        </motion.div>
      </section>

      {/* Multi-Role Frontend Portals */}
      <section className="w-full py-24 px-6 bg-slate-50 dark:bg-slate-900/40">
        <div className="text-center mb-16 max-w-3xl mx-auto">
          <span className="text-xs font-semibold tracking-widest text-primary uppercase block mb-2">
            {t("Frontend Portals")}</span>
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-white mb-4">
            {t("Tailored Interfaces for Every Campus Role")}</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {PORTAL_EXPERIENCES.map((portal) => (
            <div
              key={portal.role}
              className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4"
            >
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <FiUsers className="text-primary" />
                  <h3 className="text-lg font-semibold text-slate-900 dark:text-white">{t(portal.role)}</h3>
                </div>
                <span className="text-xs text-slate-500 dark:text-slate-400">{t(portal.sub)}</span>
              </div>
              <ul className="space-y-2.5">
                {portal.points.map((pt, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                    <FiCheckCircle className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                    <span>{t(pt)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <div className="w-full h-px bg-slate-100 dark:bg-slate-800" />

      {/* Backend API Systems */}
      <section className="w-full py-24 px-6">
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: false }}
          variants={stagger}
          className="text-center mb-16 max-w-3xl mx-auto"
        >
          <motion.span
            variants={fadeUp}
            className="text-xs font-semibold tracking-widest text-primary uppercase block mb-2"
          >
            {t("Backend Service Layer")}</motion.span>
          <motion.h2
            variants={fadeUp}
            className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-white mb-4"
          >
            {t("How Academic Server Handlers Operate")}</motion.h2>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {BACKEND_SERVICES.map((svc) => (
            <div key={svc.title} className="border-t border-slate-200 dark:border-slate-800 pt-6 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white text-base">
                <FiServer className="w-5 h-5 text-primary shrink-0" />
                <span>{t(svc.title)}</span>
              </div>
              <p className="text-slate-500 dark:text-slate-400 text-xs sm:text-sm leading-relaxed pl-7">{t(svc.desc)}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
