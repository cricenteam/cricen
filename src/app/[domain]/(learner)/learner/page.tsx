'use client';

import React, { useEffect, useState, useContext, useRef } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { FiDownload } from 'react-icons/fi';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import DashboardCalendar from 'src/component/website/dashboard/DashboardCalendar';
import DocumentTemplateRenderer from 'src/component/templates/DocumentTemplateRenderer';
import { exportElementAsPdf } from 'src/lib/export/documentExporter';
import useTranslation from 'next-translate/useTranslation';
import { learnerFetch } from './api';

export default function LearnerDashboardPage() {
  const { t } = useTranslation('common');
  const { website, getApiEndpoint, tenantUrl } = useContext<any>(TenantWebsiteContext);
  const [loading, setLoading] = useState(true);
  const [enrollments, setEnrollments] = useState<any[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<any[]>([]);
  const [learner, setLearner] = useState<any>(null);
  const [activeCard, setActiveCard] = useState<any>(null);
  const [template, setTemplate] = useState<any>(null);
  const [isExporting, setIsExporting] = useState(false);
  const cardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        const [coursesRes, cardRes] = await Promise.all([
          learnerFetch(getApiEndpoint, 'learner/courses'),
          learnerFetch(getApiEndpoint, 'learner/card').catch(() => null),
        ]);
        const data = await coursesRes.json();
        if (!coursesRes.ok) throw new Error(data.error || 'Failed to load enrolled courses');
        setEnrollments(data.enrollments || []);
        setCalendarEvents(data.calendarEvents || []);

        if (cardRes && cardRes.ok) {
          const cardJson = await cardRes.json();
          if (cardJson.success) {
            setLearner(cardJson.learner || null);
            setActiveCard(cardJson.activeCard || null);
            setTemplate(cardJson.template || null);
          }
        }
      } catch (err: any) {
        toast.error(err.message);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [getApiEndpoint]);

  const cardNumber = activeCard?.card_number || `LC-${learner?.enrollment_uid || learner?.id || 'LEARNER'}`;
  const cardReplacements: Record<string, any> = {
    '{{learner_name}}': learner?.name || 'Course Learner',
    '{{enrollment_uid}}': learner?.enrollment_uid || 'LRN-0001',
    '{{enrollment_code}}': activeCard?.enrollment_code || 'ENR-0001',
    '{{course_title}}': activeCard?.course_title || enrollments[0]?.title || 'Course Enrollment',
    '{{course_level}}': activeCard?.course_level || 'Learner',
    '{{card_number}}': cardNumber,
    '{{issue_date}}': activeCard?.issue_date ? new Date(activeCard.issue_date).toLocaleDateString('en-GB') : 'Active',
    '{{valid_upto}}': activeCard?.valid_upto || 'Dec 2027',
    '{{learner_photo}}': learner?.photo_url || '/default-avatar.png',
    '{{email}}': learner?.email || '',
    '{{phone}}': learner?.phone || website?.phone || '',
    '{{institution_name}}': website?.name || 'Course Academy',
    '{{institution_logo}}': website?.logo_url || website?.logo || '/school-logo.png',
    '{{institution_address}}': website?.address || 'Main Campus',
    '{{signatory_title}}': 'Course Director',
  };

  const handleDownloadPdf = async () => {
    if (!cardRef.current) return;
    setIsExporting(true);
    toast.loading('Downloading Learner Card PDF...', { id: 'learner-home-pdf' });
    try {
      await exportElementAsPdf(
        cardRef.current,
        `Learner_Card_${learner?.enrollment_uid || 'card'}`,
        {
          widthMm: Number(template?.dimension_width) || 85.6,
          heightMm: Number(template?.dimension_height) || 53.98,
          unit: template?.dimension_unit || 'mm',
        }
      );
      toast.success('Learner Card PDF downloaded!', { id: 'learner-home-pdf' });
    } catch {
      toast.error('Failed to download PDF.', { id: 'learner-home-pdf' });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-5">
      <DashboardCalendar
        title={t('Course & Live Class Calendar')}
        subtitle={t('Scheduled live sessions and learning activities for enrolled courses')}
        events={calendarEvents}
      />

      <div className="magic-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border pb-3">
          <div>
            <h2 className="text-sm font-semibold text-fg">{t('Learner Card')}</h2>
            <p className="text-xs text-fg-muted">{cardNumber}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isExporting || !learner}
              className="magic-btn-primary text-xs py-1.5 px-3 cursor-pointer disabled:opacity-50"
            >
              <FiDownload /> {t('Download PDF')}
            </button>
            <Link href={tenantUrl('/learner/card')} className="magic-btn-secondary text-xs py-1.5 px-3">
              {t('Full View')}
            </Link>
          </div>
        </div>

        <div className="flex justify-center p-3 bg-bg-subtle rounded border border-border overflow-x-auto">
          <div ref={cardRef} className="bg-light text-dark rounded overflow-hidden border border-border">
            {template && learner ? (
              <DocumentTemplateRenderer template={template} side="front" replacements={cardReplacements} />
            ) : (
              <div className="p-4 flex items-center gap-4 min-w-[320px] min-h-[202px]">
                <img
                  src={learner?.photo_url || '/default-avatar.png'}
                  alt={learner?.name || 'Learner'}
                  className="w-16 h-16 rounded-md object-cover border border-border shrink-0"
                />
                <div className="text-xs space-y-1">
                  <div className="font-bold text-sm">{learner?.name || 'Course Learner'}</div>
                  <div className="font-mono text-[11px]">{cardNumber}</div>
                  <div className="text-[11px] text-slate-600">{activeCard?.course_title || 'Active Enrollment'}</div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-fg">{t('Enrolled Course Contents & Progress')}</h2>

        {loading ? (
          <div className="py-12 flex justify-center">
            <div className="loader loader-md" />
          </div>
        ) : enrollments.length === 0 ? (
          <div className="magic-card p-8 text-center space-y-3">
            <p className="text-sm font-semibold text-fg">{t('You are not enrolled in any courses yet.')}</p>
            <Link href={tenantUrl('/courses')} className="magic-btn-primary text-xs">
              {t('Explore Course Catalog')}
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {enrollments.map((enr) => {
              const unlocked = ['active', 'completed'].includes(enr.status);
              return (
                <div key={enr.id} className="magic-card overflow-hidden flex flex-col justify-between">
                  <div>
                    {enr.thumbnail_url ? (
                      <img src={enr.thumbnail_url} alt={enr.title} className="w-full h-36 object-cover border-b border-border" />
                    ) : (
                      <div className="w-full h-32 magic-grid-bg bg-surface-muted border-b border-border flex items-center justify-center text-fg font-bold text-sm px-4 text-center">
                        {enr.title}
                      </div>
                    )}
                    <div className="p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase">
                        <span className="font-mono text-fg-muted tabular-nums">{enr.enrollment_code}</span>
                        <span className={unlocked ? 'magic-pill-secondary uppercase text-[10px]' : 'magic-pill-primary uppercase text-[10px]'}>
                          {enr.status}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold tracking-tight text-fg line-clamp-2">{enr.title}</h3>
                      {enr.primary_teacher_name && (
                        <p className="text-xs text-fg-muted">
                          {t('Instructor')}: {enr.primary_teacher_name}
                        </p>
                      )}
                      <div className="pt-1 space-y-1">
                        <div className="flex justify-between text-[11px] font-semibold">
                          <span className="text-fg-muted">{t('Progress')}</span>
                          <span className="text-primary tabular-nums">{Number(enr.progress_percent || 0)}%</span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-surface-muted overflow-hidden border border-border">
                          <div
                            className="h-full bg-primary transition-all"
                            style={{ width: `${Math.min(100, Number(enr.progress_percent || 0))}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="px-4 pb-4 pt-2">
                    {unlocked ? (
                      <Link href={tenantUrl(`/learner/courses/${enr.course_id}`)} className="magic-btn-primary w-full text-xs">
                        {t('Open Classroom')} →
                      </Link>
                    ) : enr.slug ? (
                      <Link
                        href={tenantUrl(`/courses/${enr.slug}`)}
                        className="w-full block py-2 text-center rounded-md bg-secondary hover:bg-secondary-dark text-light text-xs font-semibold transition-colors"
                      >
                        {t('Complete Payment')}
                      </Link>
                    ) : (
                      <Link
                        href={tenantUrl('/learner/payments')}
                        className="w-full block py-2 text-center rounded-md bg-secondary hover:bg-secondary-dark text-light text-xs font-semibold transition-colors"
                      >
                        {t('View Invoice')}
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
