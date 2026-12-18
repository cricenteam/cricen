import {
    DEFAULT_CARD_STYLES,
    DEFAULT_DESIGN_TOKENS,
    PuckDataShape,
    ThemeCardStyles,
    ThemeDesignTokens,
} from './types';
import { ALL_HOME_PAGE_BLUEPRINTS } from './homePagesPreset';

export interface ThemeStarterBlueprint {
    key: string;
    label: string;
    category: string;
    description: string;
    design_tokens: ThemeDesignTokens;
    card_styles: ThemeCardStyles;
    navbar_data: PuckDataShape;
    footer_data: PuckDataShape;
    sidebar_data: PuckDataShape;
    pages: Array<{
        title: string;
        slug: string;
        page_type: string;
        is_homepage: boolean;
        puck_data: PuckDataShape;
    }>;
}

export const DEFAULT_STARTER_NAVBAR_DATA: PuckDataShape = {
    root: { props: {} },
    content: [
        {
            type: 'NavbarHeaderBlock',
            props: {
                id: 'navbar-main-1',
                topSlot: [
                    {
                        type: 'NavbarAnnouncementBlock',
                        props: {
                            id: 'nav-ann-1',
                            message: '',
                            ctaText: '',
                            ctaHref: '',
                            bgColor: 'var(--primary-dark)',
                            textColor: '#ffffff',
                            content: [
                                {
                                    type: 'TailwindTextBlock',
                                    props: {
                                        id: 'nav-ann-txt-1',
                                        text: 'Admissions Open for Upcoming Academic Session — Apply Online Today',
                                        fontSizeClass: 'text-xs',
                                        fontWeightClass: 'font-medium',
                                        textColor: '#ffffff',
                                        paddingClass: 'p-0',
                                        widthSpanClass: 'w-auto',
                                    },
                                },
                                {
                                    type: 'TailwindButton',
                                    props: {
                                        id: 'nav-ann-btn-1',
                                        label: 'Apply Online',
                                        href: '/admission/apply',
                                        variant: 'outline-light',
                                        size: 'sm',
                                        tailwindClasses: '',
                                    },
                                },
                            ],
                        },
                    },
                ],
                leftSlot: [
                    { type: 'NavbarBrandElement', props: { id: 'nav-brand-1', customName: '', showLogo: true, showName: true } },
                ],
                centerSlot: [],
                rightSlot: [
                    { type: 'NavbarThemeToggleElement', props: { id: 'nav-theme-1' } },
                    { type: 'TailwindButton', props: { id: 'nav-stu-1', label: 'Student Portal', href: '/auth/student', variant: 'outline-light', size: 'sm', tailwindClasses: 'hidden md:inline-flex' } },
                    { type: 'TailwindButton', props: { id: 'nav-login-1', label: 'Login', href: '/auth/access', variant: 'white', size: 'sm', tailwindClasses: 'hidden md:inline-flex' } },
                    { type: 'TailwindButton', props: { id: 'nav-cta-1', label: 'Apply Online', href: '/admission/apply', variant: 'secondary', size: 'sm' } },
                    { type: 'NavbarMobileMenuButtonElement', props: { id: 'nav-mob-1', alwaysShow: false } },
                ],
                bottomSlot: [
                    { type: 'NavbarLinkItemElement', props: { id: 'nav-link-home', label: 'Home', href: '/', group: 'none' } },
                    { type: 'NavbarLinkItemElement', props: { id: 'nav-link-about', label: 'About', href: '/about', group: 'about' } },
                    { type: 'NavbarLinkItemElement', props: { id: 'nav-link-acad', label: 'Academics', href: '/departments', group: 'academic_primary' } },
                    { type: 'NavbarLinkItemElement', props: { id: 'nav-link-classes', label: 'Classes', href: '/classes', group: 'none' } },
                    { type: 'NavbarLinkItemElement', props: { id: 'nav-link-courses', label: 'Courses', href: '/courses', group: 'none' } },
                    { type: 'NavbarLinkItemElement', props: { id: 'nav-link-teachers', label: 'Teachers', href: '/teachers', group: 'none' } },
                    { type: 'NavbarLinkItemElement', props: { id: 'nav-link-adm', label: 'Admission', href: '/admission', group: 'none' } },
                    { type: 'NavbarLinkItemElement', props: { id: 'nav-link-notices', label: 'Notices', href: '/notices', group: 'none' } },
                    { type: 'NavbarLinkItemElement', props: { id: 'nav-link-events', label: 'Events', href: '/events', group: 'none' } },
                    { type: 'NavbarLinkItemElement', props: { id: 'nav-link-news', label: 'News', href: '/news', group: 'none' } },
                    { type: 'NavbarLinkItemElement', props: { id: 'nav-link-clubs', label: 'Clubs', href: '/clubs', group: 'clubs' } },
                    { type: 'NavbarLinkItemElement', props: { id: 'nav-link-results', label: 'Results', href: '/results', group: 'none' } },
                    { type: 'NavbarLinkItemElement', props: { id: 'nav-link-gallery', label: 'Gallery', href: '/gallery', group: 'none' } },
                    { type: 'NavbarLinkItemElement', props: { id: 'nav-link-contact', label: 'Contact', href: '/contact', group: 'none' } },
                    { type: 'TailwindButton', props: { id: 'nav-pay-1', label: 'Pay Fees', href: '/pay', variant: 'outline-light', size: 'sm', selfAlignClass: 'ml-auto', tailwindClasses: '' } },
                ],
                variant: 'classic',
                sticky: true,
                showAnnouncementBar: false,
                announcementText: '',
                announcementLink: '/admission/apply',
                showSearchButton: false,
                showThemeToggle: false,
                showPortalButtons: false,
                primaryCtaLabel: '',
                primaryCtaHref: '/admission/apply',
                bgColor: '',
                textColor: '#ffffff',
                navItems: [],
            },
        },
    ],
    zones: {},
};

