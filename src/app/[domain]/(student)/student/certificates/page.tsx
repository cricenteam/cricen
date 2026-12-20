'use client';
import React, { useEffect, useState, useRef } from 'react';
import { toast } from 'react-hot-toast';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import { exportElementAsPdf } from 'src/lib/export/documentExporter';
import DocumentTemplateRenderer from 'src/component/templates/DocumentTemplateRenderer';
import useTranslation from 'next-translate/useTranslation';
import { studentFetch } from '../api';
export default function StudentCertificatesPage() {
  const { t } = useTranslation('common');
    const { website, getApiEndpoint } = useTenantWebsite();
    const [student, setStudent] = useState<any>(null);
    const [certificates, setCertificates] = useState<any>([]);
    const [selectedCert, setSelectedCert] = useState<any>(null);
    const [template, setTemplate] = useState<any>(null);
    const [isGraduated, setIsGraduated] = useState<boolean>(false);
    const [exitType, setExitType] = useState<string | null>(null);
    const [loginAllowedUntil, setLoginAllowedUntil] = useState<string | null>(null);
    const [loading, setLoading] = useState<any>(true);
    const [isExporting, setIsExporting] = useState<any>(false);
    const certDocRef = useRef<any>(null);
    useEffect(() => {
        const fetchCertificates = async () => {
            try {
                const res = await studentFetch(getApiEndpoint, 'student/certificates');
                if (res.ok) {
                    const data = await res.json();
                    if (data.success) {
                        setStudent(data.student || null);
                        setCertificates(data.certificates || []);
                        setTemplate(data.template || null);
                        setIsGraduated(Boolean(data.isGraduated));
                        setExitType(data.exitType || data.student?.exit_type || null);
                        setLoginAllowedUntil(data.loginAllowedUntil || data.student?.login_allowed_until || null);
                        if ((data.certificates || []).length > 0) {
                            setSelectedCert(data.certificates[0]);
                        }
                    }
                }
            }
            catch (error: any) {
                console.error('Error fetching certificates:', error);
            }
            finally {
                setLoading(false);
            }
        };
        fetchCertificates();
    }, [getApiEndpoint]);
    if (loading) {
        return <TenantLoader fullScreen={false}/>;
    }
    const getCertReplacements = (cert: any): Record<string, any> | null => {
        if (!cert) return null;
        const certNo = cert.certificate_no || `CERT-${cert.id}`;
        const issueDateFormatted = cert.issue_date ? new Date(cert.issue_date).toLocaleDateString('en-GB') : new Date().toLocaleDateString('en-GB');
        return {
            '{{certificate_no}}': certNo,
            '{{serial_no}}': certNo,
            '{{recipient_name}}': cert.recipient_name || student?.name || 'Student Name',
            '{{student_name}}': cert.recipient_name || student?.name || 'Student Name',
            '{{name}}': cert.recipient_name || student?.name || 'Student Name',
            '{{registration_no}}': student?.registration_no || 'REG-0001',
            '{{roll_no}}': student?.roll_no || '—',
            '{{class_name}}': student?.class_name || 'Class',
            '{{section_name}}': student?.section_name || 'Section',
            '{{session_name}}': student?.session_name || '2026-2027',
            '{{certificate_type}}': cert.certificate_type || 'Academic Excellence Certificate',
            '{{award_title}}': cert.award_title || 'Certificate of Achievement',
            '{{title}}': cert.award_title || 'Certificate of Achievement',
            '{{achievement_description}}': cert.achievement_description || 'For outstanding academic distinction, dedication, and exemplary performance.',
            '{{description}}': cert.achievement_description || 'For outstanding academic distinction, dedication, and exemplary performance.',
            '{{event_date}}': cert.event_date ? new Date(cert.event_date).toLocaleDateString('en-GB') : issueDateFormatted,
            '{{issue_date}}': issueDateFormatted,
            '{{school_name}}': website?.name || 'Educational Institution',
            '{{institution_name}}': website?.name || 'Educational Institution',
            '{{school_logo}}': website?.logo_url || website?.logo || '/school-logo.png',
            '{{institution_logo}}': website?.logo_url || website?.logo || '/school-logo.png',
            '{{school_phone}}': website?.phone || '',
            '{{school_address}}': website?.address || 'Campus Main Office',
            '{{institution_address}}': website?.address || 'Campus Main Office',
        };
    };
    const selectedReplacements = getCertReplacements(selectedCert);
    const handleDownloadPdf = async () => {
        if (!certDocRef.current || !isGraduated)
            return;
        setIsExporting(true);
        toast.loading('Generating Official Certificate PDF...', { id: 'cert-export' });
        try {
            await exportElementAsPdf(certDocRef.current, `Certificate_${selectedCert?.certificate_no || 'academic'}`, {
                widthMm: 297,
                heightMm: 210,
            });
            toast.success('Official Certificate PDF downloaded!', { id: 'cert-export' });
        }
        catch {
            toast.error('Failed to export PDF.', { id: 'cert-export' });
        }
        finally {
            setIsExporting(false);
        }
    };
    return (<div className="w-full space-y-4">
      <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>

          <h1 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
            {t("Graduation Certificates & Credentials")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t("Official graduation credentials issued to graduated students (downloadable as PDF within portal login duration).")}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {loginAllowedUntil && (<span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 text-[10px] font-mono">
              {t("Access Until")}{": "}{new Date(loginAllowedUntil).toLocaleDateString('en-GB')}
            </span>)}
          {isGraduated && selectedCert && (<button type="button" onClick={handleDownloadPdf} disabled={isExporting} className="px-3.5 py-1.5 rounded-md bg-primary hover:bg-primary-dark text-white text-xs font-medium transition-colors shadow-xs cursor-pointer disabled:opacity-50">
              {t("Download PDF")}</button>)}
        </div>
      </div>

      {!isGraduated ? (<div className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-10 text-center space-y-2">
          <h3 className="font-semibold text-slate-900 dark:text-white text-sm">{t("Certificates Available Only After Graduation")}</h3>
          <p className="text-slate-500 dark:text-slate-400 text-xs max-w-md mx-auto">
            {exitType
              ? `Graduation Certificates can only be downloaded for graduated students. Your current exit category is '${exitType.replace('_', ' ')}'.`
              : t("Once your cohort is marked as Graduated by campus administration and a certificate is issued, you can download your PDF certificate here within your login window.")}
          </p>
        </div>) : certificates.length === 0 ? (<div className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-10 text-center space-y-2">
          <h3 className="font-semibold text-slate-900 dark:text-white text-sm">{t("No Academic Certificates Issued Yet")}</h3>
          <p className="text-slate-500 dark:text-slate-400 text-xs max-w-sm mx-auto">
            {t("Official achievement, course completion, and merit certificates issued by the institution will appear here.")}</p>
        </div>) : (<div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-3 space-y-2">
            <div className="px-2 py-1 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                Issued Credentials ({certificates.length})
              </span>
              <span className="text-[11px] text-slate-400">{t("Select to preview")}</span>
            </div>

            <div className="space-y-1 max-h-[500px] overflow-y-auto">
              {certificates.map((cert: any) => {
                const isSelected = selectedCert?.id === cert.id;
                const certDate = cert.issue_date ? new Date(cert.issue_date).toLocaleDateString('en-GB') : '—';
                return (<div key={cert.id} onClick={() => setSelectedCert(cert)} className={`p-2.5 rounded-md border transition-colors cursor-pointer flex items-center justify-between gap-3 ${isSelected
                        ? 'border-primary bg-primary/5 text-primary'
                        : 'border-slate-100 dark:border-slate-800 hover:border-slate-200 dark:hover:border-slate-700 bg-white dark:bg-slate-900'}`}>
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-medium text-xs text-slate-900 dark:text-white">
                          {cert.certificate_no || `CERT-${cert.id}`}
                        </span>
                        <span className="text-[9px] bg-secondary/10 text-secondary-dark dark:text-secondary-light border border-secondary/30 px-1.5 py-0.2 rounded font-semibold uppercase">
                          {t("Certified")}</span>
                      </div>
                      <p className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                        {cert.award_title || cert.certificate_type || 'Certificate of Merit'}
                      </p>
                      <span className="text-[10px] text-slate-400 block font-mono">
                        {t("Issued")}{":"}{' '}{certDate}
                      </span>
                    </div>

                    <span className="text-xs font-medium text-primary shrink-0">
                      {isSelected ? 'Viewing' : 'Select'}
                    </span>
                  </div>);
            })}
            </div>
          </div>

          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-4 sm:p-5 flex flex-col items-center space-y-4">
            <div className="flex items-center justify-between w-full border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                  {t("Official Certificate Document")}</h3>
                <span className="text-[11px] text-slate-400 font-mono">
                  {t("No")}{":"}{' '}{selectedCert?.certificate_no || `CERT-${selectedCert?.id}`}
                </span>
              </div>
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-secondary/10 text-secondary-dark dark:text-secondary-light border border-secondary/30 uppercase tracking-wider">
                {t("Official Credential")}</span>
            </div>

            {template && selectedReplacements && (<div className="w-full flex justify-center overflow-x-auto p-4 bg-slate-50 dark:bg-slate-950/60 rounded-md border border-slate-100 dark:border-slate-800">
                <div ref={certDocRef} className="bg-white shadow-xs border border-slate-200 rounded p-4 max-w-2xl w-full">
                  <DocumentTemplateRenderer template={template} replacements={selectedReplacements} className="w-full"/>
                </div>
              </div>)}
          </div>
        </div>)}
    </div>);
}
