'use client';

import React, { useEffect, useState, useRef } from 'react';
import { toast } from 'react-hot-toast';
import useTranslation from 'next-translate/useTranslation';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import { exportElementAsPdf, exportMultipleCardsAsPdf } from 'src/lib/export/documentExporter';
import DocumentTemplateRenderer from 'src/component/templates/DocumentTemplateRenderer';
import { learnerFetch } from 'src/app/[domain]/(learner)/learner/api';

export default function LearnerCardPage() {
  const { t } = useTranslation('common');
  const { website, getApiEndpoint, tenantUrl } = useTenantWebsite();
  const [learner, setLearner] = useState<any>(null);
  const [activeCard, setActiveCard] = useState<any>(null);
  const [cards, setCards] = useState<any[]>([]);
  const [template, setTemplate] = useState<any>(null);
  const [isProvided, setIsProvided] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [cardSideView, setCardSideView] = useState<'both' | 'front' | 'back'>('both');

  const cardFrontRef = useRef<HTMLDivElement | null>(null);
  const cardBackRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const loadCard = async () => {
      try {
        const res = await learnerFetch(getApiEndpoint, 'learner/card');
        if (res.ok) {
          const data = await res.json();
          if (data.success) {
            setLearner(data.learner || null);
            setCards(data.cards || []);
            setActiveCard(data.activeCard || null);
            setTemplate(data.template || null);
            setIsProvided(Boolean(data.isProvided));
          }
        }
      } catch (err) {
        console.error('Error fetching learner card:', err);
      } finally {
        setLoading(false);
      }
    };
    loadCard();
  }, [getApiEndpoint]);

  if (loading) {
    return <TenantLoader fullScreen={false} />;
  }

  const cardNumber = activeCard?.card_number || `LC-${learner?.enrollment_uid || learner?.id || 'LEARNER'}`;
  const issueDateFormatted = activeCard?.issue_date
    ? new Date(activeCard.issue_date).toLocaleDateString('en-GB')
    : 'Active Session';
  const validUpto = activeCard?.valid_upto || (activeCard?.expiry_date ? new Date(activeCard.expiry_date).toLocaleDateString('en-GB') : 'Dec 2027');

  const cardReplacements: Record<string, any> = {
    '{{learner_name}}': learner?.name || 'Course Learner',
    '{{enrollment_uid}}': learner?.enrollment_uid || 'LRN-0001',
    '{{enrollment_code}}': activeCard?.enrollment_code || 'ENR-0001',
    '{{course_title}}': activeCard?.course_title || 'Enrolled Course',
    '{{course_level}}': activeCard?.course_level || 'Learner',
    '{{card_number}}': cardNumber,
    '{{issue_date}}': issueDateFormatted,
    '{{valid_upto}}': validUpto,
    '{{learner_photo}}': learner?.photo_url || '/default-avatar.png',
    '{{email}}': learner?.email || '',
    '{{phone}}': learner?.phone || website?.phone || '',
    '{{barcode}}': activeCard?.barcode_data || `*${cardNumber.replace(/[^A-Z0-9]/gi, '')}*`,
    '{{qr_code}}': `${typeof window !== 'undefined' ? window.location.origin : ''}${tenantUrl('/learner/card')}`,
    '{{institution_name}}': website?.name || 'Course Academy',
    '{{institution_logo}}': website?.logo_url || website?.logo || '/school-logo.png',
    '{{institution_address}}': website?.address || 'Main Campus',
    '{{website_url}}': website?.domain || '',
    '{{signatory_title}}': 'Course Director',
  };

  const handleDownloadPdf = async () => {
    setIsExporting(true);
    toast.loading('Generating Learner Card PDF...', { id: 'learner-card-pdf' });
    try {
      const options = {
        widthMm: Number(template?.dimension_width) || 85.6,
        heightMm: Number(template?.dimension_height) || 53.98,
        unit: template?.dimension_unit || 'mm',
      };
      const frontEl = cardFrontRef.current;
      const backEl = cardBackRef.current;
      if (cardSideView === 'both' && frontEl && backEl) {
        await exportMultipleCardsAsPdf([frontEl, backEl], `Learner_Card_${learner?.enrollment_uid || 'card'}_Dual`, options);
      } else {
        const target = cardSideView === 'back' ? (backEl || frontEl) : (frontEl || backEl);
        if (target) {
          await exportElementAsPdf(target, `Learner_Card_${learner?.enrollment_uid || 'card'}`, options);
        }
      }
      toast.success('Learner Card PDF downloaded!', { id: 'learner-card-pdf' });
    } catch {
      toast.error('Failed to export PDF.', { id: 'learner-card-pdf' });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="w-full space-y-4">
      <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border print:hidden">
        <div>
          <h1 className="text-base sm:text-lg font-semibold text-fg tracking-tight">{t('Learner Identity Card')}</h1>
          <p className="text-xs text-fg-muted mt-0.5">
            {t('Official course enrollment identity pass and verification record.')}
          </p>
        </div>

        {isProvided && learner && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isExporting}
              className="magic-btn-secondary py-1.5 px-3 text-xs font-medium cursor-pointer disabled:opacity-50"
            >
              {t('Download PDF')}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="magic-btn-primary py-1.5 px-3.5 text-xs font-medium shadow-xs cursor-pointer"
            >
              {t('Print Card')}
            </button>
          </div>
        )}
      </div>

      {isProvided && learner ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-7 magic-card p-4 sm:p-5 flex flex-col items-center space-y-4">
            <div className="flex items-center justify-between w-full border-b border-border pb-3 print:hidden">
              <span className="text-xs font-semibold text-fg">{template?.name || 'Official Learner ID Card'}</span>
              <div className="flex items-center gap-1 bg-surface-muted p-0.5 rounded border border-border">
                {(['both', 'front', 'back'] as const).map((side) => (
                  <button
                    key={side}
                    type="button"
                    onClick={() => setCardSideView(side)}
                    className={`px-2 py-0.5 rounded text-[11px] font-medium capitalize cursor-pointer ${
                      cardSideView === side ? 'bg-surface text-fg shadow-xs' : 'text-fg-muted hover:text-fg'
                    }`}
                  >
                    {side}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-4 p-4 bg-bg-subtle rounded-md w-full overflow-x-auto border border-border">
              {(cardSideView === 'both' || cardSideView === 'front') && template && (
                <div className="flex flex-col items-center gap-1.5">
                  <span className="text-[10px] font-medium uppercase tracking-wider text-fg-subtle">{t('Card Front')}</span>
                  <div ref={cardFrontRef} className="rounded overflow-hidden shadow-xs bg-light text-dark border border-border">
                    <DocumentTemplateRenderer template={template} side="front" replacements={cardReplacements} />
                  </div>
                </div>
              )}
              {(cardSideView === 'both' || cardSideView === 'back') && template && (
                <div className="flex flex-col items-center gap-1.5">
                  <span className="text-[10px] font-medium uppercase tracking-wider text-fg-subtle">{t('Card Back')}</span>
                  <div ref={cardBackRef} className="rounded overflow-hidden shadow-xs bg-light text-dark border border-border">
                    <DocumentTemplateRenderer template={template} side="back" replacements={cardReplacements} />
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 magic-card p-4 sm:p-5 space-y-3">
            <div>
              <h3 className="text-xs font-semibold text-fg uppercase tracking-wider">{t('Learner Card Specifications')}</h3>
              <p className="text-xs text-fg-muted">{t('Active credential details')}</p>
            </div>

            {cards.length > 1 && (
              <select
                value={activeCard?.id || ''}
                onChange={(e) => {
                  const found = cards.find((c) => String(c.id) === e.target.value);
                  if (found) setActiveCard(found);
                }}
                className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface text-fg"
              >
                {cards.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.card_number} — {c.course_title || 'General'} ({c.card_status})
                  </option>
                ))}
              </select>
            )}

            <table className="w-full text-left border-collapse text-xs">
              <tbody className="divide-y divide-border">
                <tr>
                  <td className="py-2 px-2 text-fg-muted">{t('Card Number')}</td>
                  <td className="py-2 px-2 font-mono font-medium text-fg">{cardNumber}</td>
                </tr>
                <tr>
                  <td className="py-2 px-2 text-fg-muted">{t('Learner Name')}</td>
                  <td className="py-2 px-2 font-medium text-fg">{learner.name}</td>
                </tr>
                <tr>
                  <td className="py-2 px-2 text-fg-muted">{t('Learner UID')}</td>
                  <td className="py-2 px-2 font-mono text-fg">{learner.enrollment_uid}</td>
                </tr>
                <tr>
                  <td className="py-2 px-2 text-fg-muted">{t('Course')}</td>
                  <td className="py-2 px-2 font-medium text-fg">{activeCard?.course_title || 'Course Enrollment'}</td>
                </tr>
                <tr>
                  <td className="py-2 px-2 text-fg-muted">{t('Issue Date')}</td>
                  <td className="py-2 px-2 font-mono text-fg-muted">{issueDateFormatted}</td>
                </tr>
                <tr>
                  <td className="py-2 px-2 text-fg-muted">{t('Valid Upto')}</td>
                  <td className="py-2 px-2 font-mono text-fg-muted">{validUpto}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="w-full magic-card p-10 text-center space-y-2">
          <h3 className="font-semibold text-fg text-sm">{t('Learner Card Not Issued Yet')}</h3>
          <p className="text-fg-muted text-xs max-w-sm mx-auto">
            {t('Your official Learner ID Card has not been issued by the campus administration yet.')}
          </p>
        </div>
      )}
    </div>
  );
}
