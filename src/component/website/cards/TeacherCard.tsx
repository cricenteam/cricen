'use client';
import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'framer-motion';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import { useThemeCardStyle } from 'src/component/themes/TenantThemeContext';
import { useStoredThemeCard } from 'src/component/themes/cardBridge';
import { sanitizeSafeUrl } from 'src/lib/themes/validation';
const TeacherCard = ({ teacher, className = '' }: any) => {
    const { tenantUrl } = useTenantWebsite();
    const themeCard = useThemeCardStyle();
    const storedCard = useStoredThemeCard('teacher', teacher, teacher ? `/teachers/${teacher.username || teacher.id}` : undefined, className);
    if (!teacher)
        return null;
    if (storedCard)
        return <>{storedCard}</>;
    const targetUrl = tenantUrl(`/teachers/${teacher.username || teacher.id}`);
    const rawImg = teacher.image || teacher.photo_url || '';
    const imageSrc = rawImg ? sanitizeSafeUrl(rawImg, '', { allowDataImage: true }) : null;
    const designationText = teacher.designation || teacher.designation_title || 'Faculty Member';
    return (<motion.div whileHover={{ y: -5, transition: { duration: 0.2 } }} className="h-full">
      <Link href={targetUrl} style={themeCard.cardStyle} className={`group bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs hover:shadow-lg hover:shadow-primary/5 hover:border-primary/40 transition-colors duration-200 flex flex-col overflow-hidden h-full ${themeCard.cardClassName} ${className}`}>
      <div className="w-full aspect-square bg-slate-100 dark:bg-slate-800 relative overflow-hidden flex items-center justify-center">
        {imageSrc ? (<Image src={imageSrc} alt={teacher.name} width={400} height={400} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" unoptimized={imageSrc.startsWith('http')}/>) : (<div className="w-16 h-16 rounded-full bg-primary/10 text-primary border border-primary/20 text-base font-semibold flex items-center justify-center">
            {teacher.name?.charAt(0) || 'F'}
          </div>)}
      </div>

      <div className="p-3.5 flex flex-col gap-1.5 text-center items-center">
        <h4 className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate w-full group-hover:text-primary transition-colors">
          {teacher.name}
        </h4>
        <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full border bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 uppercase tracking-wider truncate max-w-full">
          {designationText}
        </span>
      </div>
      </Link>
    </motion.div>);
};
export default TeacherCard;
