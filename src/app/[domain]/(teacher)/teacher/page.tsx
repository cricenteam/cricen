'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import useTranslation from 'next-translate/useTranslation';
import { FiDownload } from 'react-icons/fi';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import DashboardCalendar from 'src/component/website/dashboard/DashboardCalendar';
import DocumentTemplateRenderer from 'src/component/templates/DocumentTemplateRenderer';
import { exportElementAsPdf } from 'src/lib/export/documentExporter';

export default function TeacherHomePage() {
  const { t } = useTranslation('common');
  const { website, getApiEndpoint, tenantUrl } = useTenantWebsite();
  const [profile, setProfile] = useState<any>(null);
  const [card, setCard] = useState<any>(null);
  const [template, setTemplate] = useState<any>(null);
  const [nextClass, setNextClass] = useState<any>(null);
  const [nextExam, setNextExam] = useState<any>(null);
  const [calendarEvents, setCalendarEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const cardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      try {
        const [dashRes, idRes] = await Promise.all([
          fetch(getApiEndpoint('teacher/dashboard')).catch(() => null),
          fetch(getApiEndpoint('teacher/id-card')).catch(() => null),
        ]);
        if (mounted && dashRes && dashRes.ok) {
          const data = await dashRes.json();
          setNextClass(data.nextClass || data.payload?.nextClass || null);
          setNextExam(data.nextExam || data.payload?.nextExam || null);
          setCalendarEvents(data.calendarEvents || data.payload?.calendarEvents || []);
        }
        if (mounted && idRes && idRes.ok) {
          const idData = await idRes.json();
          const p = idData.payload || idData;
          setProfile(p.teacher || null);
          setCard(p.card || null);
          setTemplate(p.template || null);
        }
      } catch (err) {
        console.error('Error loading teacher home:', err);
      } finally {
        if (mounted) setLoading(false);
      }
    };
    load();
    return () => {
      mounted = false;
    };
  }, [getApiEndpoint]);

  if (loading) {
    return (
      <div className="w-full py-20 flex justify-center items-center">
        <div className="loader loader-md" />
      </div>
    );
  }

  const cardNumber = card?.card_number || card?.id_card_no || `FAC-${profile?.id || '001'}`;
  const validUpto = card?.valid_upto || (card?.expiry_date ? new Date(card.expiry_date).toLocaleDateString('en-GB') : 'Dec 2027');
  const cardReplacements: Record<string, any> = {
    '{{teacher_name}}': profile?.name || 'Faculty Member',
    '{{designation}}': profile?.designation || profile?.designation_title || 'Teacher',
    '{{department}}': profile?.department_name || 'Academic Faculty',
    '{{employee_id}}': `EMP-T-${profile?.id || '001'}`,
    '{{teacher_id}}': `FAC-${profile?.id || '001'}`,
    '{{card_number}}': cardNumber,
    '{{blood_group}}': profile?.blood_group || 'N/A',
    '{{phone}}': profile?.phone || profile?.number || '',
    '{{emergency_contact}}': profile?.emergency_contact || profile?.phone || '',
    '{{email}}': profile?.email || '',
    '{{joining_date}}': profile?.joining_date ? new Date(profile.joining_date).toLocaleDateString('en-GB') : 'Active',
    '{{valid_upto}}': validUpto,
    '{{teacher_photo}}': profile?.photo_url || '/default-avatar.png',
    '{{institution_name}}': website?.name || 'Educational Institution',
    '{{institution_logo}}': website?.logo_url || website?.logo || '/school-logo.png',
    '{{institution_address}}': website?.address || 'Main Campus',
    '{{signatory_title}}': 'Principal',
  };

  const handleDownloadPdf = async () => {
    if (!cardRef.current) return;
    setIsExporting(true);
    toast.loading('Downloading Teacher ID Card PDF...', { id: 'teacher-card-pdf' });
    try {
      await exportElementAsPdf(
        cardRef.current,
        `Teacher_ID_${(profile?.name || 'Teacher').replace(/\s+/g, '_')}`,
        {
          widthMm: Number(template?.dimension_width) || 85.6,
          heightMm: Number(template?.dimension_height) || 53.98,
          unit: template?.dimension_unit || 'mm',
        }
      );
      toast.success('Teacher ID Card PDF downloaded!', { id: 'teacher-card-pdf' });
    } catch {
      toast.error('Failed to download PDF.', { id: 'teacher-card-pdf' });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="w-full space-y-5">
      <DashboardCalendar
        title={t('Teacher Schedule & Live Class Calendar')}
        subtitle={t('Weekly routines, examination dates, and scheduled live sessions')}
        events={calendarEvents}
      />

      <div className="magic-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border pb-3">
          <div>
            <h2 className="text-sm font-semibold text-fg">{t('Teacher ID & Profile Card')}</h2>
            <p className="text-xs text-fg-muted">{cardNumber}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isExporting}
              className="magic-btn-primary text-xs py-1.5 px-3 cursor-pointer disabled:opacity-50"
            >
              <FiDownload /> {t('Download PDF')}
            </button>
            <Link href={tenantUrl('/teacher/id-card')} className="magic-btn-secondary text-xs py-1.5 px-3">
              {t('Full View')}
            </Link>
          </div>
        </div>

        <div className="flex justify-center p-3 bg-bg-subtle rounded border border-border overflow-x-auto">
          <div ref={cardRef} className="bg-light text-dark rounded overflow-hidden border border-border">
            {template ? (
              <DocumentTemplateRenderer template={template} side="front" replacements={cardReplacements} />
            ) : (
              <div className="p-4 flex items-center gap-4 min-w-[320px] min-h-[202px]">
                <img
                  src={profile?.photo_url || '/default-avatar.png'}
                  alt={profile?.name || 'Teacher'}
                  className="w-16 h-16 rounded-md object-cover border border-border shrink-0"
                />
                <div className="text-xs space-y-1">
                  <div className="font-bold text-sm">{profile?.name || 'Teacher Name'}</div>
                  <div className="text-slate-600">{cardReplacements['{{designation}}']}</div>
                  <div className="font-mono text-[11px]">{cardNumber}</div>
                  <div className="text-[11px] text-slate-600">{profile?.email}</div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="magic-card p-4 space-y-2">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">
              {t('Next Scheduled Class')}
            </span>
            <Link href={tenantUrl('/teacher/schedule')} className="text-xs font-medium text-primary hover:underline">
              {t('View Timetable')}
            </Link>
          </div>
          {nextClass ? (
            <div className="space-y-1">
              <p className="text-sm font-semibold text-fg">{nextClass.subject_name}</p>
              <p className="text-xs text-fg-muted">
                {[nextClass.class_name, nextClass.section_name, nextClass.room_number].filter(Boolean).join(' • ')}
              </p>
              <p className="text-xs font-mono text-primary tabular-nums">
                {nextClass.day_name} • {nextClass.start_time} - {nextClass.end_time}
              </p>
            </div>
          ) : (
            <p className="text-xs text-fg-subtle py-2">{t('No upcoming routine slot assigned today.')}</p>
          )}
        </div>

        <div className="magic-card p-4 space-y-2">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">
              {t('Upcoming Examination')}
            </span>
            <Link href={tenantUrl('/teacher/marks')} className="text-xs font-medium text-primary hover:underline">
              {t('Marks Desk')}
            </Link>
          </div>
          {nextExam ? (
            <div className="space-y-1">
              <p className="text-sm font-semibold text-fg">{nextExam.name}</p>
              <p className="text-xs text-fg-muted">
                {nextExam.term || 'Assessment'}
                {nextExam.class_name ? ` • ${nextExam.class_name}` : ''}
              </p>
              <p className="text-xs font-mono text-secondary tabular-nums">
                {nextExam.start_date ? new Date(nextExam.start_date).toLocaleDateString('en-GB') : 'TBA'}
              </p>
            </div>
          ) : (
            <p className="text-xs text-fg-subtle py-2">{t('No upcoming examination scheduled.')}</p>
          )}
        </div>
      </div>
    </div>
  );
}