export const DEFAULT_STARTER_FOOTER_DATA: PuckDataShape = {
    root: { props: {} },
    content: [
        {
            type: 'FooterLayoutBlock',
            props: {
                id: 'footer-main-1',
                topSlot: [],
                mainSlot: [
                    {
                        type: 'FooterBrandElement',
                        props: {
                            id: 'ft-brand-1',
                            brandName: '',
                            tagline: 'Committed to academic excellence, progressive research, and holistic student development.',
                            showAddress: true,
                            showPhone: true,
                            showEmail: true,
                            widthSpanClass: 'lg:col-span-2',
                        },
                    },
                    {
                        type: 'FooterLinkColumnElement',
                        props: {
                            id: 'ft-col-acad',
                            heading: 'Academics',
                            linksText: 'About Campus|/about\nMission & Vision|/about/mission\nDepartments|/departments\nClasses|/classes\nCourses|/courses\nFaculty Directory|/teachers\nCollaborations|/collaborations\nAlumni|/alumni',
                        },
                    },
                    {
                        type: 'FooterLinkColumnElement',
                        props: {
                            id: 'ft-col-adm',
                            heading: 'Admissions & Fees',
                            linksText: 'Admission Circulars|/admission\nApply Online|/admission/apply\nAdmit Card|/admission/admit-card\nExam Results|/results\nPay Fees Online|/pay\nTuition Schedule|/student-fees',
                        },
                    },
                    {
                        type: 'FooterLinkColumnElement',
                        props: {
                            id: 'ft-col-life',
                            heading: 'Campus Life & Media',
                            linksText: 'Official Notices|/notices\nUpcoming Events|/events\nCampus News|/news\nAwards & Honors|/awards\nClubs & Societies|/clubs\nClub Announcements|/club-news\nFacilities & Hostels|/facilities\nPhoto Gallery|/gallery',
                        },
                    },
                    {
                        type: 'FooterLinkColumnElement',
                        props: {
                            id: 'ft-col-help',
                            heading: 'Verify & Portals',
                            linksText: 'Verify Student|/verify-student\nVerify ID Card|/verify-id-card\nVerify TC|/verify-tc\nVerify Testimonial|/verify-testimonial\nStudent Portal|/auth/student\nStaff & Faculty Login|/auth/access\nCampus Policies|/policies\nFAQs|/faqs\nContact Office|/contact',
                        },
                    },
                ],
                bottomSlot: [
                    {
                        type: 'TailwindTextBlock',
                        props: {
                            id: 'ft-copy-1',
                            text: '© Institutional Campus Portal. Powered by institutional management.',
                            fontSizeClass: 'text-xs',
                            textColor: '#ffffff',
                            paddingClass: 'p-0',
                            widthSpanClass: 'w-auto',
                            selfAlignClass: 'mr-auto',
                            tailwindClasses: 'opacity-85',
                        },
                    },
                    { type: 'TailwindButton', props: { id: 'ft-btn-pol', label: 'Policies', href: '/policies', variant: 'outline-light', size: 'sm', tailwindClasses: '' } },
                    { type: 'TailwindButton', props: { id: 'ft-btn-faq', label: 'FAQs', href: '/faqs', variant: 'outline-light', size: 'sm', tailwindClasses: '' } },
                    { type: 'TailwindButton', props: { id: 'ft-btn-sup', label: 'Support', href: '/contact', variant: 'outline-light', size: 'sm', tailwindClasses: '' } },
                ],
                variant: 'columns',
                showSocialBar: false,
                showContactDetails: false,
                tagline: '',
                bgColor: '',
                textColor: '#ffffff',
                columns: [],
                copyrightSuffix: '',
            },
        },
    ],
    zones: {},
};

