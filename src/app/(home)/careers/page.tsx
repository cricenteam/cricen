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
    hidden: { opacity: 0, y: 24 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.16, 1, 0.3, 1] } },
  };
  const stagger: any = {
    hidden: {},
    visible: { transition: { staggerChildren: 0.1 } },
  };

  return (
    <div className="text-fg bg-bg w-full antialiased pt-6">
      <section className="w-full p-4 md:p-10 lg:p-20 bg-bg-subtle magic-grid-bg border-b border-border">
        <motion.div initial="hidden" animate="visible" variants={stagger} className="w-full max-w-6xl mx-auto">
          <motion.span variants={fadeUp} className="magic-pill uppercase tracking-[0.2em] text-xs font-semibold text-fg-muted mb-6">
            {`${t("Careers at")} ${SITE_NAME}`}
          </motion.span>

          <motion.h1 variants={fadeUp} className="text-4xl sm:text-5xl lg:text-7xl font-semibold leading-[1.05] tracking-tight text-fg mb-8">
            <>
              {t("Build the Infrastructure")}<br />
              <span className="text-primary">{t("Behind Modern Campuses")}</span>
            </>
          </motion.h1>

          <motion.p variants={fadeUp} className="text-xl md:text-2xl font-medium leading-snug text-fg-muted mb-6 max-w-4xl">
            <>
              {t("We help educational institutions")}{' '}
              <span className="text-fg font-semibold">
                {t("run academics, payments, and digital websites effortlessly.")}
              </span>
            </>
          </motion.p>

          <motion.p variants={fadeUp} className="text-base text-fg-muted leading-relaxed mb-10 max-w-4xl">
            {t("Our team brings together systems engineers, designers, fintech builders, and campus onboarding specialists who care deeply about building fast, dependable software for institutions around the world.")}
          </motion.p>

          <motion.div variants={fadeUp} className="flex flex-col sm:flex-row gap-3">
            <a href="#teams" className="magic-btn-primary px-6 py-3 text-sm">
              {t("Explore Our Teams")}
            </a>
            <a href="#culture" className="magic-btn-secondary px-6 py-3 text-sm">
              {t("Culture & Benefits")} →
            </a>
          </motion.div>
        </motion.div>
      </section>

      <section id="culture" className="w-full py-20 px-6 max-w-7xl mx-auto scroll-mt-20">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="magic-pill magic-pill-primary uppercase tracking-wider mb-3">
            {t("Culture & Benefits")}
          </span>
          <h2 className="text-3xl sm:text-4xl font-semibold text-fg tracking-tight">
            {t("Why People Grow With Us")}
          </h2>
          <p className="text-sm sm:text-base text-fg-muted mt-3">
            {t("We foster an empathetic, high-trust environment where builders take early ownership and ship meaningful tools every week.")}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {CULTURE_PERKS.map((perk, i) => {
            const Icon = perk.icon;
            return (
              <div key={i} className="magic-card p-6 space-y-3">
                <div className="w-10 h-10 rounded-md bg-surface-muted border border-border flex items-center justify-center text-primary text-xl">
                  <Icon />
                </div>
                <h3 className="text-base font-semibold text-fg tracking-tight">{t(perk.title)}</h3>
                <p className="text-xs sm:text-sm text-fg-muted leading-relaxed">{t(perk.desc)}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section id="teams" className="w-full py-20 px-6 bg-bg-subtle border-y border-border scroll-mt-20">
        <div className="max-w-6xl mx-auto grid md:grid-cols-[1fr_2fr] gap-16 items-start">
          <div className="md:sticky md:top-24">
            <span className="magic-pill magic-pill-primary uppercase tracking-wider mb-3">
              {t("Inside")} {SITE_NAME}
            </span>
            <h2 className="text-3xl md:text-4xl font-semibold text-fg leading-tight mb-4 tracking-tight">
              {t("Core Teams &")}<br />{t("Disciplines")}
            </h2>
            <p className="text-base text-fg-muted leading-relaxed">
              {t("Every team operates leanly with direct collaboration between product, engineering, and campus partners.")}
            </p>
          </div>

          <div className="flex flex-col gap-0">
            {COMPANY_CAREER_TEAMS.map((team, idx) => (
              <div key={team.name} className="relative pl-8 pb-12 border-l border-border last:border-transparent group">
                <div className="absolute -left-2 top-1 w-3.5 h-3.5 rounded-full bg-surface border-2 border-border group-hover:border-primary group-hover:bg-primary-soft transition-all duration-200" />
                <span className="text-[11px] font-semibold uppercase tracking-wider text-primary block mb-1 tabular-nums">
                  0{idx + 1} • {t(team.focus)}
                </span>
                <h3 className="text-xl font-semibold text-fg mb-2 tracking-tight">{t(team.name)}</h3>
                <p className="text-sm text-fg-muted leading-relaxed">{t(team.details)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="w-full py-20 px-6 bg-bg magic-dot-bg">
        <div className="max-w-5xl mx-auto space-y-10">
          <div className="text-center space-y-3">
            <span className="magic-pill magic-pill-primary uppercase tracking-wider">
              {t("How We Hire")}
            </span>
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-fg">{t("Clear, Respectful Hiring Process")}</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {HIRING_PROCESS.map((item) => (
              <div key={item.step} className="magic-card p-6 space-y-2">
                <span className="text-xs font-mono font-semibold text-primary tabular-nums">{t("STEP")} {item.step}</span>
                <h3 className="text-base font-semibold text-fg">{t(item.title)}</h3>
                <p className="text-xs text-fg-muted leading-relaxed">{t(item.desc)}</p>
              </div>
            ))}
          </div>

          <div className="pt-4 text-center space-y-4">
            <p className="text-sm text-fg-muted">
              {t("Interested in joining our team? Send your resume and work links directly to")}{' '}
              <a href={`mailto:${SITE_MAIL}`} className="text-primary underline font-semibold">
                {SITE_MAIL}
              </a>.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Link href="/contact" className="magic-btn-primary text-xs sm:text-sm">
                <BiCheckCircle />
                <span>{t("Introduce Yourself")}</span>
              </Link>
              <Link href="/about" className="magic-btn-secondary text-xs sm:text-sm">
                <BiLayer />
                <span>{t("About")} {SITE_NAME}</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
