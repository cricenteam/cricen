'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function ApplicantAdmitCardsPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint, tenantUrl } = useTenantWebsite();
  const [cards, setCards] = useState<any[]>([]);
  const [institution, setInstitution] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        const res = await fetch(getApiEndpoint('applicant/admit-card'));
        const data = await res.json();
        if (!cancelled && data.success) {
          setCards(data.admit_cards || []);
          setInstitution(data.institution || null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [getApiEndpoint]);

  if (loading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-500">
        <div className="loader loader-sm" />
        <p className="text-xs">{t("Loading admit cards...")}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4 print:hidden">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">{t("Admission Admit Cards")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t("Print your official admission admit card once application fees are cleared and issued by staff.")}</p>
        </div>
        {cards.some((c) => c.eligible) && (
          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2 rounded bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer"
          >
            {t("Print Admit Card")}</button>
        )}
      </div>

      {cards.length === 0 ? (
        <div className="p-10 text-center rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-500">
          {t("No applications found.")}{' '}
          <Link href={tenantUrl('/applicant/circulars')} className="text-primary font-semibold hover:underline">
            {t("Apply to a circular")}</Link>
        </div>
      ) : (
        <div className="space-y-6">
          {cards.map((card) => (
            <div key={card.id} className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
                <div className="flex items-center gap-3">
                  {institution?.logo && <img src={institution.logo} alt={institution.name || 'Logo'} className="h-12 w-12 object-contain" />}
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">{institution?.name || 'Campus Admissions'}</h2>
                    <p className="text-xs text-slate-500">{card.circular_title} {t("&mdash; Admit Card")}</p>
                  </div>
                </div>
                <span className={`px-2.5 py-0.5 rounded text-[10px] font-bold uppercase ${card.eligible ? 'bg-primary/10 text-primary' : 'bg-secondary/10 text-secondary'}`}>
                  {card.eligible ? 'Issued & Ready' : !card.fee_cleared ? 'Fee Pending' : 'Awaiting Issuance'}
                </span>
              </div>

              {!card.eligible ? (
                <div className="p-4 rounded bg-secondary/10 border border-secondary/25 text-secondary text-xs flex items-center justify-between gap-3">
                  <span>
                    {!card.fee_cleared
                      ? 'Application form fee must be paid before downloading this admit card.'
                      : 'Admit card will unlock once issued by the admissions office or upon admit publish schedule.'}
                  </span>
                  {!card.fee_cleared && (
                    <Link href={tenantUrl('/applicant/payments')} className="px-3 py-1.5 rounded bg-secondary text-white font-semibold shrink-0">
                      {t("Pay Now")}</Link>
                  )}
                </div>
              ) : (
                <div className="space-y-4 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="sm:col-span-2 grid grid-cols-2 gap-3">
                      <div><span className="text-slate-400 block">{t("Applicant Name")}</span><strong>{card.applicant_name}</strong></div>
                      <div><span className="text-slate-400 block">{t("Application No")}</span><strong className="font-mono">{card.application_no}</strong></div>
                      <div><span className="text-slate-400 block">{t("Exam Roll / Index")}</span><strong className="font-mono text-primary">{card.exam_roll || card.roll_no || 'TBA'}</strong></div>
                      <div><span className="text-slate-400 block">{t("Academic Scope")}</span><strong>{[card.department_name, card.class_name, card.session_name].filter(Boolean).join(' / ') || 'General'}</strong></div>
                      {card.father_name && <div><span className="text-slate-400 block">{t("Father Name")}</span><strong>{card.father_name}</strong></div>}
                      {card.exam_date && <div><span className="text-slate-400 block">{t("Exam Schedule")}</span><strong>{new Date(card.exam_date).toLocaleString()}</strong></div>}
                      {card.venue && <div className="col-span-2"><span className="text-slate-400 block">{t("Exam Venue")}</span><strong>{card.venue}</strong></div>}
                    </div>
                    <div className="flex flex-col items-end justify-start gap-2">
                      {card.photo_url && (
                        <img src={card.photo_url} alt={card.applicant_name} className="w-24 h-28 object-cover rounded border border-slate-300 dark:border-slate-700" />
                      )}
                      {card.signature_url && (
                        <img src={card.signature_url} alt="Signature" className="w-28 h-10 object-contain border border-slate-200 dark:border-slate-800 rounded p-1 bg-white" />
                      )}
                    </div>
                  </div>

                  {Array.isArray(card.exam_subjects) && card.exam_subjects.length > 0 && (
                    <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                      <div className="font-semibold mb-2">{t("Examination Subjects")}</div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {card.exam_subjects.map((s: any) => (
                          <div key={s.id} className="p-2 rounded border border-slate-200 dark:border-slate-800">
                            <div className="font-semibold">{s.title}</div>
                            <div className="text-[11px] text-slate-500">{t("Marks")}{":"}{' '}{s.mark} {t("&bull")}{";"}{' '}{s.time}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {card.instructions && (
                    <div className="p-3 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400">
                      <strong>{t("Instructions")}{":"}</strong> {card.instructions}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
