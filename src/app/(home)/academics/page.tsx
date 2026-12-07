'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  FiLayers,
  FiSliders,
  FiUsers,
  FiCalendar,
  FiBookOpen,
  FiAward,
  FiCheckCircle,
  FiArrowRight,
  FiCpu,
  FiShield,
  FiServer,
} from 'react-icons/fi';

const HIERARCHY_MODELS = [
  {
    id: 'school',
    title: 'Class & Section Model',
    audience: 'Primary Schools, High Schools & K-12',
    anchor: 'Class / Grade',
    flow: ['Academic Year', 'Class / Grade', 'Section (Optional)'],
    rules: [
      { label: 'Department / Faculty', enabled: false, required: false },
      { label: 'Academic Year', enabled: true, required: true },
      { label: 'Class / Grade', enabled: true, required: true },
      { label: 'Section / Group', enabled: true, required: false },
    ],
    summary:
      'Built for standard school structures where students enroll directly into grade levels grouped by academic sessions and optional classroom sections.',
  },
  {
    id: 'college',
    title: 'Department, Class & Section Model',
    audience: 'Colleges, Morning/Day Shifts & Version Schools',
    anchor: 'Department',
    flow: ['Department (Stream / Shift)', 'Academic Year', 'Class', 'Section'],
    rules: [
      { label: 'Department / Faculty', enabled: true, required: true },
      { label: 'Academic Year', enabled: true, required: true },
      { label: 'Class / Grade', enabled: true, required: true },
      { label: 'Section / Group', enabled: true, required: false },
    ],
    summary:
      'Organizes classes beneath overarching departments—such as Science, Commerce, Arts, Morning/Day shifts, or Bangla/English versions—with mandatory stream assignment.',
  },
  {
    id: 'university',
    title: 'Department & Cohort Model',
    audience: 'Universities, Institutes & Coaching Academies',
    anchor: 'Department',
    flow: ['Department / Faculty', 'Batch / Semester', 'Section / Cohort'],
    rules: [
      { label: 'Department / Faculty', enabled: true, required: true },
      { label: 'Academic Year', enabled: true, required: true },
      { label: 'Class / Grade', enabled: false, required: false },
      { label: 'Section / Cohort', enabled: true, required: false },
    ],
    summary:
      'Removes rigid school-style grade levels completely so learners belong directly to academic faculties and intake batches or semesters.',
  },
  {
    id: 'custom',
    title: 'Custom Modular Configuration',
    audience: 'Hybrid, Technical & Specialized Campuses',
    anchor: 'Administrator Selected Anchor',
    flow: ['Any combination of Department, Session, Class & Section + Custom Institutional Terminology'],
    rules: [
      { label: 'Department / Faculty', enabled: true, required: false },
      { label: 'Academic Year', enabled: true, required: true },
      { label: 'Class / Grade', enabled: true, required: false },
      { label: 'Section / Group', enabled: true, required: false },
    ],
    summary:
      'Lets administrators enable or disable any structural layer independently, define which fields are mandatory during admissions, and rename academic terms to match institutional culture.',
  },
];

const ACADEMIC_DOMAINS = [
  {
    title: 'Institutional Hierarchy & Terminology Rules',
    badge: 'Core Engine',
    details:
      'Each tenant stores its chosen educational model, active vs required structural rules, designated primary anchor, and custom vocabulary labels (for example renaming Class to Semester or Session to Batch) so every form and page speaks your institution’s language.',
  },
  {
    title: 'Departments, Streams & Academic Leadership',
    badge: 'Division Layer',
    details:
      'Supports multi-faculty, shift, and version divisions with dedicated overview profiles, fee policies, and appointed department heads linked directly to faculty records.',
  },
  {
    title: 'Academic Years, Classes & Classroom Sections',
    badge: 'Structure Layer',
    details:
      'Manages intake terms, active session flags, grade catalogs, seat capacities, and homeroom class-teacher assignments cleanly scoped to each campus.',
  },
  {
    title: 'Master Subject Catalog & Term Offerings',
    badge: 'Curriculum Layer',
    details:
      'Separates reusable subject definitions (names, codes, core vs elective classifications) from specific term offerings mapped to active departments, sessions, classes, and sections with credit hours and pass/full marks.',
  },
  {
    title: 'Automated Class Routines & Faculty Scheduling',
    badge: 'Timetable Engine',
    details:
      'Pairs teaching days and configurable time periods with offered subjects and room numbers. When a routine slot omits an explicit instructor, the system automatically resolves the assigned primary subject teacher.',
  },
  {
    title: 'Promotions, Merit Migration & Alumni Records',
    badge: 'Progression Layer',
    details:
      'Handles year-end class transitions, merit-based roll updates, audit trails of previous enrollments, and formal archiving of graduating cohorts into searchable institutional alumni rosters.',
  },
];

