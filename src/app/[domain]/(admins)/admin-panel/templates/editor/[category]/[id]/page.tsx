'use client';
import React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import { FiLock, FiArrowLeft } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';

const CATEGORY_BACK_ROUTE: Record<string, string> = {
    student_id_card: '/admin-panel/student-id-card-templates',
    teacher_id_card: '/admin-panel/teacher-id-card-templates',
    officer_id_card: '/admin-panel/officer-id-card-templates',
    club_member_card: '/admin-panel/club-member-card-templates',
    tc: '/admin-panel/tc-templates',
    testimonial: '/admin-panel/testimonial-templates',
    certificate: '/admin-panel/certificate-templates',
    payment_receipt: '/admin-panel/payment-receipt-templates',
    admit_card: '/admin-panel/admit-card-templates',
};

export default function AdminTemplateEditorRestrictedPage() {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const { tenantUrl } = useTenantWebsite();
    const category = decodeURIComponent(String(params?.category || 'student_id_card'));
    const backHref = tenantUrl(CATEGORY_BACK_ROUTE[category] || '/admin-panel/student-id-card-templates');

    return (
        <div className="min-h-screen w-full flex items-center justify-center p-6 bg-primary text-fg-muted">
            <div className="max-w-md w-full bg-primary border border-border rounded-2xl p-6 text-center space-y-4">
                <div className="w-12 h-12 mx-auto rounded-full bg-primary/15 text-primary-light flex items-center justify-center">
                    <FiLock className="w-5 h-5" />
                </div>
                <h1 className="text-base font-bold text-light">
                    {t("Template Design Restricted to Developers")}</h1>
                <p className="text-xs text-fg-subtle leading-relaxed">
                    {t("ID cards, admit cards, certificates, and document layouts can only be created or redesigned by authorized platform developers. Institution admin can select active templates and issue documents.")}</p>
                <div className="pt-2">
                    <Link
                        href={backHref}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary hover:bg-primary-dark text-light text-xs font-semibold transition-colors"
                    >
                        <FiArrowLeft className="w-3.5 h-3.5" />
                        <span>{t("Back to Templates Selection")}</span>
                    </Link>
                </div>
            </div>
        </div>
    );
}