export const DEFAULT_STARTER_SIDEBAR_DATA: PuckDataShape = {
    root: { props: {} },
    content: [
        {
            type: 'SidebarDrawerBlock',
            props: {
                id: 'sidebar-main-1',
                headerSlot: [
                    { type: 'SidebarHeaderElement', props: { id: 'def-sb-hdr-1', subtitle: 'Navigation Menu' } },
                ],
                bodySlot: [
                    {
                        type: 'TailwindActionGroup',
                        props: {
                            id: 'def-sb-actions-1',
                            alignment: 'justify-center',
                            gapClass: 'gap-2',
                            tailwindClasses: 'p-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40',
                            content: [
                                { type: 'TailwindButton', props: { id: 'def-sb-pay-1', label: 'Pay Fees', href: '/pay', variant: 'outline', size: 'sm' } },
                                { type: 'TailwindButton', props: { id: 'def-sb-apply-1', label: 'Apply Online', href: '/admission/apply', variant: 'primary', size: 'sm' } },
                            ],
                        },
                    },
                    {
                        type: 'SidebarLinkGroupElement',
                        props: {
                            id: 'def-sb-grp-1',
                            title: 'Academics & About',
                            linksText: 'Home|/\nAbout Us|/about\nMission|/about/mission\nVision|/about/vision\nHistory|/about/history\nGoverning Board|/about/board\nCampus Grounds|/about/campus\nDepartments|/departments\nClasses|/classes\nCourses|/courses\nTeachers|/teachers\nCollaborations|/collaborations\nAlumni|/alumni',
                        },
                    },
                    {
                        type: 'SidebarLinkGroupElement',
                        props: {
                            id: 'def-sb-grp-2',
                            title: 'Media & Campus Life',
                            linksText: 'Notices|/notices\nEvents|/events\nNews|/news\nAwards|/awards\nClubs|/clubs\nClub Announcements|/club-news\nFacilities|/facilities\nClassrooms|/facilities/classrooms\nHostels|/facilities/hostels\nGallery|/gallery',
                        },
                    },
                    {
                        type: 'SidebarLinkGroupElement',
                        props: {
                            id: 'def-sb-grp-3',
                            title: 'Admissions & Finance',
                            linksText: 'Admission Circulars|/admission\nApply Online|/admission/apply\nAdmit Card|/admission/admit-card\nResults|/results\nFee Schedule|/student-fees\nPay Fees|/pay',
                        },
                    },
                    {
                        type: 'SidebarLinkGroupElement',
                        props: {
                            id: 'def-sb-grp-4',
                            title: 'Verification & Help',
                            linksText: 'Verify Student|/verify-student\nVerify ID Card|/verify-id-card\nVerify TC|/verify-tc\nVerify Testimonial|/verify-testimonial\nPolicies|/policies\nFAQs|/faqs\nContact|/contact',
                        },
                    },
                ],
                footerSlot: [
                    {
                        type: 'TailwindActionGroup',
                        props: {
                            id: 'def-sb-ft-actions-1',
                            alignment: 'justify-center',
                            gapClass: 'gap-2',
                            tailwindClasses: 'p-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40',
                            content: [
                                { type: 'TailwindButton', props: { id: 'def-sb-ft-stu', label: 'Student', href: '/auth/student', variant: 'outline', size: 'sm' } },
                                { type: 'TailwindButton', props: { id: 'def-sb-ft-stf', label: 'Staff', href: '/auth/access', variant: 'primary', size: 'sm' } },
                            ],
                        },
                    },
                ],
                position: 'right',
                surfaceStyle: 'clean',
                showQuickActions: false,
                showPortalFooter: false,
                sections: [],
            },
        },
    ],
    zones: {},
};