const API_SYSTEMS = [
  {
    title: 'Architecture & Configuration Service',
    scope: 'Hierarchy Rules & Campus Settings',
    desc: 'Serves and updates each tenant’s structural rules, enforces at least one active academic dimension, synchronizes custom terminology labels, and refreshes distributed edge caches immediately upon save so forms update in real time.',
  },
  {
    title: 'Structural Catalog & Timetable APIs',
    scope: 'Departments, Sessions, Classes, Sections & Routines',
    desc: 'Provides tenant-isolated creation, editing, filtering, and conflict-aware scheduling across divisions, subjects, days, and periods—verifying staff role permissions and package entitlements on every request.',
  },
  {
    title: 'Admission, Enrollment & Attendance Pipelines',
    scope: 'Applicants, Bulk Onboarding & Daily Presence',
    desc: 'Adapts admission circular forms to active hierarchy rules, processes bulk student imports and verification checks, and powers daily, monthly, yearly, and spreadsheet attendance recording.',
  },
  {
    title: 'Progression, Examination & Role Portal Services',
    scope: 'Exams, Results, Promotions & Portals',
    desc: 'Delivers dedicated, privacy-scoped feeds to Student timetables, Teacher subject rosters, CBT exam engines, official academic transcripts, admit cards, and alumni migration workflows.',
  },
];

const FRONTEND_PORTALS = [
  {
    role: 'Staff Administration Studio',
    audience: 'Principals, Registrars & Academic Coordinators',
    color: 'text-blue-600 dark:text-blue-400',
    modules: [
      'System & Architecture Studio — visual hierarchy selector, custom dimension switches, and live terminology editor',
      'Structure Managers — departments, academic years, classes, sections, classrooms, and faculty leadership assignments',
      'Curriculum & Scheduling — subject catalogs, offered curriculum bindings, teaching days, periods, and weekly class routines',
      'Admissions, Attendance & Progression — applicant evaluation, bulk student registration, merit migration, and alumni tracking',
      'Examinations & Official Documents — marks processing, CBT exam builder, certificates, admit cards, testimonials, and transfer certificates',
    ],
  },
  {
    role: 'Faculty & Teacher Workspace',
    audience: 'Instructors, Class Advisors & Evaluators',
    color: 'text-indigo-600 dark:text-indigo-400',
    modules: [
      'Assigned Teaching Load — automatically filtered subject rosters matching faculty department, class, and section bindings',
      'Classroom Attendance Terminal — fast roll-call recording and attendance review across assigned periods',
      'Examination & Marks Entry — paper routines, evaluation submissions, and online assessment supervision',
    ],
  },
  {
    role: 'Student & Learner Portal',
    audience: 'Enrolled Students & Parents',
    color: 'text-emerald-600 dark:text-emerald-400',
    modules: [
      'Personalized Academic Overview — enrolled subjects, credit details, and weekly class schedule aligned with the active term',
      'Attendance Insights — transparent daily presence logs alongside monthly and yearly attendance percentages',
      'Exam Hub & Credentials — downloadable admit cards, exam timetables, published report cards, and online CBT participation',
    ],
  },
  {
    role: 'Public Institutional Portal',
    audience: 'Prospective Applicants & Visitors',
    color: 'text-amber-600 dark:text-amber-400',
    modules: [
      'Adaptive Online Admission Forms — automatically render only the academic choices required by the campus model',
      'Public Academic Showcase — department profiles, curriculum highlights, and faculty showcases styled with campus branding',
      'Result & Document Verification — public circular merit lookups and verifiable academic certificate checks',
    ],
  },
];

