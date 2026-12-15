'use client';
import React, { Suspense, useContext } from 'react';
import dynamic from 'next/dynamic';
import { ComponentConfig } from '@puckeditor/core';
import { FiLayers } from 'react-icons/fi';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import { useSafeHomeRouteParams } from 'src/component/themes/TenantRouteParamsContext';
import { resolveTailwindBoxStyle, TAILWIND_BOX_FIELDS } from 'src/lib/puck/tailwindStyleHelpers';
import useTranslation from 'next-translate/useTranslation';

const MODULE_LOADERS: Record<string, React.ComponentType<any>> = {
    'admission': dynamic(() => import('src/component/website/homeModules/AdmissionHubView')),
    'admission/apply': dynamic(() => import('src/component/website/homeModules/AdmissionApplyView')),
    'admission/admit-card': dynamic(() => import('src/component/website/homeModules/AdmissionAdmitCardView')),
    'admission/results': dynamic(() => import('src/component/website/homeModules/AdmissionResultsView')),
    'admission/upload/[id]': dynamic(() => import('src/component/website/homeModules/AdmissionUploadView')),
    'contact': dynamic(() => import('src/component/website/homeModules/ContactOfficeView')),
    'facilities/hostels/apply': dynamic(() => import('src/component/website/homeModules/HostelApplyView')),
    'pay': dynamic(() => import('src/component/website/homeModules/PayHubView')),
    'pay/admission-fees': dynamic(() => import('src/component/website/homeModules/PayAdmissionFeesView')),
    'pay/admission-fees/[id]': dynamic(() => import('src/component/website/homeModules/PayAdmissionFeeDetailView')),
    'pay/education-fees': dynamic(() => import('src/component/website/homeModules/PayEducationFeesView')),
    'pay/exam-fees': dynamic(() => import('src/component/website/homeModules/PayExamFeesView')),
    'pay/residential-fees': dynamic(() => import('src/component/website/homeModules/PayResidentialFeesView')),
    'results': dynamic(() => import('src/component/website/homeModules/ResultsHubView')),
    'results/academic': dynamic(() => import('src/component/website/homeModules/ResultsAcademicView')),
    'results/admission': dynamic(() => import('src/component/website/homeModules/ResultsAdmissionView')),
    'student-fees': dynamic(() => import('src/component/website/homeModules/StudentFeesView')),
    'verify-id-card': dynamic(() => import('src/component/website/homeModules/VerifyIdCardView')),
    'verify-student': dynamic(() => import('src/component/website/homeModules/VerifyStudentView')),
    'verify-tc': dynamic(() => import('src/component/website/homeModules/VerifyTcView')),
    'verify-testimonial': dynamic(() => import('src/component/website/homeModules/VerifyTestimonialView')),
    'courses': dynamic(() => import('src/component/website/courses/CourseCatalogClient'), { ssr: false }),
    'courses/[slug]': dynamic(() => import('src/component/website/courses/CourseDetailCheckoutClient'), { ssr: false }),
    'awards/[slug]': dynamic(() => import('src/component/website/homeModules/AwardDetailView')),
    'classes/[id]': dynamic(() => import('src/component/website/homeModules/ClassDetailView')),
    'club-news/[slug]': dynamic(() => import('src/component/website/homeModules/ClubNewsDetailView')),
    'clubs/[slug]': dynamic(() => import('src/component/website/homeModules/ClubDetailView')),
    'departments/[slug]': dynamic(() => import('src/component/website/homeModules/DepartmentDetailView')),
    'events/[slug]': dynamic(() => import('src/component/website/homeModules/EventDetailView')),
    'facilities/hostels/[id]': dynamic(() => import('src/component/website/homeModules/HostelDetailView')),
    'news/[slug]': dynamic(() => import('src/component/website/homeModules/NewsDetailView')),
    'notices/[slug]': dynamic(() => import('src/component/website/homeModules/NoticeDetailView')),
    'teachers/[username]': dynamic(() => import('src/component/website/homeModules/TeacherDetailView')),
};

