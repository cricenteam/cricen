'use client';
import React, { useEffect, useState, useRef } from 'react';
import { toast } from 'react-hot-toast';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import { exportElementAsPdf } from 'src/lib/export/documentExporter';
import DocumentTemplateRenderer from 'src/component/templates/DocumentTemplateRenderer';
import useTranslation from 'next-translate/useTranslation';
export default function StudentTCPage() {
  const { t } = useTranslation('common');
    const { website, getApiEndpoint } = useTenantWebsite();
    const [student, setStudent] = useState<any>(null);
    const [tc, setTc] = useState<any>(null);
    const [template, setTemplate] = useState<any>(null);
    const [exitType, setExitType] = useState<string | null>(null);
    const [loginAllowedUntil, setLoginAllowedUntil] = useState<string | null>(null);
    const [loginLimitLabel, setLoginLimitLabel] = useState<string | null>(null);
    const [canDownloadTc, setCanDownloadTc] = useState<boolean>(false);
    const [loading, setLoading] = useState<any>(true);
    const [isExporting, setIsExporting] = useState<any>(false);
    const tcDocRef = useRef<any>(null);
    useEffect(() => {
        const fetchTc = async () => {
            try {
                const res = await fetch(getApiEndpoint('student/tc'));
                if (res.ok) {
                    const data = await res.json();
                    if (data.success) {
                        setStudent(data.student || null);
                        setTc(data.tc || null);
                        setTemplate(data.template || null);
                        setExitType(data.exitType || data.student?.exit_type || null);
                        setLoginAllowedUntil(data.loginAllowedUntil || data.student?.login_allowed_until || null);
                        setLoginLimitLabel(data.loginLimitLabel || data.student?.login_limit_label || null);
                        setCanDownloadTc(Boolean(data.canDownloadTc && data.tc));
                    }
                }
            }
            catch (error: any) {
                console.error('Error fetching TC:', error);
            }
            finally {
                setLoading(false);
            }
        };
        fetchTc();
    }, [getApiEndpoint]);
    if (loading) {
        return <TenantLoader fullScreen={false}/>;
    }
    const tcNumber = tc?.tc_number || `TC-${student?.registration_no || 'DRAFT'}`;
    const issueDateFormatted = tc?.issue_date ? new Date(tc.issue_date).toLocaleDateString('en-GB') : 'Official Issue';
    const tcReplacements: Record<string, any> | null = tc ? {
        '{{tc_number}}': tcNumber,
        '{{tc_serial}}': tcNumber,
        '{{serial_no}}': tcNumber,
        '{{student_name}}': student?.name || 'Student Name',
        '{{registration_no}}': student?.registration_no || 'REG-0001',
        '{{roll_no}}': student?.roll_no || '—',
        '{{admission_date}}': tc.admission_date ? new Date(tc.admission_date).toLocaleDateString('en-GB') : (student?.admission_date ? new Date(student.admission_date).toLocaleDateString('en-GB') : '—'),
        '{{date_of_birth}}': student?.date_of_birth ? new Date(student.date_of_birth).toLocaleDateString('en-GB') : '—',
        '{{father_name}}': student?.father_name || 'Father Name',
        '{{mother_name}}': student?.mother_name || 'Mother Name',
        '{{leaving_date}}': tc.leaving_date ? new Date(tc.leaving_date).toLocaleDateString('en-GB') : new Date().toLocaleDateString('en-GB'),
        '{{last_class}}': tc.last_class_passed || tc.last_class_name || student?.class_name || 'Class',
        '{{last_class_passed}}': tc.last_class_passed || tc.last_class_name || student?.class_name || 'Class',
        '{{promoted_class}}': tc.promoted_class || 'Promoted to Next Higher Grade',
        '{{dues_status}}': tc.dues_status || 'All institutional dues paid up to date',
        '{{dues_cleared}}': tc.dues_status || 'All institutional dues paid up to date',
        '{{conduct}}': tc.conduct || 'Good & Exemplary',
        '{{reason}}': tc.reason_for_leaving || 'Parent / Guardian Relocation Request',
        '{{reason_for_leaving}}': tc.reason_for_leaving || 'Parent / Guardian Relocation Request',
        '{{destination_school}}': tc.destination_school || 'Open for Enrollment',
        '{{issue_date}}': issueDateFormatted,
        '{{school_name}}': website?.name || 'Educational Institution',
        '{{institution_name}}': website?.name || 'Educational Institution',
        '{{school_logo}}': website?.logo_url || website?.logo || '/school-logo.png',
        '{{institution_logo}}': website?.logo_url || website?.logo || '/school-logo.png',
        '{{school_phone}}': website?.phone || '',
        '{{school_address}}': website?.address || 'Campus Main Office',
        '{{institution_address}}': website?.address || 'Campus Main Office',
    } : null;
    const handleDownloadPdf = async () => {
        if (!tcDocRef.current || !canDownloadTc)
            return;
        setIsExporting(true);
        toast.loading('Generating Official Transfer Certificate PDF...', { id: 'tc-export' });
        try {
            await exportElementAsPdf(tcDocRef.current, `Transfer_Certificate_${tcNumber}`, {
                widthMm: 210,
                heightMm: 297,
            });
            toast.success('Official TC PDF downloaded!', { id: 'tc-export' });
        }
        catch {
            toast.error('Failed to export PDF.', { id: 'tc-export' });
        }
        finally {
            setIsExporting(false);
        }
    };
    return (<div className="w-full space-y-4">
      <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>

          <h1 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
            Transfer Certificate (TC)
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t("Official institutional clearance and migration credential document for transferred students.")}</p>
        </div>

        {canDownloadTc && tc && (<div className="flex items-center gap-2 shrink-0">
            <button type="button" onClick={handleDownloadPdf} disabled={isExporting} className="px-3.5 py-1.5 rounded-md bg-primary hover:bg-primary-dark text-white text-xs font-medium transition-colors shadow-xs cursor-pointer disabled:opacity-50">
              {t("Download PDF")}</button>
          </div>)}
      </div>

      {student && (<div className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-md bg-primary/10 border border-primary/20 text-primary flex items-center justify-center font-semibold text-sm shrink-0">
              {student.name ? student.name.charAt(0).toUpperCase() : 'S'}
            </div>
            <div>
              <h2 className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">{student.name}</h2>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                <span>{t("Reg")}{":"}{' '}<strong className="font-mono font-medium text-slate-700 dark:text-slate-300">{student.registration_no}</strong></span>
                <span>•</span>
                <span>{t("Class")}{":"}{' '}<strong className="font-medium text-slate-700 dark:text-slate-300">{student.class_name}</strong></span>
                <span>•</span>
                <span>{t("Session")}{":"}{' '}<strong className="font-medium text-slate-700 dark:text-slate-300">{student.session_name || 'Active Session'}</strong></span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {loginAllowedUntil && (<span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 text-[10px] font-mono">
                {t("Portal Access Until")}{": "}{new Date(loginAllowedUntil).toLocaleDateString('en-GB')}{loginLimitLabel ? ` (${loginLimitLabel})` : ''}
              </span>)}
            {canDownloadTc && tc ? (<span className="px-2.5 py-1 rounded bg-secondary/10 text-secondary-dark dark:text-secondary-light border border-secondary/30 text-[10px] font-semibold uppercase tracking-wider">
                {t("TC Issued & Downloadable")}</span>) : (<span className="px-2.5 py-1 rounded bg-primary/10 text-primary-dark dark:text-primary-light border border-primary/30 text-[10px] font-semibold uppercase tracking-wider">
                {exitType ? `Exit Status: ${exitType.replace('_', ' ')}` : t("Active Enrolled Student")}</span>)}
          </div>
        </div>)}

      {tc ? (<div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-4 sm:p-5 flex flex-col items-center space-y-4">
            <div className="flex items-center justify-between w-full border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                  {t("Transfer Certificate Preview")}</h3>
                <span className="text-[11px] text-slate-400 font-mono">
                  {t("Certificate No")}{":"}{' '}{tcNumber}
                </span>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                {t("Issued")}{":"}{' '}{issueDateFormatted}
              </span>
            </div>

            {template && tcReplacements && (<div className="w-full flex justify-center overflow-x-auto p-4 bg-slate-50 dark:bg-slate-950/60 rounded-md border border-slate-100 dark:border-slate-800">
                <div ref={tcDocRef} className="bg-white shadow-xs border border-slate-200 rounded p-4 max-w-3xl w-full">
                  <DocumentTemplateRenderer template={template} replacements={tcReplacements} className="w-full"/>
                </div>
              </div>)}
          </div>

          <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-4 space-y-3">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-white uppercase tracking-wider">{t("Clearance & Exit Parameters")}</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400">{t("TC Serial")}</td>
                    <td className="py-2.5 px-3 font-mono font-medium text-slate-900 dark:text-white">{tcNumber}</td>
                  </tr>
                  <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400">{t("Last Class")}</td>
                    <td className="py-2.5 px-3 font-medium text-slate-800 dark:text-slate-200">{tc.last_class_passed || student?.class_name}</td>
                  </tr>
                  <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400">{t("Promoted To")}</td>
                    <td className="py-2.5 px-3 font-medium text-slate-800 dark:text-slate-200">{tc.promoted_class || 'Grade Promotion'}</td>
                  </tr>
                  <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400">{t("Reason")}</td>
                    <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">{tc.reason_for_leaving || 'Parent Request'}</td>
                  </tr>
                  <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400">{t("Dues Clearance")}</td>
                    <td className="py-2.5 px-3 font-medium text-secondary-dark dark:text-secondary-light">{tc.dues_status || 'Paid In Full'}</td>
                  </tr>
                  <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400">{t("Conduct")}</td>
                    <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-white">{tc.conduct || 'Very Good'}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>) : (<div className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-10 text-center space-y-2">
          <h3 className="font-semibold text-slate-900 dark:text-white text-sm">
            {exitType && exitType !== 'transferred'
              ? t("Transfer Certificate Not Applicable")
              : t("No Transfer Certificate (TC) Issued")}
          </h3>
          <p className="text-slate-500 dark:text-slate-400 text-xs max-w-md mx-auto">
            {exitType && exitType !== 'transferred'
              ? `Transfer Certificates (TC) can only be downloaded for transferred students. Your current status is '${exitType.replace('_', ' ')}'. Please check Testimonials or Certificates instead.`
              : t("An official Transfer Certificate is only issued and downloadable for transferred students upon registrar clearance.")}
          </p>
        </div>)}
    </div>);
}
