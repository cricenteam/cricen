'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  BiGlobe,
  BiHeart,
  BiRocket,
  BiLaptop,
  BiTrendingUp,
  BiSpeaker,
  BiLayer,
  BiCheckCircle,
} from 'react-icons/bi';
import { SITE_NAME, SITE_MAIL } from 'src/lib/database/secret';
import useTranslation from 'next-translate/useTranslation';

const COMPANY_CAREER_TEAMS = [
  {
    name: 'Platform & Systems Engineering',
    focus: 'Multi-tenant architecture, distributed caching, relational data isolation, and visual builders.',
    details:
      'Builds high-throughput web infrastructure powering institutional websites, student information systems, real-time messaging, and visual drag-and-drop studios.',
  },
  {
    name: 'Product Design & User Experience',
    focus: 'Design systems, accessibility, role-tailored portals, and theme templates.',
    details:
      'Crafts intuitive interfaces used daily by school administrators, faculty members, students, and parents across desktop and mobile devices.',
  },
  {
    name: 'Payments & Financial Infrastructure',
    focus: 'Gateway adapters, encrypted credential vaults, purpose routing, and ledger integrity.',
    details:
      'Connects domestic mobile wallets, bank gateways, and international card processors with zero-trust verification and clear reconciliation tools.',
  },
  {
    name: 'Campus Onboarding & Customer Success',
    focus: 'Institution migrations, staff training, workflow optimization, and technical support.',
    details:
      'Partners closely with schools, colleges, and universities to model academic hierarchies, import records, and launch campus operations smoothly.',
  },
];

const CULTURE_PERKS = [
  {
    icon: BiGlobe,
    title: 'Work With Flexibility',
    desc: 'Collaborate across remote and hybrid hubs. Focus on thoughtful outcomes and deep work rather than rigid clock-watching.',
  },
  {
    icon: BiRocket,
    title: 'High Ownership Early',
    desc: 'Ship features used daily by schools, colleges, universities, teachers, and thousands of students without layers of red tape.',
  },
  {
    icon: BiTrendingUp,
    title: 'Competitive Compensation',
    desc: 'Performance-aligned salaries, growth tracks, and meaningful incentives that reward craftsmanship and reliability.',
  },
  {
    icon: BiLaptop,
    title: 'Workstation & Tooling Support',
    desc: 'Receive hardware allowances, reliable internet support, and access to modern developer and design tooling.',
  },
  {
    icon: BiHeart,
    title: 'Health & Personal Balance',
    desc: 'Supportive health benefits, empathetic teammates, and respect for family commitments and personal recovery.',
  },
  {
    icon: BiSpeaker,
    title: 'Continuous Learning',
    desc: 'Grow through mentorship, code and design reviews, real architectural challenges, and supported skill development.',
  },
];

const HIRING_PROCESS = [
  {
    step: '01',
    title: 'Introduction & Outreach',
    desc: 'Share your background, portfolio, or repository links directly with our hiring team.',
  },
  {
    step: '02',
    title: 'Craft & Practical Discussion',
    desc: 'Meet engineers, designers, or operations leads to discuss real-world systems and problems.',
  },
  {
    step: '03',
    title: 'Hands-On Collaboration',
    desc: 'Work through a realistic architectural, design, or onboarding exercise matching day-to-day work.',
  },
  {
    step: '04',
    title: 'Offer & Onboarding',
    desc: 'Finalize compensation details, get equipped, and launch alongside dedicated team mentors.',
  },
];