export const CAMPUS_MODULE_OPTIONS = [
    { label: 'Admissions Hub (/admission)', value: 'admission' },
    { label: 'Admission Application Form (/admission/apply)', value: 'admission/apply' },
    { label: 'Admission Admit Card Download (/admission/admit-card)', value: 'admission/admit-card' },
    { label: 'Admission Merit Results (/admission/results)', value: 'admission/results' },
    { label: 'Admission Document Upload (/admission/upload/[id])', value: 'admission/upload/[id]' },
    { label: 'Campus Contact & Inquiry Form (/contact)', value: 'contact' },
    { label: 'Hostel Seat Application (/facilities/hostels/apply)', value: 'facilities/hostels/apply' },
    { label: 'Payment Portal Hub (/pay)', value: 'pay' },
    { label: 'Pay Admission Fees (/pay/admission-fees)', value: 'pay/admission-fees' },
    { label: 'Admission Fee Checkout (/pay/admission-fees/[id])', value: 'pay/admission-fees/[id]' },
    { label: 'Pay Education / Tuition Fees (/pay/education-fees)', value: 'pay/education-fees' },
    { label: 'Pay Examination Fees (/pay/exam-fees)', value: 'pay/exam-fees' },
    { label: 'Pay Residential / Hostel Fees (/pay/residential-fees)', value: 'pay/residential-fees' },
    { label: 'Results Portal Hub (/results)', value: 'results' },
    { label: 'Academic Exam Results Lookup (/results/academic)', value: 'results/academic' },
    { label: 'Admission Test Results Lookup (/results/admission)', value: 'results/admission' },
    { label: 'Student Fee Structure & Ledger (/student-fees)', value: 'student-fees' },
    { label: 'Verify Official ID Card (/verify-id-card)', value: 'verify-id-card' },
    { label: 'Verify Enrolled Student (/verify-student)', value: 'verify-student' },
    { label: 'Verify Transfer Certificate (/verify-tc)', value: 'verify-tc' },
    { label: 'Verify Testimonial (/verify-testimonial)', value: 'verify-testimonial' },
    { label: 'Course Catalog & Filters (/courses)', value: 'courses' },
    { label: 'Course Detail & Enrollment (/courses/[slug])', value: 'courses/[slug]' },
    { label: 'Detail View: Award (/awards/[slug])', value: 'awards/[slug]' },
    { label: 'Detail View: Class (/classes/[id])', value: 'classes/[id]' },
    { label: 'Detail View: Club News (/club-news/[slug])', value: 'club-news/[slug]' },
    { label: 'Detail View: Club (/clubs/[slug])', value: 'clubs/[slug]' },
    { label: 'Detail View: Department (/departments/[slug])', value: 'departments/[slug]' },
    { label: 'Detail View: Event (/events/[slug])', value: 'events/[slug]' },
    { label: 'Detail View: Hostel (/facilities/hostels/[id])', value: 'facilities/hostels/[id]' },
    { label: 'Detail View: News Article (/news/[slug])', value: 'news/[slug]' },
    { label: 'Detail View: Notice Circular (/notices/[slug])', value: 'notices/[slug]' },
    { label: 'Detail View: Teacher Profile (/teachers/[username])', value: 'teachers/[username]' },
];

export const CampusModuleBlock: ComponentConfig<any> = {
    label: 'Interactive Campus Module (Forms / Payments / Detail)',
    inline: true,
    fields: {
        headerSlot: { type: 'slot' },
        footerSlot: { type: 'slot' },
        moduleKey: {
            type: 'select',
            label: 'Interactive Module',
            options: CAMPUS_MODULE_OPTIONS,
        },
        customTitle: { type: 'text', label: 'Legacy Header Title (optional)' },
        customSubtitle: { type: 'textarea', label: 'Legacy Subtitle (optional)' },
        ...TAILWIND_BOX_FIELDS,
    },
    defaultProps: {
        headerSlot: [],
        footerSlot: [],
        moduleKey: 'admission/apply',
        customTitle: '',
        customSubtitle: '',
        tailwindClasses: '',
    },
    render: (props: any) => <CampusModuleRenderer {...props} />,
};

