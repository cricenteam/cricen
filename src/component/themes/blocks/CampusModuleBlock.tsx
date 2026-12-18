'use client';
import React, { Suspense, useContext } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { ComponentConfig } from '@puckeditor/core';
import {
    FiArrowRight,
    FiAward,
    FiBookOpen,
    FiCalendar,
    FiCheckCircle,
    FiCreditCard,
    FiFileText,
    FiHome,
    FiLayers,
    FiMail,
    FiMapPin,
    FiPhone,
    FiSearch,
    FiShield,
    FiUser,
    FiUsers,
} from 'react-icons/fi';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import { useSafeHomeRouteParams } from 'src/component/themes/TenantRouteParamsContext';
import { useThemeCardStyle } from 'src/component/themes/TenantThemeContext';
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

function ModuleThemePreviewFallback({
    moduleKey,
    customTitle,
    customSubtitle,
    tenantCtx,
    routeParams,
}: {
    moduleKey: string;
    customTitle?: string;
    customSubtitle?: string;
    tenantCtx: any;
    routeParams: Record<string, string>;
}) {
    const { t } = useTranslation('common');
    const cardStyleInfo = useThemeCardStyle();
    const resolveHref = (path: string) => (tenantCtx?.tenantUrl ? tenantCtx.tenantUrl(path) : path);
    const schoolName = tenantCtx?.website?.name || tenantCtx?.websiteSettings?.school_name || 'Campus Portal';
    const phone = tenantCtx?.website?.contact_phone || '+880 1700-000000';
    const email = tenantCtx?.website?.contact_email || 'admissions@campus.edu';
    const address = tenantCtx?.website?.address || '120 Academic Avenue, Knowledge Park';
    const cardCls = `bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs ${cardStyleInfo.cardClassName}`;

    if (moduleKey === 'admission') {
        const circulars = [
            { title: 'Higher Secondary (HSC) Science & Humanities — 2026 Intake', deadline: '2026-07-15', fee: 'BDT 550', seats: 320 },
            { title: 'Middle & Secondary Academic Admission — Session 2026', deadline: '2026-06-30', fee: 'BDT 400', seats: 180 },
        ];
        return (
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
                <div className="space-y-2 border-b border-slate-200 dark:border-slate-800 pb-6">
                    <span className="text-[11px] uppercase tracking-[0.2em] font-bold text-primary">{t('Admissions Hub')}</span>
                    <h1 className="text-3xl font-sans font-bold text-slate-900 dark:text-white">{customTitle || t('Campus Admissions & Enrollment')}</h1>
                    <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">{customSubtitle || t('Explore open admission circulars, apply online, download admit cards, and verify published merit results.')}</p>
                    <div className="flex flex-wrap gap-2 pt-2">
                        <Link href={resolveHref('/admission/apply')} className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-semibold">{t('Apply Online')}</Link>
                        <Link href={resolveHref('/admission/admit-card')} className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold">{t('Admit Card')}</Link>
                        <Link href={resolveHref('/admission/results')} className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold">{t('Merit Results')}</Link>
                    </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {circulars.map((c, idx) => (
                        <div key={idx} className={cardCls} style={cardStyleInfo.cardStyle}>
                            <div className="flex items-center justify-between gap-2 mb-2">
                                <span className="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-primary/10 text-primary">{t('Open Circular')}</span>
                                <span className="text-xs font-mono text-slate-500">{c.seats} Seats</span>
                            </div>
                            <h3 className="text-base font-semibold text-slate-900 dark:text-white">{c.title}</h3>
                            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                                <span>{t('Deadline')}: {c.deadline}</span>
                                <span className="font-semibold text-secondary">{c.fee}</span>
                            </div>
                            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                                <Link href={resolveHref('/admission/apply')} className="text-xs font-semibold text-primary inline-flex items-center gap-1 hover:underline">
                                    <span>{t('Submit Application')}</span>
                                    <FiArrowRight className="w-3.5 h-3.5" />
                                </Link>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    if (moduleKey === 'admission/apply' || moduleKey === 'facilities/hostels/apply' || moduleKey === 'admission/upload/[id]') {
        const isHostel = moduleKey === 'facilities/hostels/apply';
        return (
            <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
                <div className="space-y-1">
                    <span className="text-[11px] uppercase tracking-[0.2em] font-bold text-primary">{isHostel ? t('Residential Application') : t('Online Admission Form')}</span>
                    <h1 className="text-2xl sm:text-3xl font-sans font-bold text-slate-900 dark:text-white">
                        {customTitle || (isHostel ? t('Apply for Campus Hostel Seat') : t('Submit Admission Application'))}
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                        {customSubtitle || t('Interactive student form connected to campus admission records in live deployment.')}
                    </p>
                </div>
                <div className={cardCls} style={cardStyleInfo.cardStyle}>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                        <div className="space-y-1">
                            <label className="font-semibold text-slate-700 dark:text-slate-300">{t('Full Name')}</label>
                            <input readOnly value="Amina Rahman" className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                        </div>
                        <div className="space-y-1">
                            <label className="font-semibold text-slate-700 dark:text-slate-300">{isHostel ? t('Student ID') : t('Applicant Email')}</label>
                            <input readOnly value={isHostel ? 'STD-2026-0142' : 'applicant@example.edu'} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                        </div>
                        <div className="space-y-1">
                            <label className="font-semibold text-slate-700 dark:text-slate-300">{isHostel ? t('Preferred Residence Hall') : t('Target Program / Class')}</label>
                            <input readOnly value={isHostel ? 'North Scholar Hall' : 'Science — Grade XI'} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                        </div>
                        <div className="space-y-1">
                            <label className="font-semibold text-slate-700 dark:text-slate-300">{t('Guardian Phone')}</label>
                            <input readOnly value="+880 1700-112233" className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                        </div>
                    </div>
                    <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                        <span className="text-[11px] text-slate-500">{t('Preview mode — form submission activates on live campus domain')}</span>
                        <button type="button" disabled className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-semibold opacity-90">
                            {t('Proceed & Submit')}
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    if (moduleKey === 'pay' || moduleKey.startsWith('pay/') || moduleKey === 'student-fees') {
        const feeOptions = [
            { title: 'Education & Tuition Fees', desc: 'Monthly tuition, lab dues, and semester charges', href: '/pay/education-fees', badge: 'Monthly' },
            { title: 'Admission Fee Checkout', desc: 'Admission circular & enrollment confirmation fee', href: '/pay/admission-fees', badge: 'Admissions' },
            { title: 'Examination Fees', desc: 'Regular & improvement exam form fill-up fee', href: '/pay/exam-fees', badge: 'Exams' },
            { title: 'Residential Hostel Fees', desc: 'Hall seat allocation and dining dues', href: '/pay/residential-fees', badge: 'Hostels' },
        ];
        return (
            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
                <div className="space-y-1">
                    <span className="text-[11px] uppercase tracking-[0.2em] font-bold text-primary">{t('Campus Finance Portal')}</span>
                    <h1 className="text-2xl sm:text-3xl font-sans font-bold text-slate-900 dark:text-white">{customTitle || t('Online Fee Payments & Student Ledger')}</h1>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">{customSubtitle || t('Verify student ID invoices and complete instant gateway payments.')}</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {feeOptions.map((item) => (
                        <Link key={item.href} href={resolveHref(item.href)} className={`${cardCls} hover:border-primary transition-colors block`} style={cardStyleInfo.cardStyle}>
                            <div className="flex items-center justify-between gap-2 mb-2">
                                <span className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center"><FiCreditCard className="w-4 h-4" /></span>
                                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-secondary/10 text-secondary">{t(item.badge)}</span>
                            </div>
                            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{t(item.title)}</h3>
                            <p className="text-xs text-slate-500 mt-1">{t(item.desc)}</p>
                        </Link>
                    ))}
                </div>
            </div>
        );
    }

    if (moduleKey === 'contact') {
        return (
            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 md:grid-cols-5 gap-6">
                <div className={`${cardCls} md:col-span-2 space-y-4`} style={cardStyleInfo.cardStyle}>
                    <span className="text-[11px] uppercase tracking-[0.2em] font-bold text-primary">{t('Contact Office')}</span>
                    <h2 className="text-xl font-sans font-bold text-slate-900 dark:text-white">{schoolName}</h2>
                    <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300">
                        <div className="flex items-center gap-2"><FiPhone className="w-4 h-4 text-primary shrink-0" /><span>{phone}</span></div>
                        <div className="flex items-center gap-2"><FiMail className="w-4 h-4 text-primary shrink-0" /><span>{email}</span></div>
                        <div className="flex items-start gap-2"><FiMapPin className="w-4 h-4 text-primary shrink-0 mt-0.5" /><span>{address}</span></div>
                    </div>
                </div>
                <div className={`${cardCls} md:col-span-3 space-y-4`} style={cardStyleInfo.cardStyle}>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white">{t('Send an Inquiry')}</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <input readOnly value="Guardian Name" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                        <input readOnly value="email@domain.com" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                    </div>
                    <textarea readOnly rows={3} value="Inquiry regarding session enrollment and scholarship assessment schedule." className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs" />
                    <button type="button" disabled className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-semibold opacity-90">{t('Send Message')}</button>
                </div>
            </div>
        );
    }

    if (moduleKey === 'courses' || moduleKey === 'courses/[slug]') {
        const sampleCourses = [
            { slug: 'python-data-science', title: 'Applied Computing & Data Foundations', track: 'STEM Track', price: 'BDT 1,500', seats: '42 / 50' },
            { slug: 'academic-writing-research', title: 'Academic Research & Technical Writing', track: 'Humanities', price: 'Free / Open', seats: '60 Seats' },
            { slug: 'olympiad-math-mastery', title: 'Quantitative Mathematics Seminar', track: 'Competitions', price: 'BDT 1,200', seats: '28 / 35' },
        ];
        return (
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
                <div className="space-y-1">
                    <span className="text-[11px] uppercase tracking-[0.2em] font-bold text-primary">{t('Campus Courses')}</span>
                    <h1 className="text-2xl sm:text-3xl font-sans font-bold text-slate-900 dark:text-white">
                        {moduleKey === 'courses/[slug]' ? `Course Preview (${routeParams?.slug || 'featured-course'})` : t('Published Courses & Skill Programs')}
                    </h1>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    {sampleCourses.map((c) => (
                        <div key={c.slug} className={cardCls} style={cardStyleInfo.cardStyle}>
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                                <FiBookOpen className="w-3 h-3" /> {c.track}
                            </span>
                            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mt-2">{c.title}</h3>
                            <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                                <span>{c.seats}</span>
                                <span className="font-bold text-secondary">{c.price}</span>
                            </div>
                            <Link href={resolveHref(`/courses/${c.slug}`)} className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
                                <span>{t('View Course')}</span>
                                <FiArrowRight className="w-3.5 h-3.5" />
                            </Link>
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    if (moduleKey.startsWith('results') || moduleKey.startsWith('verify-') || moduleKey === 'admission/admit-card' || moduleKey === 'admission/results') {
        const isVerify = moduleKey.startsWith('verify-');
        return (
            <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
                <div className={cardCls} style={cardStyleInfo.cardStyle}>
                    <div className="flex items-center gap-2 text-primary text-xs font-bold uppercase tracking-wider">
                        {isVerify ? <FiShield className="w-4 h-4" /> : <FiSearch className="w-4 h-4" />}
                        <span>{isVerify ? t('Official Document Verification') : t('Academic & Admission Results Portal')}</span>
                    </div>
                    <h2 className="text-xl sm:text-2xl font-sans font-bold text-slate-900 dark:text-white mt-1">
                        {customTitle || t('Lookup Published Institutional Record')}
                    </h2>
                    <div className="mt-4 flex flex-col sm:flex-row gap-2">
                        <input readOnly value="REG-2026-00418" className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono" />
                        <button type="button" disabled className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-semibold opacity-90">{t('Verify & View')}</button>
                    </div>
                    <div className="mt-5 p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs space-y-1.5">
                        <div className="flex items-center justify-between">
                            <span className="font-semibold text-slate-900 dark:text-white inline-flex items-center gap-1.5"><FiCheckCircle className="w-3.5 h-3.5 text-secondary" /> {t('Sample Verified Output')}</span>
                            <span className="font-mono text-[11px] text-secondary font-bold">VALID</span>
                        </div>
                        <p className="text-slate-500">{t('Displays live student grade sheets, admit cards, transfer certificates, or ID card verification records on published tenant sites.')}</p>
                    </div>
                </div>
            </div>
        );
    }

    const detailVal = routeParams?.slug || routeParams?.id || routeParams?.username || 'sample-record';
    const IconComp = moduleKey.startsWith('awards')
        ? FiAward
        : moduleKey.startsWith('events')
            ? FiCalendar
            : moduleKey.startsWith('teachers')
                ? FiUser
                : moduleKey.startsWith('clubs')
                    ? FiUsers
                    : moduleKey.startsWith('facilities')
                        ? FiHome
                        : FiFileText;
    return (
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
            <div className={cardCls} style={cardStyleInfo.cardStyle}>
                <div className="flex items-center gap-2 text-primary text-xs font-bold uppercase tracking-wider">
                    <IconComp className="w-4 h-4" />
                    <span>{CAMPUS_MODULE_OPTIONS.find((m) => m.value === moduleKey)?.label || moduleKey}</span>
                </div>
                <h2 className="text-2xl font-sans font-bold text-slate-900 dark:text-white mt-2">
                    {customTitle || `${schoolName} — ${detailVal}`}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                    {customSubtitle || t('Complete record details load dynamically from the institution database when deployed on a live campus subdomain.')}
                </p>
            </div>
        </div>
    );
}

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
        if (tenantCtx?.isPreview && !props.puck?.isEditing) {
            return (
                <div ref={props.puck?.dragRef} className={box.className} style={box.style}>
                    {typeof HeaderSlot === 'function' ? (
                        <HeaderSlot minEmptyHeight={0} collisionAxis="y" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 flex flex-col gap-2" />
                    ) : null}
                    <ModuleThemePreviewFallback
                        moduleKey={key}
                        customTitle={props.customTitle}
                        customSubtitle={props.customSubtitle}
                        tenantCtx={tenantCtx}
                        routeParams={routeParams}
                    />
                    {typeof FooterSlot === 'function' ? (
                        <FooterSlot minEmptyHeight={0} collisionAxis="y" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-6 flex flex-col gap-2" />
                    ) : null}
                </div>
            );
        }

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
                    {t('Interactive Portal Module')}{': '}{meta?.label || key}
                </div>
                {props.customTitle && <h3 className="text-lg font-semibold text-slate-900 dark:text-white">{props.customTitle}</h3>}
                <p className="text-xs text-slate-600 dark:text-slate-400 max-w-lg mx-auto">
                    {t('On the live campus website (or when a Preview Institution Domain is selected above), this renders the full interactive module connected to database APIs inside your custom Tailwind wrapper.')}
                </p>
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
                    {props.customTitle && <h2 className="text-2xl font-sans font-semibold">{props.customTitle}</h2>}
                    {props.customSubtitle && <p className="text-xs sm:text-sm opacity-75">{props.customSubtitle}</p>}
                </div>
            )}
            {ModuleComponent ? (
                <Suspense fallback={<div className="p-12 flex justify-center"><div className="loader loader-sm" /></div>}>
                    <ModuleComponent {...extraProps} />
                </Suspense>
            ) : (
                <div className="p-8 text-center text-xs text-slate-500">
                    {t('Interactive module')}{' "'}{key}{'" '}{t('is not configured')}{'.'}
                </div>
            )}
            {typeof FooterSlot === 'function' ? (
                <FooterSlot minEmptyHeight={20} collisionAxis="y" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-6 flex flex-col gap-2" />
            ) : null}
        </div>
    );
}
