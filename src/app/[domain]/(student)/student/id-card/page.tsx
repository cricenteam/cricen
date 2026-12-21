'use client';
import React, { useEffect, useState, useRef } from 'react';
import { toast } from 'react-hot-toast';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import { exportElementAsPdf, exportMultipleCardsAsPdf } from 'src/lib/export/documentExporter';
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
    const handleDownloadPdf = async () => {
        setIsExporting(true);
        toast.loading('Generating Official ID Card PDF...', { id: 'card-export' });
        try {
            const options = {
                widthMm: template?.dimension_width || 54,
                heightMm: template?.dimension_height || 86,
                unit: template?.dimension_unit || 'mm',
            };
            const frontEl = cardFrontRef.current;
            const backEl = cardBackRef.current;
            if (cardSideView === 'both' && frontEl && backEl) {
                await exportMultipleCardsAsPdf([frontEl, backEl], `Student_ID_${student?.registration_number || 'card'}_DualSided`, options);
            } else {
                const target = cardSideView === 'back' ? (backEl || frontEl) : (frontEl || backEl);
                if (target) {
                    await exportElementAsPdf(target, `Student_ID_${student?.registration_number || 'card'}`, options);
                }
            }
            toast.success('Official ID Card PDF downloaded!', { id: 'card-export' });
        }
        catch {
            toast.error('Failed to export PDF.', { id: 'card-export' });
        }
        finally {
            setIsExporting(false);
        }
    };
    return (<div className="w-full space-y-4">
      <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
        <div>

          <h1 className="text-base sm:text-lg font-semibold text-fg tracking-tight">
            {t("Student Identity Card")}</h1>
          <p className="text-xs text-fg-muted mt-0.5">
            {t("Official institutional identity credentials for student authentication, library borrowing, and campus security access.")}</p>
        </div>

        {isProvided && student && (<div className="flex items-center gap-2 shrink-0">
            <button type="button" onClick={handleDownloadPdf} disabled={isExporting} className="magic-btn-secondary py-1.5 px-3 text-xs font-medium cursor-pointer disabled:opacity-50">
              {t("Download PDF")}</button>
            <button type="button" onClick={() => window.print()} className="magic-btn-primary py-1.5 px-3.5 text-xs font-medium shadow-xs cursor-pointer">
              {t("Print ID Card")}</button>
          </div>)}
      </div>

      {student && (<div className="w-full magic-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-md bg-primary-soft border border-primary-border text-primary flex items-center justify-center font-semibold text-sm shrink-0">
              {student.name ? student.name.charAt(0).toUpperCase() : 'S'}
            </div>
            <div>
              <h2 className="text-xs sm:text-sm font-semibold text-fg">{student.name}</h2>
              <div className="flex flex-wrap items-center gap-2 text-xs text-fg-muted mt-0.5">
                <span>{t("Reg")}{":"}{' '}<strong className="font-mono tabular-nums font-medium text-fg">{student.registration_number || student.registration_no}</strong></span>
                <span>•</span>
                <span>{t("Class")}{":"}{' '}<strong className="font-medium text-fg">{student.class_name} {student.section_name ? `(${student.section_name})` : ''}</strong></span>
                <span>•</span>
                <span>{t("Roll")}{":"}{' '}<strong className="font-medium text-fg tabular-nums">{student.roll || student.roll_no || 'N/A'}</strong></span>
              </div>
            </div>
          </div>

          <div>
            {isProvided ? (<span className="magic-pill-secondary text-[10px] font-semibold uppercase tracking-wider">
                {t("ID Card Active & Verified")}</span>) : (<span className="magic-pill-primary text-[10px] font-semibold uppercase tracking-wider">
                {t("Pending Office Issuance")}</span>)}
          </div>
        </div>)}

      {isProvided && student ? (<div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-7 magic-card p-4 sm:p-5 flex flex-col items-center justify-center space-y-4">
            <div className="flex items-center justify-between w-full border-b border-border pb-3">
              <span className="text-xs font-semibold text-fg">
                {template?.name || 'Institutional Identity Card'}
              </span>
              <div className="flex items-center gap-1 bg-surface-muted p-0.5 rounded border border-border">
                <button type="button" onClick={() => setCardSideView('both')} className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer ${cardSideView === 'both' ? 'bg-surface text-fg shadow-xs' : 'text-fg-muted hover:text-fg'}`}>
                  {t("Both")}</button>
                <button type="button" onClick={() => setCardSideView('front')} className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer ${cardSideView === 'front' ? 'bg-surface text-fg shadow-xs' : 'text-fg-muted hover:text-fg'}`}>
                  {t("Front")}</button>
                <button type="button" onClick={() => setCardSideView('back')} className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer ${cardSideView === 'back' ? 'bg-surface text-fg shadow-xs' : 'text-fg-muted hover:text-fg'}`}>
                  {t("Back")}</button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-4 p-4 bg-bg-subtle rounded-md w-full overflow-x-auto border border-border">
              {(cardSideView === 'both' || cardSideView === 'front') && (<div className="flex flex-col items-center gap-1.5">
                  <span className="text-[10px] font-medium uppercase tracking-wider text-fg-subtle">{t("Card Front")}</span>
                  <div ref={cardFrontRef} className="rounded overflow-hidden shadow-xs bg-light text-dark border border-border">
                    {template ? (<DocumentTemplateRenderer template={template} side="front" replacements={cardReplacements}/>) : (<div className="w-full h-full flex items-center justify-center p-4 text-center text-xs text-fg-subtle" style={{ width: cardWidth, height: cardHeight }}>
                        {t("Default ID Card Layout")}</div>)}
                  </div>
                </div>)}

              {(cardSideView === 'both' || cardSideView === 'back') && template && (<div className="flex flex-col items-center gap-1.5">
                  <span className="text-[10px] font-medium uppercase tracking-wider text-fg-subtle">{t("Card Back")}</span>
                  <div ref={cardBackRef} className="rounded overflow-hidden shadow-xs bg-light text-dark border border-border">
                    <DocumentTemplateRenderer template={template} side="back" replacements={cardReplacements}/>
                  </div>
                </div>)}
            </div>
          </div>

          <div className="lg:col-span-5 magic-card p-4 sm:p-5 space-y-3">
            <div>
              <h3 className="text-xs font-semibold text-fg uppercase tracking-wider">
                {t("Identity Record Specifications")}</h3>
              <p className="text-xs text-fg-muted">{t("Certified institutional enrollment record")}</p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <tbody className="divide-y divide-border">
                  <tr className="hover:bg-surface-hover">
                    <td className="py-2.5 px-3 text-fg-muted w-36">{t("Serial Number")}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums font-medium text-fg">{cardNumber}</td>
                  </tr>
                  <tr className="hover:bg-surface-hover">
                    <td className="py-2.5 px-3 text-fg-muted">{t("Student Name")}</td>
                    <td className="py-2.5 px-3 font-medium text-fg">{student.name}</td>
                  </tr>
                  <tr className="hover:bg-surface-hover">
                    <td className="py-2.5 px-3 text-fg-muted">{t("Registration")}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums font-medium text-fg">{student.registration_number || student.registration_no}</td>
                  </tr>
                  <tr className="hover:bg-surface-hover">
                    <td className="py-2.5 px-3 text-fg-muted">{t("Class & Section")}</td>
                    <td className="py-2.5 px-3 font-medium text-fg">{student.class_name} {student.section_name ? `(${student.section_name})` : ''}</td>
                  </tr>
                  <tr className="hover:bg-surface-hover">
                    <td className="py-2.5 px-3 text-fg-muted">{t("Roll Number")}</td>
                    <td className="py-2.5 px-3 font-medium text-fg tabular-nums">{student.roll || student.roll_no || 'N/A'}</td>
                  </tr>
                  <tr className="hover:bg-surface-hover">
                    <td className="py-2.5 px-3 text-fg-muted">{t("Blood Group")}</td>
                    <td className="py-2.5 px-3 font-medium text-secondary">{student.blood_group || 'Not Specified'}</td>
                  </tr>
                  <tr className="hover:bg-surface-hover">
                    <td className="py-2.5 px-3 text-fg-muted">{t("Issue Date")}</td>
                    <td className="py-2.5 px-3 text-fg-muted font-mono tabular-nums">{issueDateFormatted}</td>
                  </tr>
                  <tr className="hover:bg-surface-hover">
                    <td className="py-2.5 px-3 text-fg-muted">{t("Expiration Date")}</td>
                    <td className="py-2.5 px-3 text-fg-muted font-mono tabular-nums">{expiryDateFormatted}</td>
                  </tr>
                  <tr className="hover:bg-surface-hover">
                    <td className="py-2.5 px-3 text-fg-muted">{t("Card Status")}</td>
                    <td className="py-2.5 px-3">
                      <span className="magic-pill-secondary text-[10px] font-semibold uppercase tracking-wider">
                        {t("Verified & Active")}</span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>) : (<div className="w-full magic-card p-10 text-center space-y-2">
          <h3 className="font-semibold text-fg text-sm">{t("Student ID Card Not Issued Yet")}</h3>
          <p className="text-fg-muted text-xs max-w-sm mx-auto">
            {t("Your official student identity card has not been registered by the administration office yet. Please verify your admission profile with the registrar.")}</p>
        </div>)}
    </div>);
}