function CampusModuleRenderer(props: any) {
  const { t } = useTranslation('common');
    const tenantCtx = useContext<any>(TenantWebsiteContext);
    const routeParams = useSafeHomeRouteParams();
    const box = resolveTailwindBoxStyle(props, 'w-full');
    const key = String(props.moduleKey || '');
    const ModuleComponent = MODULE_LOADERS[key];
    const HeaderSlot = props.headerSlot;
    const FooterSlot = props.footerSlot;

    if (!tenantCtx?.getApiEndpoint) {
        const meta = CAMPUS_MODULE_OPTIONS.find((m) => m.value === key);
        return (
            <div ref={props.puck?.dragRef} className={`w-full max-w-5xl mx-auto my-6 p-8 rounded-2xl border-2 border-dashed border-primary/40 bg-primary/5 dark:bg-primary/10 text-center space-y-3 ${box.className}`} style={box.style}>
                {typeof HeaderSlot === 'function' ? (
                    <HeaderSlot minEmptyHeight={24} collisionAxis="y" className="flex flex-col gap-2" />
                ) : null}
                <div className="w-10 h-10 mx-auto rounded-xl bg-primary text-white flex items-center justify-center">
                    <FiLayers className="w-5 h-5" />
                </div>
                <div className="text-xs font-bold uppercase tracking-wider text-primary dark:text-primary-light">
                    {t("Interactive Portal Module")}{":"}{' '}{meta?.label || key}
                </div>
                {props.customTitle && <h3 className="text-lg font-semibold text-slate-900 dark:text-white">{props.customTitle}</h3>}
                <p className="text-xs text-slate-600 dark:text-slate-400 max-w-lg mx-auto">
                    {t("On the live campus website (or when a Preview Institution Domain is selected above), this renders the full interactive module connected to database APIs inside your custom Tailwind wrapper.")}</p>
                {typeof FooterSlot === 'function' ? (
                    <FooterSlot minEmptyHeight={20} collisionAxis="y" className="flex flex-col gap-2" />
                ) : null}
            </div>
        );
    }

    const extraProps: Record<string, any> = {};
    if (key === 'courses') extraProps.scope = 'public';
    if (key === 'courses/[slug]') extraProps.slug = routeParams.slug || '';

    return (
        <div ref={props.puck?.dragRef} className={box.className} style={box.style}>
            {typeof HeaderSlot === 'function' ? (
                <HeaderSlot minEmptyHeight={20} collisionAxis="y" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 flex flex-col gap-2" />
            ) : null}
            {(props.customTitle || props.customSubtitle) && (
                <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-2 space-y-1">
                    {props.customTitle && <h2 className="text-2xl font-serif font-semibold">{props.customTitle}</h2>}
                    {props.customSubtitle && <p className="text-xs sm:text-sm opacity-75">{props.customSubtitle}</p>}
                </div>
            )}
            {ModuleComponent ? (
                <Suspense fallback={<div className="p-12 flex justify-center"><div className="loader loader-sm" /></div>}>
                    <ModuleComponent {...extraProps} />
                </Suspense>
            ) : (
                <div className="p-8 text-center text-xs text-slate-500">
                    {t("Interactive module")}{" \""}{key}{"\" "}{t("is not configured")}{"."}</div>
            )}
            {typeof FooterSlot === 'function' ? (
                <FooterSlot minEmptyHeight={20} collisionAxis="y" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-6 flex flex-col gap-2" />
            ) : null}
        </div>
    );
}