export default function CareersPage() {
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
            {`${t("Careers at")} ${SITE_NAME}`}
          </motion.span>

          <motion.h1
            variants={fadeUp}
            className="text-4xl sm:text-5xl lg:text-8xl font-semibold leading-[1.05] tracking-tight text-slate-900 dark:text-white mb-10"
          >
            <>
              {t("Build the Infrastructure")}<br />
              <span className="text-transparent bg-clip-text bg-linear-to-r from-slate-900 via-primary to-secondary dark:from-white dark:via-primary-light dark:to-secondary-light">
                {t("Behind Modern Campuses")}
              </span>
            </>
          </motion.h1>

          <motion.p
            variants={fadeUp}
            className="text-2xl md:text-3xl font-medium leading-snug text-slate-600 dark:text-slate-300 mb-10 max-w-4xl"
          >
            <>
              {t("We help educational institutions")}{' '}
              <span className="text-slate-900 dark:text-white font-semibold">
                {t("run academics, payments, and digital websites effortlessly.")}
              </span>
            </>
          </motion.p>

          <motion.p
            variants={fadeUp}
            className="text-lg text-slate-500 dark:text-slate-400 leading-relaxed mb-14 max-w-4xl"
          >
            {t("Our team brings together systems engineers, designers, fintech builders, and campus onboarding specialists who care deeply about building fast, dependable software for institutions around the world.")}</motion.p>

          <motion.div variants={fadeUp} className="flex flex-col sm:flex-row gap-4">
            <a
              href="#teams"
              className="inline-flex items-center justify-center px-8 py-4 bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-semibold rounded-full hover:bg-primary dark:hover:bg-primary dark:hover:text-white transition-all duration-300 shadow-md"
            >
              {t("Explore Our Teams")}</a>
            <a
              href="#culture"
              className="inline-flex items-center justify-center px-8 py-4 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 font-semibold rounded-full hover:border-primary-light hover:text-primary hover:bg-primary/10 transition-all duration-300"
            >
              {t("Culture & Benefits")}{" →"}</a>
          </motion.div>
        </motion.div>
      </section>

      <div className="w-full h-px bg-slate-100 dark:bg-slate-800" />

      {/* Culture & Perks */}
      <section id="culture" className="w-full py-24 px-6 scroll-mt-20">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <span className="text-xs font-semibold tracking-widest text-primary uppercase block mb-2">
            {t("Culture & Benefits")}</span>
          <h2 className="text-3xl sm:text-4xl font-semibold text-slate-900 dark:text-white tracking-tight">
            {t("Why People Grow With Us")}</h2>
          <p className="text-sm sm:text-base text-slate-500 dark:text-slate-400 mt-3">
            {t("We foster an empathetic, high-trust environment where builders take early ownership and ship meaningful tools every week.")}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {CULTURE_PERKS.map((perk, i) => {
            const Icon = perk.icon;
            return (
              <div
                key={i}
                className="bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs hover:shadow-md hover:border-secondary/60 dark:hover:border-secondary/60 transition-all space-y-3"
              >
                <div className="w-12 h-12 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-100 dark:border-slate-700 flex items-center justify-center text-primary text-2xl">
                  <Icon />
                </div>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">{t(perk.title)}</h3>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">{t(perk.desc)}</p>
              </div>
            );
          })}
        </div>
      </section>

      <div className="w-full h-px bg-slate-100 dark:bg-slate-800" />

      {/* Functional Teams Inside the Company */}
      <section id="teams" className="w-full py-24 px-6 bg-slate-50 dark:bg-slate-900/40 scroll-mt-20">
        <div className="mx-auto grid md:grid-cols-[1fr_2fr] gap-20 items-start">
          <div className="md:sticky md:top-28">
            <span className="text-xs font-semibold tracking-widest text-primary uppercase block mb-3">
              {t("Inside")}{' '}{SITE_NAME}
            </span>
            <h2 className="text-4xl md:text-5xl font-semibold text-slate-900 dark:text-white leading-tight mb-6">
              {t("Core Teams &")}<br />
              {t("Disciplines")}</h2>
            <p className="text-lg text-slate-500 dark:text-slate-400 leading-relaxed">
              {t("Every team operates leanly with direct collaboration between product, engineering, and campus partners.")}</p>
          </div>

          <div className="flex flex-col gap-0">
            {COMPANY_CAREER_TEAMS.map((team, idx) => (
              <div
                key={team.name}
                className="relative pl-10 pb-14 border-l-2 border-slate-200 dark:border-slate-700 last:border-transparent group"
              >
                <div className="absolute -left-2.25 top-1 w-4 h-4 rounded-full bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-slate-600 group-hover:border-primary group-hover:bg-primary/10 transition-all duration-300" />
                <span className="text-[11px] font-semibold uppercase tracking-wider text-primary block mb-1">
                  0{idx + 1} • {t(team.focus)}
                </span>
                <h3 className="text-2xl font-semibold text-slate-900 dark:text-white mb-2">{t(team.name)}</h3>
                <p className="text-base text-slate-500 dark:text-slate-400 leading-relaxed">{t(team.details)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Hiring Process Dark Band */}
      <section className="w-full py-24 px-6 bg-slate-900 text-white">
        <div className="max-w-5xl mx-auto space-y-12">
          <div className="text-center space-y-3">
            <span className="text-xs font-semibold tracking-widest text-primary-light uppercase block">
              {t("How We Hire")}</span>
            <h2 className="text-3xl sm:text-5xl font-semibold tracking-tight">{t("Clear, Respectful Hiring Process")}</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {HIRING_PROCESS.map((item) => (
              <div key={item.step} className="p-6 rounded-3xl bg-white/5 border border-white/10 space-y-2">
                <span className="text-xs font-mono font-bold text-primary-light">{t("STEP")}{' '}{item.step}</span>
                <h3 className="text-base font-semibold text-white">{t(item.title)}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">{t(item.desc)}</p>
              </div>
            ))}
          </div>

          <div className="pt-4 text-center space-y-4">
            <p className="text-sm text-slate-300">
              {t("Interested in joining our team? Send your resume and work links directly to")}{' '}
              <a href={`mailto:${SITE_MAIL}`} className="text-primary-light underline font-semibold">
                {SITE_MAIL}
              </a>
              .
            </p>
            <div className="flex flex-wrap justify-center gap-4">
              <Link
                href="/contact"
                className="inline-flex items-center gap-2 px-8 py-3.5 rounded-full bg-white text-slate-900 font-semibold text-sm hover:bg-slate-100 transition"
              >
                <BiCheckCircle className="text-primary" />
                <span>{t("Introduce Yourself")}</span>
              </Link>
              <Link
                href="/about"
                className="inline-flex items-center gap-2 px-8 py-3.5 rounded-full border border-white/20 text-white font-semibold text-sm hover:bg-white/10 transition"
              >
                <BiLayer />
                <span>{t("About")}{' '}{SITE_NAME}</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
