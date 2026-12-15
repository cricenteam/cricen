'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import axios from 'axios';
import { toast } from 'react-hot-toast';
import { FiCalendar, FiMapPin, FiClock, FiStar, FiUsers, FiArrowRight } from 'react-icons/fi';
import { motion } from 'framer-motion';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import { useThemeCardStyle } from 'src/component/themes/TenantThemeContext';
import { useStoredThemeCard } from 'src/component/themes/cardBridge';
import useTranslation from 'next-translate/useTranslation';
const EventCard = ({ event, href, className = '', onInterestChange }: any) => {
  const { t } = useTranslation('common');
    const { tenantUrl, getApiEndpoint } = useTenantWebsite();
    const themeCard = useThemeCardStyle();
    const storedCard = useStoredThemeCard('event', event, href || (event ? `/events/${event.slug || event.id}` : undefined), className);
    const [isInterested, setIsInterested] = useState<any>(Boolean(event?.is_interested));
    const [interestedCount, setInterestedCount] = useState<any>(parseInt(event?.interested_count, 10) || 0);
    const [interestLoading, setInterestLoading] = useState<any>(false);
    if (!event)
        return null;
    if (storedCard)
        return <>{storedCard}</>;
    const { id, slug, title, description, event_date, location, image, is_applicable } = event;
    const parseDate = (d: any) => {
        if (!d)
            return null;
        let date = new Date(d);
        if (isNaN(date.getTime()) && typeof d === 'string') {
            date = new Date(d.replace(' ', 'T'));
        }
        return isNaN(date.getTime()) ? null : date;
    };
    const dateObj = parseDate(event_date);
    const day = dateObj ? dateObj.toLocaleDateString('en-US', { day: 'numeric', timeZone: 'UTC' }) : '';
    const month = dateObj ? dateObj.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' }).toUpperCase() : '';
    const year = dateObj ? dateObj.toLocaleDateString('en-US', { year: 'numeric', timeZone: 'UTC' }) : '';
    const time = dateObj
        ? dateObj.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'UTC' })
        : '';
    const targetHref = tenantUrl(href || `/events/${slug || id}`);
    const handleInterestToggle = async (e: any) => {
        e.preventDefault();
        e.stopPropagation();
        if (interestLoading)
            return;
        setInterestLoading(true);
        try {
            const res = await axios.post(getApiEndpoint('events'), {
                event_id: id,
                action: isInterested ? 'uninterest' : 'interest',
            });
            if (res.data?.success) {
                const nextInterested = Boolean(res.data.is_interested);
                const nextCount = parseInt(res.data.interested_count, 10) || 0;
                setIsInterested(nextInterested);
                setInterestedCount(nextCount);
                toast.success(res.data.message || (nextInterested ? 'Marked as interested!' : 'Interest removed.'));
                if (onInterestChange) {
                    onInterestChange(id, nextInterested, nextCount);
                }
            }
        }
        catch (err: any) {
            if (err.response?.status === 401 || err.response?.data?.requireAuth) {
                toast.error('Please login to your student account to mark your interest.', {
                    icon: '🎓',
                    duration: 4000,
                });
            }
            else {
                toast.error(err.response?.data?.error || err.response?.data?.message || 'Failed to update interest.');
            }
        }
        finally {
            setInterestLoading(false);
        }
    };
    return (<motion.div whileHover={{ y: -5, transition: { duration: 0.25 } }} style={themeCard.cardStyle} className={`group bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs hover:shadow-xl hover:shadow-primary/5 hover:border-primary/40 transition-colors duration-200 flex flex-col overflow-hidden h-full ${themeCard.cardClassName} ${className}`}>
      <Link href={targetHref} className="relative w-full aspect-[16/9] bg-gradient-to-br from-slate-100 via-slate-50 to-primary/5 dark:from-slate-800 dark:via-slate-850 dark:to-slate-900 overflow-hidden block">
        {image ? (<Image src={image} alt={title} width={600} height={340} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" unoptimized={image.startsWith('http')}/>) : (<div className="w-full h-full flex flex-col items-center justify-center text-slate-400 bg-slate-100 dark:bg-slate-800/80">
            <FiCalendar className="text-4xl text-primary/40 mb-1"/>
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{t("Campus Event")}</span>
          </div>)}

        {dateObj && (<div className="absolute top-3 left-3 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-xl p-2 shadow-md border border-slate-200/60 dark:border-slate-700/60 flex flex-col items-center justify-center min-w-[50px] leading-tight">
            <span className="text-[10px] font-bold tracking-wider text-primary">{month}</span>
            <span className="text-lg font-bold text-slate-900 dark:text-white">{day}</span>
          </div>)}

        <div className="absolute top-3 right-3 flex items-center gap-1.5">
          {is_applicable ? (<span className="bg-primary/90 backdrop-blur-xs text-white text-[10px] font-bold px-2.5 py-1 rounded-full shadow-xs">
              {t("Open for RSVP")}</span>) : (<span className="bg-slate-900/80 backdrop-blur-xs text-slate-200 text-[10px] font-medium px-2 py-0.5 rounded-full border border-white/20">
              {t("Info Only")}</span>)}
        </div>
      </Link>

      <div className="p-4 sm:p-5 flex flex-col justify-between flex-1 gap-3">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 font-medium">
            {time && (<span className="flex items-center gap-1">
                <FiClock className="text-primary text-xs"/>
                <span>{time}</span>
              </span>)}
            {location && (<span className="flex items-center gap-1 truncate max-w-[180px]">
                <FiMapPin className="text-primary text-xs shrink-0"/>
                <span className="truncate">{location}</span>
              </span>)}
          </div>

          <Link href={targetHref} className="block group-hover:text-primary transition-colors">
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-snug line-clamp-2">
              {title}
            </h3>
          </Link>

          {description && (<p className="text-xs text-slate-600 dark:text-slate-400 font-normal line-clamp-2 leading-relaxed">
              {description}
            </p>)}
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2 mt-auto">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
            <span className="flex items-center justify-center w-6 h-6 rounded-full bg-secondary/10 text-secondary text-xs">
              <FiStar className={isInterested ? 'fill-current' : ''}/>
            </span>
            <span className="text-[11px] sm:text-xs font-bold text-slate-800 dark:text-slate-200">
              {interestedCount} <span className="font-normal text-slate-500 dark:text-slate-400">{t("interested")}</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button type="button" onClick={handleInterestToggle} disabled={interestLoading} title={isInterested ? 'Remove from interested' : 'Click to show student interest'} className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold transition-all duration-200 cursor-pointer ${isInterested
            ? 'bg-secondary/15 text-secondary border border-secondary/30 shadow-xs'
            : 'bg-slate-100 dark:bg-slate-800 hover:bg-primary/10 hover:text-primary text-slate-600 dark:text-slate-300 border border-transparent'} disabled:opacity-50`}>
              <FiStar className={`text-xs ${isInterested ? 'fill-current' : ''}`}/>
              <span>{isInterested ? 'Interested' : 'Interest'}</span>
            </button>

            <Link href={targetHref} className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-primary hover:text-white dark:hover:bg-primary dark:hover:text-white text-slate-500 dark:text-slate-400 transition-colors" title="View full event details">
              <FiArrowRight className="text-xs"/>
            </Link>
          </div>
        </div>
      </div>
    </motion.div>);
};
export default EventCard;
