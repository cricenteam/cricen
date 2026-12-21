'use client';
import React, { useState, useEffect, useContext } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import { SCHOOL_NAME } from 'src/lib/database/secret';
import useTranslation from 'next-translate/useTranslation';
const Hero = () => {
  const { t } = useTranslation('common');
    const { website, websiteSettings, tenantUrl, getApiEndpoint } = useContext<any>(TenantWebsiteContext);
    const [stats, setStats] = useState<any>({
        totalStudents: 0,
        totalTeachers: 0,
        totalClasses: 0,
    });
    const schoolName = website?.name || websiteSettings?.school_name || SCHOOL_NAME;
    const eiin = website?.eiin_number || websiteSettings?.eiin || null;
    const institutionType = website?.institution_type || 'Educational Institution';
    const motto = websiteSettings?.motto ||
        'Dedicated to academic excellence, leadership development, and character building.';
    useEffect(() => {
        const fetchStats = async () => {
            try {
                const statsRes = await fetch(getApiEndpoint('home/stats'));
                if (statsRes.ok) {
                    const statsData = await statsRes.json();
                    const payload = statsData.payload || statsData.paylod;
                    if (statsData.success && payload) {
                        setStats({
                            totalStudents: payload.totalStudents || 0,
                            totalTeachers: payload.totalTeachers || 0,
                            totalClasses: payload.totalClasses || 0,
                        });
                    }
                }
            }
            catch (err: any) {
                console.error('Error fetching public stats in Hero:', err);
            }
        };
        fetchStats();
    }, [getApiEndpoint]);
    return (<section className="w-full bg-bg-subtle bg-surface border-b border-border transition-colors relative overflow-hidden">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }} className="w-full px-4 sm:px-6 lg:px-8 py-16 sm:py-20 lg:py-24 flex flex-col items-center text-center space-y-6 max-w-6xl mx-auto">
        
        <motion.span initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.1 }} className="text-xs uppercase tracking-[0.25em] font-semibold text-primary block">
          {institutionType}
        </motion.span>

        <motion.h1 initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.2 }} className="text-3xl sm:text-5xl lg:text-6xl font-semibold text-fg tracking-tight max-w-4xl leading-[1.1]">
          {schoolName}
        </motion.h1>

        <motion.p initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.3 }} className="text-xs sm:text-sm text-fg-muted text-fg-subtle max-w-2xl leading-relaxed font-normal">
          {motto}
        </motion.p>

        <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.4 }} className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <motion.div whileHover={{ scale: 1.03, y: -2 }} whileTap={{ scale: 0.98 }}>
            <Link href={tenantUrl('/admission/apply')} className="inline-flex items-center justify-center bg-primary hover:bg-primary-dark text-light font-semibold px-6 py-3 rounded-xl shadow-primary/20 transition-all duration-300 text-xs sm:text-sm cursor-pointer">
              {t("Apply for Admission")}</Link>
          </motion.div>
          <motion.div whileHover={{ scale: 1.03, y: -2 }} whileTap={{ scale: 0.98 }}>
            <Link href={tenantUrl('/auth/student')} className="inline-flex items-center justify-center border border-border hover:border-primary text-fg hover:text-primary font-semibold px-6 py-3 rounded-xl transition-all duration-300 text-xs sm:text-sm cursor-pointer">
              {t("Student Portal")}</Link>
          </motion.div>
          <motion.div whileHover={{ scale: 1.03, y: -2 }} whileTap={{ scale: 0.98 }}>
            <Link href={tenantUrl('/notices')} className="inline-flex items-center justify-center border border-border hover:border-primary text-fg hover:text-primary font-semibold px-6 py-3 rounded-xl transition-all duration-300 text-xs sm:text-sm cursor-pointer">
              {t("Notice Board")}</Link>
          </motion.div>
        </motion.div>

        <div className="w-full max-w-4xl pt-10 sm:pt-12 border-t border-border grid grid-cols-1 sm:grid-cols-3 gap-4">
          <motion.div whileHover={{ y: -4, transition: { duration: 0.2 } }} className="bg-surface border border-border rounded-2xl p-5 text-center space-y-1.5 hover:shadow-primary/5 hover:border-primary/40 transition-all duration-300">
            <span className="text-xs uppercase tracking-[0.25em] font-semibold text-primary block">
              {t("Enrolled Students")}</span>
            <p className="font-mono text-2xl sm:text-3xl font-semibold text-fg">
              {stats.totalStudents ? stats.totalStudents.toLocaleString() : '0'}
            </p>
            <span className="text-[11px] text-fg-subtle block">
              {t("Active Academic Cohort")}</span>
          </motion.div>

          <motion.div whileHover={{ y: -4, transition: { duration: 0.2 } }} className="bg-surface border border-border rounded-2xl p-5 text-center space-y-1.5 hover:shadow-primary/5 hover:border-primary/40 transition-all duration-300">
            <span className="text-xs uppercase tracking-[0.25em] font-semibold text-primary block">
              {t("Faculty Members")}</span>
            <p className="font-mono text-2xl sm:text-3xl font-semibold text-fg">
              {stats.totalTeachers ? stats.totalTeachers.toLocaleString() : '0'}
            </p>
            <span className="text-[11px] text-fg-subtle block">
              {t("Dedicated Instructors")}</span>
          </motion.div>

          <motion.div whileHover={{ y: -4, transition: { duration: 0.2 } }} className="bg-surface border border-border rounded-2xl p-5 text-center space-y-1.5 hover:shadow-primary/5 hover:border-primary/40 transition-all duration-300">
            <span className="text-xs uppercase tracking-[0.25em] font-semibold text-primary block">
              {t("Class Programs")}</span>
            <p className="font-mono text-2xl sm:text-3xl font-semibold text-fg">
              {stats.totalClasses ? stats.totalClasses.toLocaleString() : '0'}
            </p>
            <span className="text-[11px] text-fg-subtle block">
              {t("Academic Curriculums")}</span>
          </motion.div>
        </div>
      </motion.div>
    </section>);
};
export default Hero;
