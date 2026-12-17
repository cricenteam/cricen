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
    hidden: { opacity: 0, y: 40 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.8, ease: [0.16, 1, 0.3, 1] } },
  };
  const stagger: any = {
    hidden: {},
    visible: { transition: { staggerChildren: 0.15 } },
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
      icon: <FiCpu className="w-6 h-6 text-primary" />,
      title: 'Performance First Philosophy',
      desc: 'We write highly optimized code using Next.js Server Components. No unnecessary client-side weight, no blocking scripts—just instantaneous rendering layout speeds right out of the box.'
    },
    {
      icon: <FiDatabase className="w-6 h-6 text-secondary" />,
      title: 'Secure & Relational Architectures',
      desc: 'Our systems are built using strict database isolation. Whether applying row-level safety inside PostgreSQL or scaling schema rules, your business data views stay perfectly protected.'
    },
    {
      icon: <FiLayers className="w-6 h-6 text-primary" />,
      title: 'Clean Decoupled Infrastructures',
      desc: 'We split frontends seamlessly from backend application layers. This component-driven ecosystem ensures your internal software branches can adapt, mutate, or scale without causing regression bugs.'
    }
  ];

  const managementPillars = [
    { icon: <FiShield className="w-5 h-5 text-primary shrink-0 mt-1" />, title: 'Continuous Security Audits', desc: 'Constant code dependency checking, vulnerability tracking, and automated SSL certificate rotations.' },
    { icon: <FiSliders className="w-5 h-5 text-secondary shrink-0 mt-1" />, title: 'Query Speed Tuning', desc: 'Routine database index maintenance to prevent slowdowns as transaction logging scales upwards.' },
    { icon: <FiActivity className="w-5 h-5 text-primary shrink-0 mt-1" />, title: 'Observability Metrics', desc: 'Live memory utilization and response latency dashboards mapping exceptions in production instantly.' }
  ];
  return (<div className="text-slate-900 dark:text-slate-100 w-full antialiased pt-6">
    <section className="w-full p-4 md:p-10 lg:p-20">
      <motion.div initial="hidden" animate="visible" variants={stagger} className="w-full">
        <motion.span variants={fadeUp} className="inline-block uppercase tracking-[0.25em] text-xs font-semibold text-slate-400 dark:text-slate-500 mb-8">
          {t("About Us")}</motion.span>

        <motion.h1 variants={fadeUp} className="text-4xl sm:text-5xl lg:text-8xl font-semibold leading-[1.05] tracking-tight text-slate-900 dark:text-white mb-10">
          <>
            {t("Digital Solutions for")}<br />
            <span className="text-transparent bg-clip-text bg-linear-to-r from-slate-900 via-primary to-secondary dark:from-white dark:via-primary-light dark:to-secondary-light">
              {t("Academy Management")}
            </span>
          </>
        </motion.h1>

        <motion.p variants={fadeUp} className="text-2xl md:text-3xl font-medium leading-snug text-slate-600 dark:text-slate-300 mb-10">
          <>
            {t("We build technology that")}{' '}
            <span className="text-slate-900 dark:text-white font-semibold">{t("works, scales, and performs.")}</span>
          </>
        </motion.p>

        <motion.p variants={fadeUp} className="text-lg text-slate-500 dark:text-slate-400 leading-relaxed mb-14">
          {t("From concept to premium digital solutions — crafting fast, scalable web applications that seamlessly combine design, development, and management into one powerful ecosystem. Long-term partnerships, continuous growth.")}</motion.p>

        <motion.div variants={fadeUp} className="flex flex-col sm:flex-row gap-4">
          <Link href="/packages" className="inline-flex items-center justify-center px-8 py-4 bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-semibold rounded-full hover:bg-primary dark:hover:bg-primary dark:hover:text-white transition-all duration-300 shadow-md">
            {t("Explore Our Packages")}</Link>
          <Link href="/contact" className="inline-flex items-center justify-center px-8 py-4 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 font-semibold rounded-full hover:border-primary-light hover:text-primary hover:bg-primary/10 transition-all duration-300">
            {t("Get in Touch")}{" →"}</Link>
        </motion.div>
      </motion.div>
    </section>

    <div className="w-full h-px bg-slate-100 dark:bg-slate-800" />

    <section className="w-full py-24 px-6 mx-auto">
      <motion.div initial="hidden" whileInView="visible" viewport={{ once: false, margin: '-40px' }} variants={stagger} className="grid grid-cols-1 md:grid-cols-3 gap-12">
        {coreValues.map((value: any, i: any) => (<motion.div key={i} variants={fadeUp} className="flex flex-col gap-4">
          <div className="p-3 bg-slate-50 dark:bg-slate-800/80 rounded-xl w-fit border border-slate-100 dark:border-slate-700">
            {value.icon}
          </div>
          <h3 className="text-xl font-semibold text-slate-900 dark:text-white tracking-tight">{t(value.title)}</h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">{t(value.desc)}</p>
        </motion.div>))}
      </motion.div>
    </section>

    <div className="w-full h-px bg-slate-100 dark:bg-slate-800" />

    <section className="w-full py-32 px-6 bg-slate-900">
      <motion.div className="mx-auto text-center flex flex-col items-center" initial="hidden" whileInView="visible" viewport={{ once: false }} variants={fadeUp}>
        <h2 className="text-5xl sm:text-7xl font-semibold tracking-tighter leading-[1.05] text-white mb-8">
          {t("every day")}{","}<br />{t("for years.")}</h2>
        <p className="text-xl md:text-2xl text-slate-400 font-medium mb-14 leading-relaxed">
          {t("We don't build tools to impress. We build tools to perform. Reliable software creates value quietly.")}</p>
        <div className="flex flex-col sm:flex-row gap-4">
          <Link href="/packages" className="inline-flex items-center justify-center px-10 py-5 border border-white/20 text-white text-lg font-semibold rounded-full hover:bg-white/10 transition-colors">
            {t("View our packages")}</Link>
        </div>
      </motion.div>
    </section>

    <div className="w-full h-px bg-slate-100 dark:bg-slate-800" />

    <section className="w-full py-20 px-6">
      <div className="w-full">
        <motion.div className="flex flex-col md:flex-row items-center justify-center md:justify-between gap-10" initial="hidden" whileInView="visible" viewport={{ once: false, margin: '-80px' }} variants={stagger}>
          {metrics.map((m: any, i: any) => (<motion.div key={i} variants={fadeUp} className="flex flex-col items-center w-full justify-center">
            <span className="text-6xl md:text-8xl font-semibold text-slate-900 dark:text-white tracking-tighter leading-none mb-3">
              {m.value}
              <span className="text-primary">{m.suffix}</span>
            </span>
            <span className="text-base font-semibold text-slate-800 dark:text-slate-200 mb-1">{t(m.label)}</span>
            <span className="text-sm text-slate-400 dark:text-slate-500">{t(m.sub)}</span>
          </motion.div>))}
        </motion.div>
      </div>
    </section>

    <div className="w-full h-px bg-slate-100 dark:bg-slate-800" />



    <div className="w-full h-px bg-slate-100 dark:bg-slate-800" />

    <section className="w-full py-24 px-6 bg-slate-50 dark:bg-slate-900/40">
      <div className="mx-auto grid md:grid-cols-[1fr_2fr] gap-20 items-start">
        <motion.div className="md:sticky md:top-28" initial="hidden" whileInView="visible" viewport={{ once: false }} variants={fadeUp}>
          <h2 className="text-4xl md:text-5xl font-semibold text-slate-900 dark:text-white leading-tight mb-6">
            {t("Constantly")}{' '}<br />{t("Evolving")}</h2>
          <p className="text-lg text-slate-500 dark:text-slate-400 leading-relaxed">
            {t("The web moves fast, and so do we. We continuously refine our stack to ensure we are delivering the most secure, maintainable, and performant codebases possible.")}</p>
        </motion.div>

        <motion.div className="flex flex-col gap-0" initial="hidden" whileInView="visible" viewport={{ once: false, margin: '-80px' }} variants={stagger}>
          {timeline.map((item: any, idx: any) => (<motion.div key={idx} variants={fadeUp} className="relative pl-10 pb-14 border-l-2 border-slate-200 dark:border-slate-700 last:border-transparent group">
            <div className="absolute -left-2.25 top-1 w-4 h-4 rounded-full bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-slate-600 group-hover:border-primary group-hover:bg-primary/10 transition-all duration-300" />
            <h3 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">{t(item.title)}</h3>
            <p className="text-base text-slate-500 dark:text-slate-400 leading-relaxed">{t(item.desc)}</p>
          </motion.div>))}
        </motion.div>
      </div>
    </section>

    <div className="w-full h-px bg-slate-100 dark:bg-slate-800" />

    <section className="w-full py-24 px-6">
      <motion.div initial="hidden" whileInView="visible" viewport={{ once: false }} variants={stagger} className="text-center mb-16">
        <motion.span variants={fadeUp} className="text-xs font-semibold tracking-widest text-primary uppercase block mb-2">{t("Continuous Lifecycle")}</motion.span>
        <motion.h3 variants={fadeUp} className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">{t("Post-Launch Web Management")}</motion.h3>
      </motion.div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {managementPillars.map((pillar: any, index: any) => (<motion.div key={index} initial="hidden" whileInView="visible" viewport={{ once: false }} variants={fadeUp} className="border-t border-slate-200 dark:border-slate-800 pt-6 space-y-2">
          <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white text-base">
            {pillar.icon}
            <span>{t(pillar.title)}</span>
          </div>
          <p className="text-slate-500 dark:text-slate-400 text-xs sm:text-sm leading-relaxed pl-7">{t(pillar.desc)}</p>
        </motion.div>))}
      </div>
    </section>

    <div className="w-full h-px bg-slate-100 dark:bg-slate-800" />

    <section className="w-full py-32 px-6">
      <div className="mx-auto flex flex-col gap-24 text-center">
        <motion.div initial="hidden" whileInView="visible" viewport={{ once: false }} variants={fadeUp}>
          <h2 className="text-3xl md:text-5xl font-semibold leading-tight text-slate-900 dark:text-white mb-8">
            {t("We believe growth happens through real work. People here learn by building, experimenting, failing, and improving.")}</h2>
          <p className="text-xl text-slate-500 dark:text-slate-400 mx-auto leading-relaxed">
            {t("We support learning through mentorship, knowledge sharing, and giving people ownership early. Growth is not a ladder. It's a journey.")}</p>
        </motion.div>
      </div>
    </section>
  </div>);
};
export default AboutPage;


