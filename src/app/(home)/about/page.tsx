'use client';
import React from 'react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { FiCpu, FiDatabase, FiLayers, FiShield, FiSliders, FiActivity } from 'react-icons/fi';
import { websiteMetrics } from 'src/component/helper/WebsiteMetrics';
import useTranslation from 'next-translate/useTranslation';

const AboutPage = () => {
  const { t } = useTranslation('common');
  const fadeUp: any = {
    hidden: { opacity: 0, y: 24 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.16, 1, 0.3, 1] } },
  };
  const stagger: any = {
    hidden: {},
    visible: { transition: { staggerChildren: 0.1 } },
  };
  const timeline = [
    { title: 'The Beginning', desc: 'Started with a passion for clean code, crafting responsive and intuitive user interfaces.' },
    { title: 'Full-Stack Mastery', desc: 'Expanded our expertise across modern stacks, integrating robust Express.js and PostgreSQL backends.' },
    { title: 'Modern Architectures', desc: 'Embraced Next.js and server-side rendering to deliver lightning-fast, SEO-optimized web applications.' },
    { title: 'Scalable Systems', desc: 'Engineered complex, data-driven platforms capable of handling high traffic with zero downtime.' },
    { title: 'The Future of Web', desc: 'Pushing the boundaries with edge computing, AI-driven features, and seamless web experiences.' },
  ];
  const metrics = websiteMetrics;
  const coreValues = [
    {
      icon: <FiCpu className="w-5 h-5 text-primary" />,
      title: 'Performance First Philosophy',
      desc: 'We write highly optimized code using Next.js Server Components. No unnecessary client-side weight, no blocking scripts—just instantaneous rendering layout speeds right out of the box.'
    },
    {
      icon: <FiDatabase className="w-5 h-5 text-secondary" />,
      title: 'Secure & Relational Architectures',
      desc: 'Our systems are built using strict database isolation. Whether applying row-level safety inside PostgreSQL or scaling schema rules, your business data views stay perfectly protected.'
    },
    {
      icon: <FiLayers className="w-5 h-5 text-primary" />,
      title: 'Clean Decoupled Infrastructures',
      desc: 'We split frontends seamlessly from backend application layers. This component-driven ecosystem ensures your internal software branches can adapt, mutate, or scale without causing regression bugs.'
    }
  ];

  const managementPillars = [
    { icon: <FiShield className="w-5 h-5 text-primary shrink-0 mt-1" />, title: 'Continuous Security Audits', desc: 'Constant code dependency checking, vulnerability tracking, and automated SSL certificate rotations.' },
    { icon: <FiSliders className="w-5 h-5 text-secondary shrink-0 mt-1" />, title: 'Query Speed Tuning', desc: 'Routine database index maintenance to prevent slowdowns as transaction logging scales upwards.' },
    { icon: <FiActivity className="w-5 h-5 text-primary shrink-0 mt-1" />, title: 'Observability Metrics', desc: 'Live memory utilization and response latency dashboards mapping exceptions in production instantly.' }
  ];

  return (<div className="text-fg bg-bg w-full antialiased pt-6">
    <section className="w-full p-4 md:p-10 lg:p-20 bg-bg-subtle magic-grid-bg border-b border-border">
      <motion.div initial="hidden" animate="visible" variants={stagger} className="w-full max-w-6xl mx-auto">
        <motion.span variants={fadeUp} className="magic-pill uppercase tracking-[0.2em] text-xs font-semibold text-fg-muted mb-6">
          {t("About Us")}
        </motion.span>

        <motion.h1 variants={fadeUp} className="text-4xl sm:text-5xl lg:text-7xl font-semibold leading-[1.05] tracking-tight text-fg mb-8">
          <>
            {t("Digital Solutions for")}<br />
            <span className="text-primary">{t("Academy Management")}</span>
          </>
        </motion.h1>

        <motion.p variants={fadeUp} className="text-xl md:text-2xl font-medium leading-snug text-fg-muted mb-6 max-w-4xl">
          <>
            {t("We build technology that")}{' '}
            <span className="text-fg font-semibold">{t("works, scales, and performs.")}</span>
          </>
        </motion.p>

        <motion.p variants={fadeUp} className="text-base text-fg-muted leading-relaxed mb-10 max-w-4xl">
          {t("From concept to premium digital solutions — crafting fast, scalable web applications that seamlessly combine design, development, and management into one powerful ecosystem. Long-term partnerships, continuous growth.")}
        </motion.p>

        <motion.div variants={fadeUp} className="flex flex-col sm:flex-row gap-3">
          <Link href="/packages" className="magic-btn-primary px-6 py-3 text-sm">
            {t("Explore Our Packages")}
          </Link>
          <Link href="/contact" className="magic-btn-secondary px-6 py-3 text-sm">
            {t("Get in Touch")} →
          </Link>
        </motion.div>
      </motion.div>
    </section>

    <section className="w-full py-20 px-6 max-w-7xl mx-auto">
      <motion.div initial="hidden" whileInView="visible" viewport={{ once: false, margin: '-40px' }} variants={stagger} className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {coreValues.map((value: any, i: any) => (<motion.div key={i} variants={fadeUp} className="magic-card p-6 flex flex-col gap-4">
          <div className="p-2.5 bg-surface-muted rounded-md w-fit border border-border">
            {value.icon}
          </div>
          <h3 className="text-lg font-semibold text-fg tracking-tight">{t(value.title)}</h3>
          <p className="text-sm text-fg-muted leading-relaxed">{t(value.desc)}</p>
        </motion.div>))}
      </motion.div>
    </section>

    <section className="w-full py-24 px-6 bg-bg-subtle border-y border-border magic-dot-bg">
      <motion.div className="max-w-4xl mx-auto text-center flex flex-col items-center" initial="hidden" whileInView="visible" viewport={{ once: false }} variants={fadeUp}>
        <h2 className="text-4xl sm:text-6xl font-semibold tracking-tight leading-[1.05] text-fg mb-6">
          {t("every day")},<br />{t("for years.")}
        </h2>
        <p className="text-lg md:text-xl text-fg-muted font-medium mb-10 leading-relaxed">
          {t("We don't build tools to impress. We build tools to perform. Reliable software creates value quietly.")}
        </p>
        <div className="flex flex-col sm:flex-row gap-4">
          <Link href="/packages" className="magic-btn-primary px-8 py-3 text-sm">
            {t("View our packages")}
          </Link>
        </div>
      </motion.div>
    </section>

    <section className="w-full py-16 px-6 max-w-7xl mx-auto border-b border-border">
      <motion.div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6" initial="hidden" whileInView="visible" viewport={{ once: false, margin: '-80px' }} variants={stagger}>
        {metrics.map((m: any, i: any) => (<motion.div key={i} variants={fadeUp} className="magic-card p-6 flex flex-col items-center text-center justify-center">
          <span className="text-4xl md:text-5xl font-semibold text-fg tracking-tight leading-none mb-2 font-mono tabular-nums">
            {m.value}
            <span className="text-primary">{m.suffix}</span>
          </span>
          <span className="text-sm font-semibold text-fg mb-1">{t(m.label)}</span>
          <span className="text-xs text-fg-subtle">{t(m.sub)}</span>
        </motion.div>))}
      </motion.div>
    </section>

    <section className="w-full py-20 px-6 bg-bg-subtle border-b border-border">
      <div className="max-w-6xl mx-auto grid md:grid-cols-[1fr_2fr] gap-16 items-start">
        <motion.div className="md:sticky md:top-24" initial="hidden" whileInView="visible" viewport={{ once: false }} variants={fadeUp}>
          <h2 className="text-3xl md:text-4xl font-semibold text-fg leading-tight mb-4 tracking-tight">
            {t("Constantly")}<br />{t("Evolving")}
          </h2>
          <p className="text-base text-fg-muted leading-relaxed">
            {t("The web moves fast, and so do we. We continuously refine our stack to ensure we are delivering the most secure, maintainable, and performant codebases possible.")}
          </p>
        </motion.div>

        <motion.div className="flex flex-col gap-0" initial="hidden" whileInView="visible" viewport={{ once: false, margin: '-80px' }} variants={stagger}>
          {timeline.map((item: any, idx: any) => (<motion.div key={idx} variants={fadeUp} className="relative pl-8 pb-12 border-l border-border last:border-transparent group">
            <div className="absolute -left-2 top-1 w-3.5 h-3.5 rounded-full bg-surface border-2 border-border group-hover:border-primary group-hover:bg-primary-soft transition-all duration-200" />
            <h3 className="text-xl font-semibold text-fg mb-2 tracking-tight">{t(item.title)}</h3>
            <p className="text-sm text-fg-muted leading-relaxed">{t(item.desc)}</p>
          </motion.div>))}
        </motion.div>
      </div>
    </section>

    <section className="w-full py-20 px-6 max-w-7xl mx-auto border-b border-border">
      <motion.div initial="hidden" whileInView="visible" viewport={{ once: false }} variants={stagger} className="text-center mb-12">
        <motion.span variants={fadeUp} className="magic-pill magic-pill-primary uppercase tracking-wider mb-3">{t("Continuous Lifecycle")}</motion.span>
        <motion.h3 variants={fadeUp} className="text-3xl font-semibold tracking-tight text-fg">{t("Post-Launch Web Management")}</motion.h3>
      </motion.div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {managementPillars.map((pillar: any, index: any) => (<motion.div key={index} initial="hidden" whileInView="visible" viewport={{ once: false }} variants={fadeUp} className="magic-card p-6 space-y-2">
          <div className="flex items-center gap-2 font-semibold text-fg text-base">
            {pillar.icon}
            <span>{t(pillar.title)}</span>
          </div>
          <p className="text-fg-muted text-xs sm:text-sm leading-relaxed pl-7">{t(pillar.desc)}</p>
        </motion.div>))}
      </div>
    </section>

    <section className="w-full py-24 px-6 max-w-5xl mx-auto">
      <motion.div initial="hidden" whileInView="visible" viewport={{ once: false }} variants={fadeUp} className="text-center">
        <h2 className="text-2xl md:text-4xl font-semibold leading-tight text-fg mb-6 tracking-tight">
          {t("We believe growth happens through real work. People here learn by building, experimenting, failing, and improving.")}
        </h2>
        <p className="text-base sm:text-lg text-fg-muted mx-auto leading-relaxed">
          {t("We support learning through mentorship, knowledge sharing, and giving people ownership early. Growth is not a ladder. It's a journey.")}
        </p>
      </motion.div>
    </section>
  </div>);
};
export default AboutPage;