export const THEME_STARTER_BLUEPRINTS: ThemeStarterBlueprint[] = [
    {
        key: 'academic-prestige',
        label: 'Academic Prestige',
        category: 'University & School',
        description: 'Clean executive campus layout with structured top navigation, real-time KPI hero, curated bulletin feeds, and multi-column academic footer.',
        design_tokens: {
            ...DEFAULT_DESIGN_TOKENS,
            primaryColor: '#1e3a8a',
            secondaryColor: '#0f172a',
            accentColor: '#d97706',
            backgroundColor: '#f8fafc',
            surfaceColor: '#ffffff',
            headingFont: 'sans',
            bodyFont: 'sans',
            borderRadius: '16px',
            buttonRadius: '10px',
        },
        card_styles: {
            ...DEFAULT_CARD_STYLES,
            variant: 'elevated',
            borderRadius: '16px',
            shadow: 'sm',
            hoverEffect: 'lift',
        },
        navbar_data: DEFAULT_STARTER_NAVBAR_DATA,
        footer_data: DEFAULT_STARTER_FOOTER_DATA,
        sidebar_data: DEFAULT_STARTER_SIDEBAR_DATA,
        pages: [
            ...ALL_HOME_PAGE_BLUEPRINTS.map((bp) => {
                if (bp.slug === 'home') {
                    return {
                        title: bp.title,
                        slug: bp.slug,
                        page_type: bp.page_type,
                        is_homepage: true,
                        puck_data: bp.puck_data,
                    };
                }
                return {
                    title: bp.title,
                    slug: bp.slug,
                    page_type: bp.page_type,
                    is_homepage: false,
                    puck_data: bp.puck_data,
                };
            }),
        ],
    },
    {
        key: 'modern-bento',
        label: 'Modern Campus Bento',
        category: 'Modern & Coaching',
        description: 'Contemporary emerald-and-slate responsive theme featuring crisp bordered cards, spotlight hero, courses catalog grid, and split showcase blocks.',
        design_tokens: {
            ...DEFAULT_DESIGN_TOKENS,
            primaryColor: '#047857',
            secondaryColor: '#0f172a',
            accentColor: '#10b981',
            backgroundColor: '#f8fafc',
            surfaceColor: '#ffffff',
            headingFont: 'sans',
            bodyFont: 'sans',
            borderRadius: '20px',
            buttonRadius: '14px',
        },
        card_styles: {
            ...DEFAULT_CARD_STYLES,
            variant: 'bordered',
            borderRadius: '20px',
            shadow: 'none',
            hoverEffect: 'border',
            badgeStyle: 'rounded',
        },
        navbar_data: {
            ...DEFAULT_STARTER_NAVBAR_DATA,
            content: [
                {
                    ...DEFAULT_STARTER_NAVBAR_DATA.content[0],
                    props: {
                        ...DEFAULT_STARTER_NAVBAR_DATA.content[0].props,
                        variant: 'glass',
                        bgColor: '#047857',
                    },
                },
            ],
        },
        footer_data: {
            ...DEFAULT_STARTER_FOOTER_DATA,
            content: [
                {
                    ...DEFAULT_STARTER_FOOTER_DATA.content[0],
                    props: {
                        ...DEFAULT_STARTER_FOOTER_DATA.content[0].props,
                        variant: 'modern',
                        bgColor: '#0f172a',
                    },
                },
            ],
        },
        sidebar_data: DEFAULT_STARTER_SIDEBAR_DATA,
        pages: [
            {
                title: 'Home Page',
                slug: 'home',
                page_type: 'home',
                is_homepage: true,
                puck_data: {
                    root: { props: { title: 'Home Page' } },
                    content: [
                        {
                            type: 'HeroCampusBlock',
                            props: {
                                id: 'bento-hero-1',
                                content: [
                                    {
                                        type: 'TailwindBadgePill',
                                        props: { id: 'bento-hero-badge', text: 'Next-Gen Campus', variant: 'eyebrow', textAlignClass: 'text-center justify-center' },
                                    },
                                    {
                                        type: 'TailwindHeadingText',
                                        props: {
                                            id: 'bento-hero-h1',
                                            tag: 'h1',
                                            eyebrow: '',
                                            text: 'Modern Learning & Academic Excellence',
                                            fontFamilyClass: 'font-sans',
                                            fontSizeClass: 'text-4xl sm:text-5xl lg:text-6xl',
                                            fontWeightClass: 'font-bold',
                                            textAlignClass: 'text-center',
                                            selfAlignClass: 'self-center mx-auto',
                                            tailwindClasses: 'tracking-tight max-w-4xl leading-[1.1] text-slate-900 dark:text-white',
                                        },
                                    },
                                    {
                                        type: 'TailwindTextBlock',
                                        props: {
                                            id: 'bento-hero-sub',
                                            text: 'Interactive courses, live academic tracking, and faculty-mentored excellence built for modern learners.',
                                            fontSizeClass: 'text-base',
                                            textAlignClass: 'text-center',
                                            selfAlignClass: 'self-center mx-auto',
                                            tailwindClasses: 'max-w-2xl text-slate-600 dark:text-slate-300 leading-relaxed',
                                        },
                                    },
                                    {
                                        type: 'TailwindActionGroup',
                                        props: {
                                            id: 'bento-hero-actions',
                                            alignment: 'justify-center',
                                            gapClass: 'gap-3',
                                            tailwindClasses: 'pt-2',
                                            content: [
                                                { type: 'TailwindButton', props: { id: 'bento-cta-1', label: 'Explore Courses', href: '/courses', variant: 'primary', size: 'lg' } },
                                                { type: 'TailwindButton', props: { id: 'bento-cta-2', label: 'Apply Now', href: '/admission/apply', variant: 'outline', size: 'lg' } },
                                                { type: 'TailwindButton', props: { id: 'bento-cta-3', label: 'Student Login', href: '/auth/student', variant: 'outline', size: 'lg' } },
                                            ],
                                        },
                                    },
                                    {
                                        type: 'TailwindFlexGridBox',
                                        props: {
                                            id: 'bento-hero-stats',
                                            columnsDesktop: 3,
                                            columnsTablet: 3,
                                            columnsMobile: 1,
                                            gapClass: 'gap-4',
                                            maxWidthClass: 'max-w-4xl mx-auto',
                                            paddingClass: 'pt-4 px-0',
                                            col_0: [{ type: 'TailwindLiveStatCard', props: { id: 'bento-st-1', metricKey: 'totalStudents', label: 'Enrolled Students', customValue: '1,240', subtitle: 'Active Academic Cohort' } }],
                                            col_1: [{ type: 'TailwindLiveStatCard', props: { id: 'bento-st-2', metricKey: 'totalTeachers', label: 'Faculty Members', customValue: '68', subtitle: 'Dedicated Instructors' } }],
                                            col_2: [{ type: 'TailwindLiveStatCard', props: { id: 'bento-st-3', metricKey: 'totalClasses', label: 'Class Programs', customValue: '24', subtitle: 'Academic Curriculums' } }],
                                        },
                                    },
                                ],
                                badgeText: '',
                                headline: '',
                                subheadline: '',
                                alignment: 'center',
                                showLiveStats: false,
                                bgStyle: 'gradient',
                                paddingY: 'lg',
                            },
                        },
                        {
                            type: 'DynamicCoursesBlock',
                            props: {
                                id: 'bento-courses-1',
                                headerSlot: [
                                    { type: 'TailwindBadgePill', props: { id: 'bento-crs-badge', text: 'Academic Programs', variant: 'eyebrow' } },
                                    { type: 'TailwindHeadingText', props: { id: 'bento-crs-h2', tag: 'h2', eyebrow: '', text: 'Featured Courses & Batches', fontFamilyClass: 'font-sans', fontSizeClass: 'text-2xl sm:text-3xl', fontWeightClass: 'font-semibold', paddingClass: 'p-0', tailwindClasses: 'text-slate-900 dark:text-white tracking-tight' } },
                                    { type: 'TailwindTextBlock', props: { id: 'bento-crs-sub', text: 'Structured cohorts taught by domain experts with recorded lessons and assessments.', paddingClass: 'p-0', tailwindClasses: 'max-w-2xl text-slate-600 dark:text-slate-400' } },
                                ],
                                footerSlot: [
                                    { type: 'TailwindButton', props: { id: 'bento-crs-all', label: 'View All Courses', href: '/courses', variant: 'outline', size: 'sm' } },
                                ],
                                eyebrow: '',
                                heading: '',
                                subheading: '',
                                limit: 6,
                                columnsDesktop: 3,
                                showViewAll: false,
                            },
                        },
                        {
                            type: 'DynamicTeachersBlock',
                            props: {
                                id: 'bento-teachers-1',
                                headerSlot: [
                                    { type: 'TailwindBadgePill', props: { id: 'bento-tch-badge', text: 'Mentors', variant: 'eyebrow' } },
                                    { type: 'TailwindHeadingText', props: { id: 'bento-tch-h2', tag: 'h2', eyebrow: '', text: 'Meet Our Faculty', fontFamilyClass: 'font-sans', fontSizeClass: 'text-2xl sm:text-3xl', fontWeightClass: 'font-semibold', paddingClass: 'p-0', tailwindClasses: 'text-slate-900 dark:text-white tracking-tight' } },
                                    { type: 'TailwindTextBlock', props: { id: 'bento-tch-sub', text: 'Experienced educators dedicated to clarity and mastery.', paddingClass: 'p-0', tailwindClasses: 'max-w-2xl text-slate-600 dark:text-slate-400' } },
                                ],
                                footerSlot: [
                                    { type: 'TailwindButton', props: { id: 'bento-tch-all', label: 'All Faculty', href: '/teachers', variant: 'outline', size: 'sm' } },
                                ],
                                eyebrow: '',
                                heading: '',
                                subheading: '',
                                limit: 4,
                                columnsDesktop: 4,
                                showViewAll: false,
                            },
                        },
                        {
                            type: 'DynamicNoticesBlock',
                            props: {
                                id: 'bento-notices-1',
                                headerSlot: [
                                    { type: 'TailwindBadgePill', props: { id: 'bento-ntc-badge', text: 'Notice Board', variant: 'eyebrow' } },
                                    { type: 'TailwindHeadingText', props: { id: 'bento-ntc-h2', tag: 'h2', eyebrow: '', text: 'Recent Circulars', fontFamilyClass: 'font-sans', fontSizeClass: 'text-2xl sm:text-3xl', fontWeightClass: 'font-semibold', paddingClass: 'p-0', tailwindClasses: 'text-slate-900 dark:text-white tracking-tight' } },
                                    { type: 'TailwindTextBlock', props: { id: 'bento-ntc-sub', text: 'Important dates, schedules, and announcements.', paddingClass: 'p-0', tailwindClasses: 'max-w-2xl text-slate-600 dark:text-slate-400' } },
                                ],
                                footerSlot: [
                                    { type: 'TailwindButton', props: { id: 'bento-ntc-all', label: 'View All Notices', href: '/notices', variant: 'outline', size: 'sm' } },
                                ],
                                eyebrow: '',
                                heading: '',
                                subheading: '',
                                limit: 4,
                                columnsDesktop: 2,
                                showViewAll: false,
                            },
                        },
                    ],
                    zones: {},
                },
            },
            ...ALL_HOME_PAGE_BLUEPRINTS.filter((bp) => bp.slug !== 'home').map((bp) => ({
                title: bp.title,
                slug: bp.slug,
                page_type: bp.page_type,
                is_homepage: false,
                puck_data: bp.puck_data,
            })),
        ],
    },
];
