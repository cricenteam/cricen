'use client';
import React, { useEffect, useState, useRef } from 'react';
import { toast } from 'react-hot-toast';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import { exportElementAsJpeg, exportElementAsPdf } from 'src/lib/export/documentExporter';
import DocumentTemplateRenderer from 'src/component/templates/DocumentTemplateRenderer';
import { FiCreditCard, FiPrinter, FiCheckCircle, FiUser, FiDownload, FiLayers } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';
export default function TeacherIDCardPage() {
  const { t } = useTranslation('common');
    const { website, getApiEndpoint } = useTenantWebsite();
    const [teacher, setTeacher] = useState<any>(null);
    const [card, setCard] = useState<any>(null);
    const [template, setTemplate] = useState<any>(null);
    const [isProvided, setIsProvided] = useState<any>(false);
    const [loading, setLoading] = useState<any>(true);
    const [isExporting, setIsExporting] = useState<any>(false);
    const [cardSideView, setCardSideView] = useState<any>('both');
    const cardFrontRef = useRef<any>(null);
    const cardBackRef = useRef<any>(null);
    useEffect(() => {
        const fetchTeacherIDCard = async () => {
            try {
                const res = await fetch(getApiEndpoint('teacher/id-card'));
                if (res.ok) {
                    const data = await res.json();
                    if (data.success) {
                        setTeacher(data.teacher || null);
                        setCard(data.card || null);
                        setTemplate(data.template || null);
                        setIsProvided(Boolean(data.isProvided ?? data.card));
                    }
                }
            }
            catch (error: any) {
                console.error('Error fetching teacher ID card:', error);
            }
            finally {
                setLoading(false);
            }
        };
        fetchTeacherIDCard();
    }, [getApiEndpoint]);
    if (loading) {
        return <TenantLoader fullScreen={false}/>;
    }
    const cardNumber = card?.card_number || `TCH-${teacher?.id || 'FACULTY'}`;
    const issueDateFormatted = card?.issue_date ? new Date(card.issue_date).toLocaleDateString('en-GB') : 'Active Session';
    const expiryDateFormatted = card?.valid_upto || (card?.expiry_date ? new Date(card.expiry_date).toLocaleDateString('en-GB') : 'December 2028');
    const cardReplacements: Record<string, any> = {
        '{{teacher_name}}': teacher?.name || 'Faculty Member',
        '{{name}}': teacher?.name || 'Faculty Member',
        '{{designation}}': teacher?.designation_title || teacher?.designation || 'Lecturer / Teacher',
        '{{designation_title}}': teacher?.designation_title || teacher?.designation || 'Lecturer / Teacher',
        '{{department}}': teacher?.department_name || 'Academic Faculty',
        '{{department_name}}': teacher?.department_name || 'Academic Faculty',
        '{{employee_id}}': cardNumber,
        '{{card_number}}': cardNumber,
        '{{phone}}': teacher?.phone || teacher?.number || teacher?.emergency_contact || '',
        '{{blood_group}}': teacher?.blood_group || 'O+',
        '{{teacher_photo}}': teacher?.photo_url || '/default-avatar.png',
        '{{photo_url}}': teacher?.photo_url || '/default-avatar.png',
        '{{issue_date}}': issueDateFormatted,
        '{{valid_upto}}': expiryDateFormatted,
        '{{expiry_date}}': expiryDateFormatted,
        '{{emergency_contact}}': teacher?.emergency_contact || teacher?.phone || teacher?.number || website?.phone || '',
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
                await exportElementAsJpeg(cardFrontRef.current, `Teacher_ID_${teacher?.name || 'faculty'}_Front`);
            }
            if (cardBackRef.current && (cardSideView === 'both' || cardSideView === 'back')) {
                await exportElementAsJpeg(cardBackRef.current, `Teacher_ID_${teacher?.name || 'faculty'}_Back`);
            }
            toast.success('Teacher ID Card JPEG downloaded successfully!', { id: 'card-export' });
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
                await exportElementAsPdf(target, `Teacher_ID_${teacher?.name || 'faculty'}`, {
                    widthMm: template?.dimension_width || 54,
                    heightMm: template?.dimension_height || 86,
                });
                toast.success('Official Teacher ID Card PDF downloaded!', { id: 'card-export' });
            }
        }
        catch {
            toast.error('Failed to export PDF.', { id: 'card-export' });
        }
        finally {
            setIsExporting(false);
        }
    };
    const handlePrint = () => {
        window.print();
    };
    return (<div className="flex flex-col gap-6 w-full pb-12 animate-fade-up">
      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/70 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-primary text-xs font-bold uppercase tracking-wider mb-1">
            <FiCreditCard /> {t("Faculty Identity & Campus Pass")}</div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">{t("Teacher Identity Card")}</h1>
          <p className="text-slate-500 text-xs sm:text-sm font-normal mt-1">
            {t("Official institutional faculty identity credential for campus authentication, department access, and academic identification.")}</p>
        </div>

        {isProvided && teacher && (<div className="flex flex-wrap items-center gap-2 shrink-0">
            <button onClick={handleDownloadJpeg} disabled={isExporting} className="flex items-center justify-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs rounded-xl transition-all cursor-pointer disabled:opacity-50">
              <FiDownload className="text-xs"/> {t("JPEG")}</button>
            <button onClick={handleDownloadPdf} disabled={isExporting} className="flex items-center justify-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition-all cursor-pointer disabled:opacity-50">
              <FiDownload className="text-xs"/> {t("PDF")}</button>
            <button onClick={handlePrint} className="flex items-center justify-center gap-1.5 px-4 py-2 bg-primary hover:bg-primary-dark text-white font-bold text-xs rounded-xl shadow-xs transition-all cursor-pointer">
              <FiPrinter className="text-xs"/> {t("Print Card")}</button>
          </div>)}
      </div>

      {teacher && (<div className="bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-primary/10 text-primary rounded-2xl flex items-center justify-center font-bold text-lg border border-primary/25 shrink-0 overflow-hidden">
              {teacher.photo_url ? (<img src={teacher.photo_url} alt={teacher.name} className="w-full h-full object-cover"/>) : teacher.name ? (teacher.name.charAt(0).toUpperCase()) : (<FiUser />)}
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-800 dark:text-white">{teacher.name}</h2>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-1">
                <span>{t("Employee ID")}{":"}{' '}<strong className="text-slate-800 dark:text-slate-200 font-mono">{cardNumber}</strong></span>
                <span>{t("&bull")}{";"}</span>
                <span>{t("Designation")}{":"}{' '}<strong className="text-slate-800 dark:text-slate-200">{teacher.designation_title || 'Faculty Member'}</strong></span>
                <span>{t("&bull")}{";"}</span>
                <span>{t("Department")}{":"}{' '}<strong className="text-slate-800 dark:text-slate-200">{teacher.department_name || 'General'}</strong></span>
              </div>
            </div>
          </div>

          <div>
            {isProvided ? (
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-secondary/10 text-secondary-dark dark:text-secondary-light border border-secondary/30 rounded-full text-xs font-bold">
                <FiCheckCircle className="text-secondary text-sm"/> {t("Faculty ID Active")}</span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-primary/10 text-primary-dark dark:text-primary-light border border-primary/30 rounded-full text-xs font-bold">
                {t("Pending Office Issuance")}</span>
            )}
          </div>
        </div>)}

      {isProvided && teacher ? (<div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-3xl p-6 sm:p-8 flex flex-col items-center justify-center shadow-xs space-y-4">
            <div className="flex items-center justify-between w-full border-b border-slate-100 dark:border-slate-800 pb-3">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1">
                <FiLayers className="text-primary"/>
                {template?.name || 'Institutional Teacher ID Card'}
              </span>
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
                <button type="button" onClick={() => setCardSideView('both')} className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer ${cardSideView === 'both' ? 'bg-white shadow-xs text-slate-900' : 'text-slate-500'}`}>
                  {t("Both")}</button>
                <button type="button" onClick={() => setCardSideView('front')} className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer ${cardSideView === 'front' ? 'bg-white shadow-xs text-slate-900' : 'text-slate-500'}`}>
                  {t("Front")}</button>
                <button type="button" onClick={() => setCardSideView('back')} className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer ${cardSideView === 'back' ? 'bg-white shadow-xs text-slate-900' : 'text-slate-500'}`}>
                  {t("Back")}</button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-4 p-4 bg-slate-50 dark:bg-slate-950/60 rounded-2xl w-full overflow-x-auto">
              {(cardSideView === 'both' || cardSideView === 'front') && (<div className="flex flex-col items-center gap-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{t("Front")}</span>
                  <div ref={cardFrontRef} className="rounded overflow-hidden shadow-md bg-white border border-slate-200">
                    {template ? (<DocumentTemplateRenderer template={template} side="front" replacements={cardReplacements}/>) : (<div className="w-full h-full flex items-center justify-center p-4 text-center text-xs text-slate-400" style={{ width: cardWidth, height: cardHeight }}>
                        {t("Default Teacher ID Layout")}</div>)}
                  </div>
                </div>)}

              {(cardSideView === 'both' || cardSideView === 'back') && template && (<div className="flex flex-col items-center gap-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{t("Back")}</span>
                  <div ref={cardBackRef} className="rounded overflow-hidden shadow-md bg-white border border-slate-200">
                    <DocumentTemplateRenderer template={template} side="back" replacements={cardReplacements}/>
                  </div>
                </div>)}
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200/70 rounded-3xl p-6 sm:p-8 shadow-xs flex flex-col gap-4">
            <div>
              <h3 className="text-base font-bold text-slate-800">{t("Faculty Credential Parameters")}</h3>
              <p className="text-xs text-slate-400 font-medium">{t("Verified institution faculty identification record")}</p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <tbody className="divide-y divide-slate-100">
                  <tr className="hover:bg-slate-50/60">
                    <td className="py-2.5 px-3 font-semibold text-slate-400 w-36">{t("Faculty Serial No")}</td>
                    <td className="py-2.5 px-3 font-mono font-bold text-slate-800">{cardNumber}</td>
                  </tr>
                  <tr className="hover:bg-slate-50/60">
                    <td className="py-2.5 px-3 font-semibold text-slate-400">{t("Teacher Name")}</td>
                    <td className="py-2.5 px-3 font-bold text-slate-800">{teacher.name}</td>
                  </tr>
                  <tr className="hover:bg-slate-50/60">
                    <td className="py-2.5 px-3 font-semibold text-slate-400">{t("Designation")}</td>
                    <td className="py-2.5 px-3 font-medium text-slate-800">{teacher.designation_title || 'Faculty Member'}</td>
                  </tr>
                  <tr className="hover:bg-slate-50/60">
                    <td className="py-2.5 px-3 font-semibold text-slate-400">{t("Department")}</td>
                    <td className="py-2.5 px-3 font-medium text-slate-800">{teacher.department_name || 'General'}</td>
                  </tr>
                  <tr className="hover:bg-slate-50/60">
                    <td className="py-2.5 px-3 font-semibold text-slate-400">{t("Phone")}</td>
                    <td className="py-2.5 px-3 font-mono text-slate-700">{teacher.number || '—'}</td>
                  </tr>
                  <tr className="hover:bg-slate-50/60">
                    <td className="py-2.5 px-3 font-semibold text-slate-400">{t("Blood Group")}</td>
                    <td className="py-2.5 px-3 font-bold text-primary">{teacher.blood_group || 'Not Specified'}</td>
                  </tr>
                  <tr className="hover:bg-slate-50/60">
                    <td className="py-2.5 px-3 font-semibold text-slate-400">{t("Issue Date")}</td>
                    <td className="py-2.5 px-3 font-medium text-slate-700">{issueDateFormatted}</td>
                  </tr>
                  <tr className="hover:bg-slate-50/60">
                    <td className="py-2.5 px-3 font-semibold text-slate-400">{t("Expiration Date")}</td>
                    <td className="py-2.5 px-3 font-medium text-slate-700">{expiryDateFormatted}</td>
                  </tr>
                  <tr className="hover:bg-slate-50/60">
                    <td className="py-2.5 px-3 font-semibold text-slate-400">{t("Status")}</td>
                    <td className="py-2.5 px-3">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-secondary/10 text-secondary-dark border border-secondary/30">
                        <FiCheckCircle className="text-[10px]"/> {t("Verified & Active")}</span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>) : (<div className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center space-y-2">
          <h3 className="font-semibold text-slate-900 dark:text-white text-sm">{t("Teacher ID Card Not Issued Yet")}</h3>
          <p className="text-slate-500 dark:text-slate-400 text-xs max-w-sm mx-auto">
            {t("Your official institutional teacher ID card has not been registered by the administration office yet.")}</p>
        </div>)}
    </div>);
}
