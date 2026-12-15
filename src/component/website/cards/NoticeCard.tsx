'use client';
import React, { useContext } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { FiEye, FiDownload, FiCalendar, FiFileText, FiPaperclip } from 'react-icons/fi';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import { useThemeCardStyle } from 'src/component/themes/TenantThemeContext';
import { useStoredThemeCard } from 'src/component/themes/cardBridge';
import { getDriveDetails, triggerDriveDownload } from 'src/lib/utils/drive';
import useTranslation from 'next-translate/useTranslation';
const formatBytes = (bytes: any) => {
    if (!bytes || bytes === 0)
        return '';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
};
const NoticeCard = ({ notice, className = '' }: any) => {
  const { t } = useTranslation('common');
    const { tenantUrl } = useContext<any>(TenantWebsiteContext) || {};
    const themeCard = useThemeCardStyle();
    const storedCard = useStoredThemeCard('notice', notice, notice ? `/notices/${notice.slug || notice.id}` : undefined, className);
    if (!notice)
        return null;
    if (storedCard)
        return <>{storedCard}</>;
    const { id, title, slug, pdf_url, file_size, drive_url, link, description, is_pinned, created_at, published_date, expiry_date, target_audience, } = notice;
    const effectivePdfUrl = pdf_url || '';
    const effectiveDriveUrl = drive_url || link || '';
    const hasFile = Boolean(effectivePdfUrl || effectiveDriveUrl);
    const isCloudinaryPdf = Boolean(effectivePdfUrl);
    const effectiveSlug = slug || id;
    const noticeUrl = tenantUrl ? tenantUrl(`/notices/${effectiveSlug}`) : `/notices/${effectiveSlug}`;
    const dateValue = published_date || created_at;
    const noticeDate = dateValue ? new Date(dateValue) : null;
    let downloadUrl = '';
    if (isCloudinaryPdf) {
        downloadUrl = effectivePdfUrl.includes('cloudinary.com') && effectivePdfUrl.includes('/upload/') && !effectivePdfUrl.includes('/raw/upload/')
            ? effectivePdfUrl.replace('/upload/', '/upload/fl_attachment/')
            : effectivePdfUrl;
    }
    else if (effectiveDriveUrl) {
        const driveDetails = getDriveDetails(effectiveDriveUrl);
        downloadUrl = driveDetails?.downloadUrl || effectiveDriveUrl;
    }
    const cleanSnippet = description
        ? description.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
        : '';
    const handleDownloadClick = (e: any) => {
        if (!isCloudinaryPdf && effectiveDriveUrl) {
            e.stopPropagation();
            triggerDriveDownload(effectiveDriveUrl, `${effectiveSlug}.pdf`);
        }
    };
    return (<motion.div whileHover={{ y: -2, transition: { duration: 0.2 } }} style={themeCard.cardStyle} className={`group relative bg-white/90 dark:bg-slate-900/90 backdrop-blur-xs rounded-2xl border transition-all duration-200 p-4 sm:p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4 shadow-xs hover:shadow-md hover:border-primary/40 ${is_pinned
            ? 'border-primary/40 bg-primary/5 dark:bg-primary/10'
            : 'border-slate-200/80 dark:border-slate-800/80'} ${themeCard.cardClassName} ${themeCard.paddingClassName} ${className}`}>
      <div className="flex items-start gap-3.5 min-w-0 flex-1">
        <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0 mt-0.5 group-hover:scale-105 transition-transform">
          {isCloudinaryPdf ? <FiPaperclip className="w-5 h-5"/> : <FiFileText className="w-5 h-5"/>}
        </div>

        <div className="flex flex-col gap-1 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {is_pinned && (<span className="text-[10px] font-bold px-2 py-0.5 rounded-full border bg-primary/10 text-primary-dark dark:text-primary-light border-primary/30 uppercase tracking-wider shrink-0">
                {t("Pinned")}</span>)}
            {target_audience && target_audience !== 'All' && (<span className="text-[10px] font-medium px-2 py-0.5 rounded-full border bg-secondary/10 text-secondary-dark dark:text-secondary-light border-secondary/25 shrink-0">
                {t("For")}{' '}{target_audience}
              </span>)}
            {isCloudinaryPdf && (<span className="text-[10px] font-semibold px-2 py-0.5 rounded-full border bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700 shrink-0 flex items-center gap-1">
                <span>{t("PDF")}</span>
                {file_size > 0 && <span className="opacity-80">({formatBytes(file_size)})</span>}
              </span>)}
            {expiry_date && (<span className="text-[10px] text-slate-400 shrink-0">
                {t("Valid until")}{' '}{new Date(expiry_date).toLocaleDateString()}
              </span>)}
            {noticeDate && (<span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                <FiCalendar className="w-3 h-3 text-slate-400"/>
                {noticeDate.toLocaleDateString(undefined, {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
            })}
              </span>)}
          </div>

          <Link href={noticeUrl} className="block group/link">
            <h3 className="font-semibold text-slate-900 dark:text-white text-sm sm:text-base leading-snug group-hover/link:text-primary transition-colors">
              {title}
            </h3>
          </Link>

          {cleanSnippet && (<p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1 leading-relaxed font-light mt-0.5">
              {cleanSnippet}
            </p>)}
        </div>
      </div>

      <div className="flex items-center gap-2 self-start md:self-center shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-slate-100 dark:border-slate-800/80 w-full md:w-auto justify-end">
        <Link href={noticeUrl} className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:text-primary hover:border-primary/40 hover:bg-primary/5 dark:hover:bg-primary/10 transition-all duration-200 shadow-2xs" title="View notice briefing & document">
          <FiEye className="w-3.5 h-3.5"/>
          <span>{t("View")}</span>
        </Link>

        {hasFile ? (<a href={downloadUrl} download={notice.file_name || `${effectiveSlug}.pdf`} target="_blank" rel="noopener noreferrer" onClick={handleDownloadClick} className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-primary hover:bg-primary-dark text-white transition-all duration-200 shadow-xs hover:shadow-md hover:shadow-primary/20 shrink-0 cursor-pointer" title={isCloudinaryPdf ? 'Download Cloudinary PDF document' : 'Download document'}>
            <FiDownload className="w-3.5 h-3.5"/>
            <span>{t("Download")}</span>
          </a>) : (<button type="button" disabled className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed opacity-60" title={t("Text only — no document attached")}>
            <FiDownload className="w-3.5 h-3.5"/>
            <span>{t("Download")}</span>
          </button>)}
      </div>
    </motion.div>);
};
export default NoticeCard;
