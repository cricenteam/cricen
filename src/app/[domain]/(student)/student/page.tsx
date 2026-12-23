'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import useTranslation from 'next-translate/useTranslation';
import { FiDownload } from 'react-icons/fi';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import DashboardCalendar from 'src/component/website/dashboard/DashboardCalendar';
import DocumentTemplateRenderer from 'src/component/templates/DocumentTemplateRenderer';
import { exportElementAsPdf } from 'src/lib/export/documentExporter';
import { studentFetch } from './api';

export default function StudentHomePage() {
  const { t } = useTranslation('common');
  const { website, tenantUrl } = useTenantWebsite();
  const [profile, setProfile] = useState<any>(null);
  const [idCard, setIdCard] = useState<any>(null);
  const [template, setTemplate] = useState<any>(null);
  const [todayRoutine, setTodayRoutine] = useState<any[]>([]);
  const [upcomingEvents, setUpcomingEvents] = useState<any[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const cardRef = useRef<HTMLDivElement | null>(null);

  const { getApiEndpoint } = useTenantWebsite();

  useEffect(() => {
    let isMounted = true;
    const load = async () => {
      try {
        const [dashRes, cardRes] = await Promise.allSettled([
          studentFetch(getApiEndpoint, 'student/dashboard'),
          studentFetch(getApiEndpoint, 'student/id-card'),
        ]);
        if (isMounted && dashRes.status === 'fulfilled' && dashRes.value.ok) {
          const dashData = await dashRes.value.json();
          const payload = dashData.payload || dashData.paylod || dashData;
          setTodayRoutine(payload?.todayRoutine || dashData?.todayRoutine || []);
          setUpcomingEvents(payload?.upcomingEvents || dashData?.upcomingEvents || []);
          setCalendarEvents(payload?.calendarEvents || dashData?.calendarEvents || []);
          if (payload?.student || dashData?.student) {
            setProfile(payload?.student || dashData?.student);
          }
        }
        if (isMounted && cardRes.status === 'fulfilled' && cardRes.value.ok) {
          const cardData = await cardRes.value.json();
          const cp = cardData.payload || cardData;
          if (cp?.student) setProfile((prev: any) => ({ ...prev, ...cp.student }));
          setIdCard(cp?.idCard || cp?.card || null);
          setTemplate(cp?.template || null);
        }
      } catch (err) {
        console.error('Error loading student home:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    load();
    return () => {
      isMounted = false;
    };
  }, [getApiEndpoint]);

  if (loading) {
    return <TenantLoader fullScreen={false} />;
  }

  const cardNumber = idCard?.id_card_no || idCard?.card_number || `ID-${profile?.registration_number || profile?.registration_no || profile?.id || 'STUDENT'}`;
  const validUpto = idCard?.expiry_date ? new Date(idCard.expiry_date).toLocaleDateString('en-GB') : '31/12/2027';
  const cardReplacements: Record<string, any> = {
    '{{student_name}}': profile?.name || 'Student Name',
    '{{registration_no}}': profile?.registration_number || profile?.registration_no || profile?.student_unique_id || 'REG-0001',
    '{{roll_no}}': profile?.roll || profile?.roll_no || '01',
    '{{student_unique_id}}': profile?.student_unique_id || profile?.registration_no || 'STU-0001',
    '{{department_name}}': profile?.department_name || '',
    '{{class_name}}': profile?.class_name || 'Class',
    '{{section_name}}': profile?.section_name || 'Sec A',
    '{{session_name}}': profile?.session_name || '2026-2027',
    '{{blood_group}}': profile?.blood_group || 'O+',
    '{{student_photo}}': profile?.photo_url || profile?.image || '/default-avatar.png',
    '{{card_number}}': cardNumber,
    '{{issue_date}}': idCard?.issue_date ? new Date(idCard.issue_date).toLocaleDateString('en-GB') : 'Active',
    '{{valid_upto}}': validUpto,
    '{{emergency_contact}}': profile?.emergency_phone || profile?.number || website?.phone || '',
    '{{institution_name}}': website?.name || 'Educational Institution',
    '{{institution_logo}}': website?.logo_url || website?.logo || '/school-logo.png',
    '{{institution_address}}': website?.address || 'Main Campus',
    '{{institution_phone}}': website?.phone || '',
  };

  const handleDownloadPdf = async () => {
    if (!cardRef.current) return;
    setIsExporting(true);
    toast.loading('Downloading Student ID Card PDF...', { id: 'student-home-pdf' });
    try {
      await exportElementAsPdf(
        cardRef.current,
        `Student_ID_${profile?.registration_number || profile?.registration_no || 'card'}`,
        {
          widthMm: Number(template?.dimension_width) || 53.98,
          heightMm: Number(template?.dimension_height) || 85.6,
          unit: template?.dimension_unit || 'mm',
        }
      );
      toast.success('Student ID Card PDF downloaded!', { id: 'student-home-pdf' });
    } catch {
      toast.error('Failed to download PDF.', { id: 'student-home-pdf' });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="w-full space-y-5">
      <DashboardCalendar
        title={t('Student Academic Calendar')}
        subtitle={t('Daily classes, published exams, and campus events')}
        events={calendarEvents}
      />

      <div className="magic-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border pb-3">
          <div>
            <h2 className="text-sm font-semibold text-fg">{t('Student ID & Profile Card')}</h2>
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
            <Link href={tenantUrl('/student/id-card')} className="magic-btn-secondary text-xs py-1.5 px-3">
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
                  alt={profile?.name || 'Student'}
                  className="w-16 h-16 rounded-md object-cover border border-border shrink-0"
                />
                <div className="text-xs space-y-1">
                  <div className="font-bold text-sm">{profile?.name || 'Student Name'}</div>
                  <div className="text-slate-600">
                    {profile?.class_name || 'Student'} {profile?.section_name ? `(${profile.section_name})` : ''}
                  </div>
                  <div className="font-mono text-[11px]">{cardNumber}</div>
                  <div className="text-[11px] text-slate-600">Roll: {profile?.roll_no || profile?.roll || 'N/A'}</div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="magic-card p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-border">
            <div>
              <h2 className="text-sm font-semibold text-fg tracking-tight">{t('Class Routine')}</h2>
              <p className="text-xs text-fg-subtle">
                {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
              </p>
            </div>
            <Link href={tenantUrl('/student/routine')} className="text-xs font-medium text-primary hover:underline">
              {t('Full Routine')}
            </Link>
          </div>

          {todayRoutine.length === 0 ? (
            <div className="py-6 text-center text-xs text-fg-subtle border border-dashed border-border rounded-lg">
              {t('No classes scheduled for today.')}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-border text-fg-muted bg-surface-muted">
                    <th className="py-2 px-3 font-medium">{t('Time')}</th>
                    <th className="py-2 px-3 font-medium">{t('Subject')}</th>
                    <th className="py-2 px-3 font-medium">{t('Teacher')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {todayRoutine.map((slot: any, idx: number) => (
                    <tr key={idx} className="hover:bg-surface-hover/50">
                      <td className="py-2 px-3 font-mono tabular-nums text-fg-muted whitespace-nowrap">
                        {slot.start_time} - {slot.end_time}
                      </td>
                      <td className="py-2 px-3 font-medium text-fg">{slot.subject_name}</td>
                      <td className="py-2 px-3 text-fg-muted">{slot.teacher_name || 'Faculty Member'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="magic-card p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-border">
            <div>
              <h2 className="text-sm font-semibold text-fg tracking-tight">{t('Upcoming Events')}</h2>
              <p className="text-xs text-fg-subtle">{t('Campus activities and institutional gatherings')}</p>
            </div>
            <Link href={tenantUrl('/events')} className="text-xs font-medium text-primary hover:underline">
              {t('All Events')}
            </Link>
          </div>

          {upcomingEvents.length === 0 ? (
            <p className="text-xs text-fg-subtle py-6 text-center">{t('No upcoming campus events listed.')}</p>
          ) : (
            <div className="space-y-2.5">
              {upcomingEvents.map((ev: any) => (
                <div key={ev.id} className="p-3 rounded-lg border border-border bg-surface-muted/40 space-y-1">
                  <div className="text-xs font-semibold text-fg truncate">{ev.title}</div>
                  <div className="text-[11px] font-mono text-fg-subtle tabular-nums">
                    {ev.event_date ? new Date(ev.event_date).toLocaleDateString('en-GB') : 'TBA'}
                    {ev.location ? ` • ${ev.location}` : ''}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
