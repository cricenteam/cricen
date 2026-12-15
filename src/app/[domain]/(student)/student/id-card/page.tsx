'use client';
import React, { useEffect, useState, useRef } from 'react';
import { toast } from 'react-hot-toast';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import { exportElementAsJpeg, exportElementAsPdf } from 'src/lib/export/documentExporter';
import DocumentTemplateRenderer from 'src/component/templates/DocumentTemplateRenderer';
import useTranslation from 'next-translate/useTranslation';
export default function StudentIDCardPage() {
  const { t } = useTranslation('common');
    const { website, getApiEndpoint } = useTenantWebsite();
    const [student, setStudent] = useState<any>(null);
    const [idCard, setIdCard] = useState<any>(null);
    const [template, setTemplate] = useState<any>(null);
    const [isProvided, setIsProvided] = useState<any>(false);
    const [loading, setLoading] = useState<any>(true);
    const [isExporting, setIsExporting] = useState<any>(false);
    const [cardSideView, setCardSideView] = useState<any>('both');
    const cardFrontRef = useRef<any>(null);
    const cardBackRef = useRef<any>(null);
    useEffect(() => {
        const fetchIDCard = async () => {
            try {
                const res = await fetch(getApiEndpoint('student/id-card'));
                if (res.ok) {
                    const data = await res.json();
                    const payload = data.payload || data || {};
                    const cardData = payload.idCard || payload.card || data.card || null;
                    const studentData = payload.student || data.student || null;
                    const tpl = payload.template || data.template || null;
                    setStudent(studentData);
                    setIdCard(cardData);
                    setTemplate(tpl);
                    setIsProvided(Boolean(payload.isProvided ?? data.isProvided ?? cardData));
                }
            }
            catch (error: any) {
                console.error('Error fetching ID card:', error);
            }
            finally {
                setLoading(false);
            }
        };
        fetchIDCard();
    }, [getApiEndpoint]);
    if (loading) {
        return <TenantLoader fullScreen={false}/>;
    }
    const cardNumber = idCard?.id_card_no || idCard?.card_number || `ID-${student?.registration_number || student?.id || 'STUDENT'}`;
    const issueDateFormatted = idCard?.issue_date ? new Date(idCard.issue_date).toLocaleDateString('en-GB') : 'Active Session';
    const expiryDateFormatted = idCard?.expiry_date ? new Date(idCard.expiry_date).toLocaleDateString('en-GB') : '31/12/2027';
    const cardReplacements: Record<string, any> = {
        '{{student_name}}': student?.name || 'Student Name',
        '{{registration_no}}': student?.registration_number || student?.registration_no || student?.student_unique_id || 'REG-0001',
        '{{roll_no}}': student?.roll || student?.roll_no || '01',
        '{{student_unique_id}}': student?.student_unique_id || student?.registration_number || 'STU-0001',
        '{{department_name}}': student?.department_name || '',
        '{{class_name}}': student?.class_name || 'Class',
        '{{section_name}}': student?.section_name || 'Sec A',
        '{{session_name}}': student?.session_name || '2026-2027',
        '{{blood_group}}': student?.blood_group || 'O+',
        '{{student_photo}}': student?.photo_url || student?.image || '/default-avatar.png',
        '{{card_number}}': cardNumber,
        '{{issue_date}}': issueDateFormatted,
        '{{valid_upto}}': expiryDateFormatted,
        '{{expiry_date}}': expiryDateFormatted,
        '{{emergency_contact}}': student?.emergency_phone || student?.number || website?.phone || '',
        '{{institution_name}}': website?.name || 'Educational Institution',
        '{{school_name}}': website?.name || 'Educational Institution',
        '{{institution_logo}}': website?.logo_url || website?.logo || '/school-logo.png',
        '{{school_logo}}': website?.logo_url || website?.logo || '/school-logo.png',
        '{{institution_address}}': website?.address || 'Main Campus',
        '{{institution_phone}}': website?.phone || '',
    };
    const isLandscape = template ? parseFloat(template.dimension_width || 54) >= parseFloat(template.dimension_height || 86) : false;
    const cardWidth = isLandscape ? '380px' : '240px';
    const cardHeight = isLandscape ? '240px' : '380px';
    const handleDownloadJpeg = async () => {
        setIsExporting(true);
        toast.loading('Exporting High-Res ID Card JPEG...', { id: 'card-export' });
        try {
            if (cardFrontRef.current) {
                await exportElementAsJpeg(cardFrontRef.current, `Student_ID_${student?.registration_number || 'card'}_Front`);
            }
            if (cardBackRef.current && (cardSideView === 'both' || cardSideView === 'back')) {
                await exportElementAsJpeg(cardBackRef.current, `Student_ID_${student?.registration_number || 'card'}_Back`);
            }
            toast.success('ID Card JPEG downloaded successfully!', { id: 'card-export' });
        }
        catch {
            toast.error('Failed to export JPEG.', { id: 'card-export' });
        }
        finally {
            setIsExporting(false);
        }
    };
    const handleDownloadPdf = async () => {
        setIsExporting(true);
        toast.loading('Generating Official ID Card PDF...', { id: 'card-export' });
        try {
            const target = cardFrontRef.current || cardBackRef.current;
            if (target) {
                await exportElementAsPdf(target, `Student_ID_${student?.registration_number || 'card'}`, {
                    widthMm: template?.dimension_width || 54,
                    heightMm: template?.dimension_height || 86,
                });
                toast.success('Official ID Card PDF downloaded!', { id: 'card-export' });
            }
        }
        catch {
            toast.error('Failed to export PDF.', { id: 'card-export' });
        }
        finally {
            setIsExporting(false);
        }
    };
    return (<div className="w-full space-y-4">
      <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>

          <h1 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
            {t("Student Identity Card")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t("Official institutional identity credentials for student authentication, library borrowing, and campus security access.")}</p>
        </div>

        {isProvided && student && (<div className="flex items-center gap-2 shrink-0">
            <button type="button" onClick={handleDownloadJpeg} disabled={isExporting} className="px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50">
              {t("Download JPEG")}</button>
            <button type="button" onClick={handleDownloadPdf} disabled={isExporting} className="px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50">
              {t("Download PDF")}</button>
            <button type="button" onClick={() => window.print()} className="px-3.5 py-1.5 rounded-md bg-primary hover:bg-primary-dark text-white text-xs font-medium shadow-xs transition-colors cursor-pointer">
              {t("Print ID Card")}</button>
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
                <span>{t("Reg")}{":"}{' '}<strong className="font-mono font-medium text-slate-700 dark:text-slate-300">{student.registration_number || student.registration_no}</strong></span>
                <span>•</span>
                <span>{t("Class")}{":"}{' '}<strong className="font-medium text-slate-700 dark:text-slate-300">{student.class_name} {student.section_name ? `(${student.section_name})` : ''}</strong></span>
                <span>•</span>
                <span>{t("Roll")}{":"}{' '}<strong className="font-medium text-slate-700 dark:text-slate-300">{student.roll || student.roll_no || 'N/A'}</strong></span>
              </div>
            </div>
          </div>

          <div>
            {isProvided ? (<span className="px-2.5 py-1 rounded bg-secondary/10 text-secondary-dark dark:text-secondary-light border border-secondary/30 text-[10px] font-semibold uppercase tracking-wider">
                {t("ID Card Active & Verified")}</span>) : (<span className="px-2.5 py-1 rounded bg-primary/10 text-primary-dark dark:text-primary-light border border-primary/30 text-[10px] font-semibold uppercase tracking-wider">
                {t("Pending Office Issuance")}</span>)}
          </div>
        </div>)}

      {isProvided && student ? (<div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-4 sm:p-5 flex flex-col items-center justify-center space-y-4">
            <div className="flex items-center justify-between w-full border-b border-slate-100 dark:border-slate-800 pb-3">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                {template?.name || 'Institutional Identity Card'}
              </span>
              <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded">
                <button type="button" onClick={() => setCardSideView('both')} className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer ${cardSideView === 'both' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs' : 'text-slate-500 dark:text-slate-400'}`}>
                  {t("Both")}</button>
                <button type="button" onClick={() => setCardSideView('front')} className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer ${cardSideView === 'front' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs' : 'text-slate-500 dark:text-slate-400'}`}>
                  {t("Front")}</button>
                <button type="button" onClick={() => setCardSideView('back')} className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer ${cardSideView === 'back' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs' : 'text-slate-500 dark:text-slate-400'}`}>
                  {t("Back")}</button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-4 p-4 bg-slate-50 dark:bg-slate-950/60 rounded-md w-full overflow-x-auto border border-slate-100 dark:border-slate-800">
              {(cardSideView === 'both' || cardSideView === 'front') && (<div className="flex flex-col items-center gap-1.5">
                  <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">{t("Card Front")}</span>
                  <div ref={cardFrontRef} className="rounded overflow-hidden shadow-xs bg-white border border-slate-200 dark:border-slate-700">
                    {template ? (<DocumentTemplateRenderer template={template} side="front" replacements={cardReplacements}/>) : (<div className="w-full h-full flex items-center justify-center p-4 text-center text-xs text-slate-400" style={{ width: cardWidth, height: cardHeight }}>
                        {t("Default ID Card Layout")}</div>)}
                  </div>
                </div>)}

              {(cardSideView === 'both' || cardSideView === 'back') && template && (<div className="flex flex-col items-center gap-1.5">
                  <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">{t("Card Back")}</span>
                  <div ref={cardBackRef} className="rounded overflow-hidden shadow-xs bg-white border border-slate-200 dark:border-slate-700">
                    <DocumentTemplateRenderer template={template} side="back" replacements={cardReplacements}/>
                  </div>
                </div>)}
            </div>
          </div>

          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-4 sm:p-5 space-y-3">
            <div>
              <h3 className="text-xs font-semibold text-slate-900 dark:text-white uppercase tracking-wider">
                {t("Identity Record Specifications")}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t("Certified institutional enrollment record")}</p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400 w-36">{t("Serial Number")}</td>
                    <td className="py-2.5 px-3 font-mono font-medium text-slate-900 dark:text-white">{cardNumber}</td>
                  </tr>
                  <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400">{t("Student Name")}</td>
                    <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-white">{student.name}</td>
                  </tr>
                  <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400">{t("Registration")}</td>
                    <td className="py-2.5 px-3 font-mono font-medium text-slate-800 dark:text-slate-200">{student.registration_number || student.registration_no}</td>
                  </tr>
                  <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400">{t("Class & Section")}</td>
                    <td className="py-2.5 px-3 font-medium text-slate-800 dark:text-slate-200">{student.class_name} {student.section_name ? `(${student.section_name})` : ''}</td>
                  </tr>
                  <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400">{t("Roll Number")}</td>
                    <td className="py-2.5 px-3 font-medium text-slate-800 dark:text-slate-200">{student.roll || student.roll_no || 'N/A'}</td>
                  </tr>
                  <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400">{t("Blood Group")}</td>
                    <td className="py-2.5 px-3 font-medium text-secondary">{student.blood_group || 'Not Specified'}</td>
                  </tr>
                  <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400">{t("Issue Date")}</td>
                    <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300 font-mono">{issueDateFormatted}</td>
                  </tr>
                  <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400">{t("Expiration Date")}</td>
                    <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300 font-mono">{expiryDateFormatted}</td>
                  </tr>
                  <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400">{t("Card Status")}</td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider bg-secondary/10 text-secondary-dark dark:text-secondary-light border border-secondary/30">
                        {t("Verified & Active")}</span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>) : (<div className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-10 text-center space-y-2">
          <h3 className="font-semibold text-slate-900 dark:text-white text-sm">{t("Student ID Card Not Issued Yet")}</h3>
          <p className="text-slate-500 dark:text-slate-400 text-xs max-w-sm mx-auto">
            {t("Your official student identity card has not been registered by the administration office yet. Please verify your admission profile with the registrar.")}</p>
        </div>)}
    </div>);
}