export default function AcademicsArchitecturePage() {
  const [selectedModelId, setSelectedModelId] = useState<string>('school');
  const activeModel = HIERARCHY_MODELS.find((m) => m.id === selectedModelId) || HIERARCHY_MODELS[0];

  const fadeUp: any = {
    hidden: { opacity: 0, y: 24 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
  };

  return (
    <div className="w-full text-slate-900 dark:text-slate-100 antialiased">
      {/* Hero Section */}
      <section className="w-full bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800 px-4 sm:px-6 lg:px-12 py-16 lg:py-24">
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-semibold tracking-wider uppercase text-blue-300">
            <FiLayers /> Tenant Core Architecture
          </div>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.08] max-w-4xl">
            Modular Multi-Tenant{' '}
            <span className="text-transparent bg-clip-text bg-linear-to-r from-blue-400 via-cyan-300 to-emerald-300">
              Academic Management System
            </span>
          </h1>
          <p className="text-base sm:text-lg text-slate-300 max-w-3xl leading-relaxed">
            Every educational institution hosted on our platform operates an adaptable academic core engineered to
            mirror real institutional structures. Whether managing a primary school, multi-shift college, coaching
            academy, or university, forms, timetables, attendance, exams, and student promotions adapt automatically with
            complete tenant isolation.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/payment-handlers"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-primary hover:bg-primary-dark text-white font-semibold text-sm transition shadow-lg"
            >
              <span>Explore Payment Handlers</span>
              <FiArrowRight />
            </Link>
            <Link
              href="/packages"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white/10 hover:bg-white/15 border border-white/20 text-white font-semibold text-sm transition"
            >
              View Plans &amp; Modules
            </Link>
          </div>
        </div>
      </section>

      {/* Core Architectural Pillars */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 py-14">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              icon: <FiSliders className="w-6 h-6 text-blue-600 dark:text-blue-400" />,
              title: 'Dynamic Hierarchy Resolution',
              desc: 'Four institutional structure modes govern which academic dimensions appear, which fields are mandatory during enrollment, and how institutional labels are displayed.',
            },
            {
              icon: <FiCpu className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />,
              title: 'High-Speed Context Caching',
              desc: 'Tenant academic configurations are cached in memory and distributed Redis layers so staff studios, admission forms, and student dashboards load instantaneously.',
            },
            {
              icon: <FiShield className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />,
              title: 'Strict Role & Tenant Isolation',
              desc: 'Every action enforces institutional boundaries, subscribed module entitlements, and fine-grained view, create, edit, and delete permissions across roles.',
            },
          ].map((card, idx) => (
            <motion.div
              key={idx}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              variants={fadeUp}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-3"
            >
              <div className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                {card.icon}
              </div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">{card.title}</h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{card.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Interactive Hierarchy Model Explorer */}
      <section className="w-full bg-white dark:bg-slate-900/60 border-y border-slate-200 dark:border-slate-800 py-16 px-4 sm:px-6 lg:px-12">
        <div className="max-w-7xl mx-auto space-y-8">
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-widest text-blue-600 dark:text-blue-400">
              Adaptive Institutional Structure
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              Interactive Academic Hierarchy Models
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-3xl">
              Explore how an institution configures its academic tree in the Staff Architecture Studio—controlling active
              layers, mandatory registration rules, and its primary anchor point.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {HIERARCHY_MODELS.map((model) => (
              <button
                key={model.id}
                type="button"
                onClick={() => setSelectedModelId(model.id)}
                className={`px-4 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  selectedModelId === model.id
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white shadow-xs'
                    : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-400'
                }`}
              >
                {model.title}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
            <div className="lg:col-span-2 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
                  Ideal For: {activeModel.audience}
                </span>
              </div>
              <h3 className="text-xl font-bold text-slate-900 dark:text-white">{activeModel.title}</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{activeModel.summary}</p>

              <div className="pt-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Enrollment &amp; Curriculum Flow
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {activeModel.flow.map((step, i) => (
                    <React.Fragment key={i}>
                      <span className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold">
                        {step}
                      </span>
                      {i < activeModel.flow.length - 1 && (
                        <span className="text-slate-400 font-bold">&rarr;</span>
                      )}
                    </React.Fragment>
                  ))}
                </div>
              </div>

              <div className="pt-2 text-xs text-slate-600 dark:text-slate-400">
                Primary Institutional Anchor:{' '}
                <span className="px-2.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 font-bold">
                  {activeModel.anchor}
                </span>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500 pb-2 border-b border-slate-100 dark:border-slate-800">
                Active Dimension Behavior
              </div>
              {activeModel.rules.map((rule) => (
                <div
                  key={rule.label}
                  className="flex items-center justify-between text-xs py-1.5 border-b last:border-none border-slate-100 dark:border-slate-800"
                >
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{rule.label}</span>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        rule.enabled
                          ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                      }`}
                    >
                      {rule.enabled ? 'ACTIVE' : 'HIDDEN'}
                    </span>
                    {rule.enabled && (
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          rule.required
                            ? 'bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                        }`}
                      >
                        {rule.required ? 'REQUIRED' : 'OPTIONAL'}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Relational Data Domains */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 py-16 space-y-8">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
            <FiLayers /> Structured Academic Data Model
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            How Tenant Academic Records Fit Together
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-3xl">
            Every campus maintains strict relational boundaries—cascading cleanly per tenant while linking intake terms,
            curricula, instructors, schedules, assessments, and graduation histories.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {ACADEMIC_DOMAINS.map((item) => (
            <div
              key={item.title}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-2.5 shadow-2xs"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">{item.title}</h3>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400">
                  {item.badge}
                </span>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{item.details}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Frontend Multi-Portal Workflows */}
      <section className="w-full bg-slate-100/70 dark:bg-slate-900/40 border-y border-slate-200 dark:border-slate-800 py-16 px-4 sm:px-6 lg:px-12">
        <div className="max-w-7xl mx-auto space-y-8">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
              <FiUsers /> Multi-Role Frontend Portals
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              Connected Experience Across Every Campus Role
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {FRONTEND_PORTALS.map((portal) => (
              <div
                key={portal.role}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 shadow-2xs"
              >
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                  <h3 className={`text-base font-bold ${portal.color}`}>{portal.role}</h3>
                  <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    {portal.audience}
                  </span>
                </div>
                <ul className="space-y-2.5">
                  {portal.modules.map((mod, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                      <FiCheckCircle className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      <span>{mod}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Backend Service Architecture */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 py-16 space-y-8">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-blue-600 dark:text-blue-400">
            <FiServer /> Backend Service Layer
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            How Academic APIs &amp; Background Flows Operate
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-3xl">
            Behind the frontend portals, modular server handlers validate requests against tenant domains, package
            allowances, and role permissions before executing transactional database updates.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {API_SYSTEMS.map((svc) => (
            <div
              key={svc.title}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-3 shadow-2xs"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">{svc.title}</h3>
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
                  {svc.scope}
                </span>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{svc.desc}</p>
            </div>
          ))}
        </div>

        {/* Bottom Lifecycle Flow Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-4">
          <div className="p-5 rounded-2xl bg-blue-50/70 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/50 space-y-2">
            <div className="flex items-center gap-2 font-bold text-sm text-blue-800 dark:text-blue-300">
              <FiCalendar /> Admissions &rarr; Roster Sync
            </div>
            <p className="text-xs text-blue-900/80 dark:text-blue-200/80 leading-relaxed">
              Approved applicants automatically carry their chosen academic year, class, department, and section directly
              into active student rosters without re-entry.
            </p>
          </div>
          <div className="p-5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-900/50 space-y-2">
            <div className="flex items-center gap-2 font-bold text-sm text-indigo-800 dark:text-indigo-300">
              <FiBookOpen /> Curriculum &rarr; Routines &rarr; CBT
            </div>
            <p className="text-xs text-indigo-900/80 dark:text-indigo-200/80 leading-relaxed">
              Offered subjects anchor weekly timetables, daily attendance rolls, offline exam marksheets, and timed
              computer-based assessments inside one unified thread.
            </p>
          </div>
          <div className="p-5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/50 space-y-2">
            <div className="flex items-center gap-2 font-bold text-sm text-emerald-800 dark:text-emerald-300">
              <FiAward /> Promotion &rarr; Alumni &amp; Certificates
            </div>
            <p className="text-xs text-emerald-900/80 dark:text-emerald-200/80 leading-relaxed">
              Merit migration preserves full historical snapshots while feeding customizable Transfer Certificates, Admit
              Cards, ID Cards, and Testimonial generators.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
