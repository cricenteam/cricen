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
                topSlot: [],
                leftSlot: [],
                centerSlot: [],
                rightSlot: [],
                bottomSlot: [],
                variant: 'classic',
                sticky: true,
                showAnnouncementBar: true,
                announcementText: 'Admissions Open for Upcoming Academic Session — Apply Online Today',
                announcementLink: '/admission/apply',
                showSearchButton: false,
                showThemeToggle: true,
                showPortalButtons: true,
                primaryCtaLabel: 'Apply Online',
                primaryCtaHref: '/admission/apply',
                bgColor: '',
                textColor: '#ffffff',
                navItems: [
                    { label: 'Home', href: '/', group: 'none' },
                    { label: 'About', href: '/about', group: 'about' },
                    { label: 'Academics', href: '/departments', group: 'academic_primary' },
                    { label: 'Courses', href: '/courses', group: 'none' },
                    { label: 'Notices', href: '/notices', group: 'none' },
                    { label: 'Events', href: '/events', group: 'none' },
                    { label: 'News', href: '/news', group: 'none' },
                    { label: 'Teachers', href: '/teachers', group: 'none' },
                    { label: 'Contact', href: '/contact', group: 'none' },
                ],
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
                mainSlot: [],
                bottomSlot: [],
                variant: 'columns',
                showSocialBar: true,
                showContactDetails: true,
                tagline: 'Committed to academic excellence, progressive research, and holistic student development.',
                bgColor: '',
                textColor: '#ffffff',
                columns: [
                    {
                        heading: 'Academics',
                        linksText: 'Departments|/departments\nCourses|/courses\nFaculty Directory|/teachers\nClass Programs|/classes\nExam Results|/results',
                    },
                    {
                        heading: 'Admissions & Fees',
                        linksText: 'Admission Circulars|/admission\nApply Online|/admission/apply\nPay Fees Online|/pay\nTuition Schedule|/student-fees\nVerify Student|/verify-student',
                    },
                    {
                        heading: 'Campus Life',
                        linksText: 'Official Notices|/notices\nUpcoming Events|/events\nCampus News|/news\nClubs & Societies|/clubs\nFacilities & Hostels|/facilities',
                    },
                    {
                        heading: 'Help & Portals',
                        linksText: 'Student Portal|/auth/student\nStaff & Faculty Login|/auth/access\nCampus Policies|/policies\nFAQs|/faqs\nContact Office|/contact',
                    },
                ],
                copyrightSuffix: 'Powered by institutional portal management.',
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
                            title: 'Academics',
                            linksText: 'Home|/\nAbout Us|/about\nDepartments|/departments\nCourses|/courses\nTeachers|/teachers\nClasses|/classes',
                        },
                    },
                    {
                        type: 'SidebarLinkGroupElement',
                        props: {
                            id: 'def-sb-grp-2',
                            title: 'Campus Updates',
                            linksText: 'Notices|/notices\nEvents|/events\nNews|/news\nAwards|/awards\nGallery|/gallery',
                        },
                    },
                    {
                        type: 'SidebarLinkGroupElement',
                        props: {
                            id: 'def-sb-grp-3',
                            title: 'Admissions & Verify',
                            linksText: 'Admission Circulars|/admission\nResults|/results\nVerify ID Card|/verify-id-card\nVerify Student|/verify-student\nContact|/contact',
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
            headingFont: 'serif',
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
                                badgeText: 'Next-Gen Campus',
                                headline: '',
                                subheadline: 'Interactive courses, live academic tracking, and faculty-mentored excellence built for modern learners.',
                                alignment: 'center',
                                showLiveStats: true,
                                primaryCtaLabel: 'Explore Courses',
                                primaryCtaHref: '/courses',
                                secondaryCtaLabel: 'Apply Now',
                                secondaryCtaHref: '/admission/apply',
                                tertiaryCtaLabel: 'Student Login',
                                tertiaryCtaHref: '/auth/student',
                                bgStyle: 'gradient',
                                paddingY: 'lg',
                            },
                        },
                        {
                            type: 'DynamicCoursesBlock',
                            props: {
                                id: 'bento-courses-1',
                                eyebrow: 'Academic Programs',
                                heading: 'Featured Courses & Batches',
                                subheading: 'Structured cohorts taught by domain experts with recorded lessons and assessments.',
                                limit: 6,
                                columnsDesktop: 3,
                                showViewAll: true,
                            },
                        },
                        {
                            type: 'DynamicTeachersBlock',
                            props: {
                                id: 'bento-teachers-1',
                                eyebrow: 'Mentors',
                                heading: 'Meet Our Faculty',
                                subheading: 'Experienced educators dedicated to clarity and mastery.',
                                limit: 4,
                                columnsDesktop: 4,
                                showViewAll: true,
                            },
                        },
                        {
                            type: 'DynamicNoticesBlock',
                            props: {
                                id: 'bento-notices-1',
                                eyebrow: 'Notice Board',
                                heading: 'Recent Circulars',
                                subheading: 'Important dates, schedules, and announcements.',
                                limit: 4,
                                columnsDesktop: 2,
                                showViewAll: true,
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
