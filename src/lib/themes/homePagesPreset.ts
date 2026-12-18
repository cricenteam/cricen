import { PuckDataShape, ThemePageRecord } from './types';

export interface HomePageBlueprintSpec {
    title: string;
    slug: string;
    page_type: string;
    is_homepage: boolean;
    meta_title?: string;
    meta_description?: string;
    puck_data: PuckDataShape;
}

function makeCollectionPage(opts: {
    idPrefix: string;
    title: string;
    slug: string;
    page_type: string;
    eyebrow: string;
    heading: string;
    description: string;
    sourceKey: string;
    layoutMode?: 'grid' | 'list' | 'table' | 'accordion' | 'timeline' | 'gallery';
    columnsDesktop?: number;
    backLabel?: string;
    backHref?: string;
    linkPrefix?: string;
    linkSlugField?: string;
    metaField?: string;
    extraBlocks?: any[];
}): HomePageBlueprintSpec {
    return {
        title: opts.title,
        slug: opts.slug,
        page_type: opts.page_type,
        is_homepage: false,
        meta_title: opts.title,
        meta_description: opts.description,
        puck_data: {
            root: { props: { title: opts.title } },
            content: [
                {
                    type: 'DynamicPageHeaderBlock',
                    props: {
                        id: `${opts.idPrefix}-hdr`,
                        content: [
                            ...(opts.backLabel
                                ? [
                                    {
                                        type: 'TailwindButton',
                                        props: {
                                            id: `${opts.idPrefix}-back`,
                                            label: opts.backLabel,
                                            href: opts.backHref || '/',
                                            variant: 'outline',
                                            size: 'sm',
                                        },
                                    },
                                ]
                                : []),
                            {
                                type: 'TailwindBadgePill',
                                props: {
                                    id: `${opts.idPrefix}-hdr-badge`,
                                    text: opts.eyebrow,
                                    variant: 'eyebrow',
                                },
                            },
                            {
                                type: 'TailwindHeadingText',
                                props: {
                                    id: `${opts.idPrefix}-hdr-title`,
                                    tag: 'h1',
                                    eyebrow: '',
                                    text: opts.heading,
                                    fontFamilyClass: 'font-sans',
                                    fontSizeClass: 'text-3xl sm:text-4xl lg:text-5xl',
                                    fontWeightClass: 'font-semibold',
                                    paddingClass: 'p-0',
                                    tailwindClasses: 'tracking-tight text-slate-900 dark:text-white',
                                },
                            },
                            {
                                type: 'TailwindTextBlock',
                                props: {
                                    id: `${opts.idPrefix}-hdr-desc`,
                                    text: opts.description,
                                    paddingClass: 'p-0',
                                    tailwindClasses: 'max-w-3xl text-slate-600 dark:text-slate-300 leading-relaxed',
                                },
                            },
                        ],
                        backLabel: '',
                        backHref: opts.backHref || '/',
                        eyebrow: '',
                        title: '',
                        description: '',
                        alignment: 'text-left',
                        fontFamilyClass: 'font-sans',
                        paddingClass: 'py-10 sm:py-14 px-4 sm:px-6 lg:px-8',
                        maxWidthClass: 'max-w-6xl mx-auto',
                        tailwindClasses: 'border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60',
                    },
                },
                {
                    type: 'DynamicApiCollectionBlock',
                    props: {
                        id: `${opts.idPrefix}-list`,
                        sourceKey: opts.sourceKey,
                        headerSlot: [],
                        itemTemplate: [],
                        footerSlot: [],
                        eyebrow: '',
                        heading: '',
                        subheading: '',
                        layoutMode: opts.layoutMode || 'grid',
                        limit: 24,
                        enableSearch: true,
                        columnsDesktop: opts.columnsDesktop || 3,
                        columnsTablet: 2,
                        columnsMobile: 1,
                        linkPrefix: opts.linkPrefix !== undefined ? opts.linkPrefix : undefined,
                        linkSlugField: opts.linkSlugField || undefined,
                        metaField: opts.metaField || undefined,
                        cardRadiusClass: 'rounded-2xl',
                        cardShadowClass: 'shadow-xs',
                        cardPaddingClass: 'p-5',
                        paddingClass: 'py-10 px-4 sm:px-6 lg:px-8',
                        maxWidthClass: 'max-w-6xl mx-auto',
                    },
                },
                ...(opts.extraBlocks || []),
            ],
            zones: {},
        },
    };
}

function makeModulePage(opts: {
    idPrefix: string;
    title: string;
    slug: string;
    page_type: string;
    moduleKey: string;
    customTitle?: string;
    customSubtitle?: string;
}): HomePageBlueprintSpec {
    return {
        title: opts.title,
        slug: opts.slug,
        page_type: opts.page_type,
        is_homepage: false,
        meta_title: opts.title,
        meta_description: opts.customSubtitle || `${opts.title} portal page.`,
        puck_data: {
            root: { props: { title: opts.title } },
            content: [
                {
                    type: 'CampusModuleBlock',
                    props: {
                        id: `${opts.idPrefix}-mod`,
                        moduleKey: opts.moduleKey,
                        customTitle: opts.customTitle || '',
                        customSubtitle: opts.customSubtitle || '',
                        tailwindClasses: '',
                    },
                },
            ],
            zones: {},
        },
    };
}

export const ALL_HOME_PAGE_BLUEPRINTS: HomePageBlueprintSpec[] = [
    // 1. Homepage (/)
    {
        title: 'Home Page',
        slug: 'home',
        page_type: 'home',
        is_homepage: true,
        meta_title: 'Campus Homepage',
        meta_description: 'Official institutional homepage powered by live campus database feeds.',
        puck_data: {
            root: { props: { title: 'Home Page' } },
            content: [
                {
                    type: 'HeroCampusBlock',
                    props: {
                        id: 'home-hero-1',
                        content: [
                            { type: 'TailwindBadgePill', props: { id: 'home-hero-badge', text: 'Institutional Excellence', variant: 'eyebrow', textAlignClass: 'text-center justify-center' } },
                            {
                                type: 'TailwindHeadingText',
                                props: {
                                    id: 'home-hero-title',
                                    tag: 'h1',
                                    eyebrow: '',
                                    text: 'Academic Excellence & Campus Leadership',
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
                                    id: 'home-hero-sub',
                                    text: 'Empowering learners with progressive curriculum, research-led mentorship, and transparent digital campus governance.',
                                    fontSizeClass: 'text-base',
                                    textAlignClass: 'text-center',
                                    selfAlignClass: 'self-center mx-auto',
                                    tailwindClasses: 'max-w-2xl text-slate-600 dark:text-slate-300 leading-relaxed',
                                },
                            },
                            {
                                type: 'TailwindActionGroup',
                                props: {
                                    id: 'home-hero-actions',
                                    alignment: 'justify-center',
                                    gapClass: 'gap-3',
                                    tailwindClasses: 'pt-2',
                                    content: [
                                        { type: 'TailwindButton', props: { id: 'home-cta-1', label: 'Apply for Admission', href: '/admission/apply', variant: 'primary', size: 'lg' } },
                                        { type: 'TailwindButton', props: { id: 'home-cta-2', label: 'Student Portal', href: '/auth/student', variant: 'outline', size: 'lg' } },
                                        { type: 'TailwindButton', props: { id: 'home-cta-3', label: 'Notice Board', href: '/notices', variant: 'outline', size: 'lg' } },
                                    ],
                                },
                            },
                            {
                                type: 'TailwindFlexGridBox',
                                props: {
                                    id: 'home-hero-stats',
                                    columnsDesktop: 3,
                                    columnsTablet: 3,
                                    columnsMobile: 1,
                                    gapClass: 'gap-4',
                                    maxWidthClass: 'max-w-4xl mx-auto',
                                    paddingClass: 'pt-4 px-0',
                                    col_0: [{ type: 'TailwindLiveStatCard', props: { id: 'home-st-1', metricKey: 'totalStudents', label: 'Enrolled Students', customValue: '1,240', subtitle: 'Active Academic Cohort' } }],
                                    col_1: [{ type: 'TailwindLiveStatCard', props: { id: 'home-st-2', metricKey: 'totalTeachers', label: 'Faculty Members', customValue: '68', subtitle: 'Dedicated Instructors' } }],
                                    col_2: [{ type: 'TailwindLiveStatCard', props: { id: 'home-st-3', metricKey: 'totalClasses', label: 'Class Programs', customValue: '24', subtitle: 'Academic Curriculums' } }],
                                },
                            },
                        ],
                        badgeText: '',
                        headline: '',
                        subheadline: '',
                        alignment: 'center',
                        showLiveStats: false,
                        bgStyle: 'subtle',
                        paddingY: 'lg',
                    },
                },
                {
                    type: 'FeatureHighlightsBlock',
                    props: {
                        id: 'home-features-1',
                        headerSlot: [
                            { type: 'TailwindBadgePill', props: { id: 'home-feat-badge', text: 'Institutional Pillars', variant: 'eyebrow', textAlignClass: 'text-center justify-center' } },
                            { type: 'TailwindHeadingText', props: { id: 'home-feat-h2', tag: 'h2', eyebrow: '', text: 'Scholarship, Infrastructure & Global Readiness', fontFamilyClass: 'font-sans', fontSizeClass: 'text-2xl sm:text-3xl', fontWeightClass: 'font-semibold', textAlignClass: 'text-center', selfAlignClass: 'self-center mx-auto', tailwindClasses: 'text-slate-900 dark:text-white tracking-tight' } },
                            { type: 'TailwindTextBlock', props: { id: 'home-feat-desc', text: 'Designed to nurture analytical inquiry, ethical leadership, and real-world competence across every grade and faculty.', textAlignClass: 'text-center', selfAlignClass: 'self-center mx-auto', tailwindClasses: 'max-w-2xl text-slate-600 dark:text-slate-400 leading-relaxed' } },
                        ],
                        contentSlot: [
                            {
                                type: 'TailwindFlexGridBox',
                                props: {
                                    id: 'home-feat-grid',
                                    columnsDesktop: 3,
                                    columnsTablet: 2,
                                    columnsMobile: 1,
                                    gapClass: 'gap-5',
                                    maxWidthClass: 'max-w-6xl mx-auto',
                                    paddingClass: 'p-0',
                                    col_0: [
                                        {
                                            type: 'TailwindCardBox',
                                            props: {
                                                id: 'home-feat-c1',
                                                paddingClass: 'p-6',
                                                tailwindClasses: 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700/80',
                                                content: [
                                                    { type: 'TailwindBadgePill', props: { id: 'hf-c1-b', text: '01 • Infrastructure', variant: 'eyebrow' } },
                                                    { type: 'TailwindHeadingText', props: { id: 'hf-c1-h', tag: 'h3', eyebrow: '', text: 'Smart Classrooms & STEM Labs', fontFamilyClass: 'font-sans', fontSizeClass: 'text-base', fontWeightClass: 'font-semibold', paddingClass: 'p-0', tailwindClasses: 'text-slate-900 dark:text-white' } },
                                                    { type: 'TailwindTextBlock', props: { id: 'hf-c1-t', text: 'Digital teaching aids, modern computing labs, and interactive science workspaces.', paddingClass: 'p-0' } },
                                                    { type: 'TailwindButton', props: { id: 'hf-c1-btn', label: 'Explore Facilities', href: '/facilities', variant: 'outline', size: 'sm' } },
                                                ],
                                            },
                                        },
                                    ],
                                    col_1: [
                                        {
                                            type: 'TailwindCardBox',
                                            props: {
                                                id: 'home-feat-c2',
                                                paddingClass: 'p-6',
                                                tailwindClasses: 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700/80',
                                                content: [
                                                    { type: 'TailwindBadgePill', props: { id: 'hf-c2-b', text: '02 • Mentorship', variant: 'eyebrow' } },
                                                    { type: 'TailwindHeadingText', props: { id: 'hf-c2-h', tag: 'h3', eyebrow: '', text: 'Dedicated Faculty Advisors', fontFamilyClass: 'font-sans', fontSizeClass: 'text-base', fontWeightClass: 'font-semibold', paddingClass: 'p-0', tailwindClasses: 'text-slate-900 dark:text-white' } },
                                                    { type: 'TailwindTextBlock', props: { id: 'hf-c2-t', text: 'Subject specialists focused on individualized student progress and research guidance.', paddingClass: 'p-0' } },
                                                    { type: 'TailwindButton', props: { id: 'hf-c2-btn', label: 'Faculty Directory', href: '/teachers', variant: 'outline', size: 'sm' } },
                                                ],
                                            },
                                        },
                                    ],
                                    col_2: [
                                        {
                                            type: 'TailwindCardBox',
                                            props: {
                                                id: 'home-feat-c3',
                                                paddingClass: 'p-6',
                                                tailwindClasses: 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700/80',
                                                content: [
                                                    { type: 'TailwindBadgePill', props: { id: 'hf-c3-b', text: '03 • Governance', variant: 'eyebrow' } },
                                                    { type: 'TailwindHeadingText', props: { id: 'hf-c3-h', tag: 'h3', eyebrow: '', text: 'Digital Campus Operations', fontFamilyClass: 'font-sans', fontSizeClass: 'text-base', fontWeightClass: 'font-semibold', paddingClass: 'p-0', tailwindClasses: 'text-slate-900 dark:text-white' } },
                                                    { type: 'TailwindTextBlock', props: { id: 'hf-c3-t', text: 'Unified academic results, attendance records, fee payments, and instant notices online.', paddingClass: 'p-0' } },
                                                    { type: 'TailwindButton', props: { id: 'hf-c3-btn', label: 'Pay Fees Online', href: '/pay', variant: 'outline', size: 'sm' } },
                                                ],
                                            },
                                        },
                                    ],
                                },
                            },
                        ],
                        eyebrow: '',
                        heading: '',
                        description: '',
                        columnsDesktop: 3,
                        cards: [],
                    },
                },
                {
                    type: 'DynamicNoticesBlock',
                    props: {
                        id: 'home-notices-1',
                        headerSlot: [
                            { type: 'TailwindBadgePill', props: { id: 'hn-badge', text: 'Official Bulletin', variant: 'eyebrow' } },
                            { type: 'TailwindHeadingText', props: { id: 'hn-h2', tag: 'h2', eyebrow: '', text: 'Administrative Notices & Circulars', fontFamilyClass: 'font-sans', fontSizeClass: 'text-2xl sm:text-3xl', fontWeightClass: 'font-semibold', paddingClass: 'p-0', tailwindClasses: 'text-slate-900 dark:text-white tracking-tight' } },
                            { type: 'TailwindTextBlock', props: { id: 'hn-sub', text: 'Updates released by the registrar office, exam cell, and departments.', paddingClass: 'p-0', tailwindClasses: 'max-w-2xl text-slate-600 dark:text-slate-400' } },
                        ],
                        footerSlot: [
                            { type: 'TailwindButton', props: { id: 'hn-all', label: 'All Notices', href: '/notices', variant: 'outline', size: 'sm' } },
                        ],
                        eyebrow: '',
                        heading: '',
                        subheading: '',
                        limit: 4,
                        columnsDesktop: 2,
                        showViewAll: false,
                    },
                },
                {
                    type: 'AdmissionCtaBlock',
                    props: {
                        id: 'home-admission-1',
                        leftSlot: [
                            { type: 'TailwindBadgePill', props: { id: 'ha-badge', text: 'Admissions Enrollment', variant: 'eyebrow' } },
                            { type: 'TailwindHeadingText', props: { id: 'ha-h2', tag: 'h2', eyebrow: '', text: 'Begin Your Educational Journey Today', fontFamilyClass: 'font-sans', fontSizeClass: 'text-2xl sm:text-3xl', fontWeightClass: 'font-semibold', paddingClass: 'p-0', tailwindClasses: 'text-slate-900 dark:text-white tracking-tight' } },
                            { type: 'TailwindTextBlock', props: { id: 'ha-sub', text: 'Submit admission applications online, upload credentials, and track selection merit lists seamlessly.', paddingClass: 'p-0' } },
                        ],
                        rightSlot: [
                            { type: 'TailwindButton', props: { id: 'ha-p', label: 'Apply Online', href: '/admission/apply', variant: 'primary', size: 'lg', showArrow: true } },
                            { type: 'TailwindButton', props: { id: 'ha-s', label: 'Admission Circulars', href: '/admission', variant: 'outline', size: 'lg' } },
                        ],
                        eyebrow: '',
                        heading: '',
                        description: '',
                        primaryLabel: '',
                        primaryHref: '/admission/apply',
                        secondaryLabel: '',
                        secondaryHref: '/admission',
                    },
                },
                {
                    type: 'DynamicEventsBlock',
                    props: {
                        id: 'home-events-1',
                        headerSlot: [
                            { type: 'TailwindBadgePill', props: { id: 'he-badge', text: 'Campus Life', variant: 'eyebrow' } },
                            { type: 'TailwindHeadingText', props: { id: 'he-h2', tag: 'h2', eyebrow: '', text: 'Upcoming Campus Events', fontFamilyClass: 'font-sans', fontSizeClass: 'text-2xl sm:text-3xl', fontWeightClass: 'font-semibold', paddingClass: 'p-0', tailwindClasses: 'text-slate-900 dark:text-white tracking-tight' } },
                            { type: 'TailwindTextBlock', props: { id: 'he-sub', text: 'Symposiums, cultural fests, athletics, and academic workshops.', paddingClass: 'p-0', tailwindClasses: 'max-w-2xl text-slate-600 dark:text-slate-400' } },
                        ],
                        footerSlot: [
                            { type: 'TailwindButton', props: { id: 'he-all', label: 'All Events', href: '/events', variant: 'outline', size: 'sm' } },
                        ],
                        eyebrow: '',
                        heading: '',
                        subheading: '',
                        limit: 3,
                        columnsDesktop: 3,
                        showViewAll: false,
                    },
                },
                {
                    type: 'DynamicNewsBlock',
                    props: {
                        id: 'home-news-1',
                        headerSlot: [
                            { type: 'TailwindBadgePill', props: { id: 'hnw-badge', text: 'Journalism & Stories', variant: 'eyebrow' } },
                            { type: 'TailwindHeadingText', props: { id: 'hnw-h2', tag: 'h2', eyebrow: '', text: 'Latest Campus News', fontFamilyClass: 'font-sans', fontSizeClass: 'text-2xl sm:text-3xl', fontWeightClass: 'font-semibold', paddingClass: 'p-0', tailwindClasses: 'text-slate-900 dark:text-white tracking-tight' } },
                            { type: 'TailwindTextBlock', props: { id: 'hnw-sub', text: 'Highlights from departments, faculty achievements, and student milestones.', paddingClass: 'p-0', tailwindClasses: 'max-w-2xl text-slate-600 dark:text-slate-400' } },
                        ],
                        footerSlot: [
                            { type: 'TailwindButton', props: { id: 'hnw-all', label: 'All News', href: '/news', variant: 'outline', size: 'sm' } },
                        ],
                        eyebrow: '',
                        heading: '',
                        subheading: '',
                        limit: 3,
                        columnsDesktop: 3,
                        showViewAll: false,
                    },
                },
                {
                    type: 'DynamicAwardsBlock',
                    props: {
                        id: 'home-awards-1',
                        headerSlot: [
                            { type: 'TailwindBadgePill', props: { id: 'haw-badge', text: 'Recognition', variant: 'eyebrow' } },
                            { type: 'TailwindHeadingText', props: { id: 'haw-h2', tag: 'h2', eyebrow: '', text: 'Awards & Accreditations', fontFamilyClass: 'font-sans', fontSizeClass: 'text-2xl sm:text-3xl', fontWeightClass: 'font-semibold', paddingClass: 'p-0', tailwindClasses: 'text-slate-900 dark:text-white tracking-tight' } },
                            { type: 'TailwindTextBlock', props: { id: 'haw-sub', text: 'Institutional distinctions and verified board credentials.', paddingClass: 'p-0', tailwindClasses: 'max-w-2xl text-slate-600 dark:text-slate-400' } },
                        ],
                        footerSlot: [
                            { type: 'TailwindButton', props: { id: 'haw-all', label: 'All Awards', href: '/awards', variant: 'outline', size: 'sm' } },
                        ],
                        eyebrow: '',
                        heading: '',
                        subheading: '',
                        limit: 4,
                        showViewAll: false,
                    },
                },
            ],
            zones: {},
        },
    },

    // 2. About & Subpages
    {
        title: 'About Campus',
        slug: 'about',
        page_type: 'about',
        is_homepage: false,
        meta_title: 'About Our Institution',
        puck_data: {
            root: { props: { title: 'About Campus' } },
            content: [
                {
                    type: 'HeroCampusBlock',
                    props: {
                        id: 'about-hero',
                        content: [
                            { type: 'TailwindBadgePill', props: { id: 'ab-h-badge', text: 'About Our Institution', variant: 'eyebrow' } },
                            { type: 'TailwindHeadingText', props: { id: 'ab-h-title', tag: 'h1', eyebrow: '', text: 'Heritage of Scholarship & Purpose', fontFamilyClass: 'font-sans', fontSizeClass: 'text-3xl sm:text-5xl', fontWeightClass: 'font-bold', paddingClass: 'p-0', tailwindClasses: 'tracking-tight text-slate-900 dark:text-white' } },
                            { type: 'TailwindTextBlock', props: { id: 'ab-h-sub', text: 'Discover our founding vision, governing trustees, campus infrastructure, and dedication to accessible education.', fontSizeClass: 'text-base', paddingClass: 'p-0', tailwindClasses: 'max-w-2xl text-slate-600 dark:text-slate-300 leading-relaxed' } },
                            {
                                type: 'TailwindActionGroup',
                                props: {
                                    id: 'ab-h-actions',
                                    alignment: 'justify-start',
                                    gapClass: 'gap-3',
                                    tailwindClasses: 'pt-2',
                                    content: [
                                        { type: 'TailwindButton', props: { id: 'ab-cta-1', label: 'Governing Board', href: '/about/board', variant: 'primary', size: 'md' } },
                                        { type: 'TailwindButton', props: { id: 'ab-cta-2', label: 'Mission & Vision', href: '/about/mission', variant: 'outline', size: 'md' } },
                                        { type: 'TailwindButton', props: { id: 'ab-cta-3', label: 'Campus Tour', href: '/about/campus', variant: 'outline', size: 'md' } },
                                    ],
                                },
                            },
                        ],
                        badgeText: '',
                        headline: '',
                        subheadline: '',
                        alignment: 'left',
                        showLiveStats: false,
                        bgStyle: 'gradient',
                        paddingY: 'md',
                    },
                },
                {
                    type: 'DynamicApiCollectionBlock',
                    props: {
                        id: 'about-entries',
                        sourceKey: 'abouts',
                        headerSlot: [
                            { type: 'TailwindBadgePill', props: { id: 'abe-badge', text: 'Institutional Profile', variant: 'eyebrow' } },
                            { type: 'TailwindHeadingText', props: { id: 'abe-h2', tag: 'h2', eyebrow: '', text: 'Leadership & Overview', fontFamilyClass: 'font-sans', fontSizeClass: 'text-2xl', fontWeightClass: 'font-semibold', paddingClass: 'p-0', tailwindClasses: 'text-slate-900 dark:text-white' } },
                        ],
                        itemTemplate: [],
                        footerSlot: [],
                        eyebrow: '',
                        heading: '',
                        layoutMode: 'list',
                        limit: 10,
                        enableSearch: false,
                        columnsDesktop: 1,
                        paddingClass: 'py-10 px-4 sm:px-6 lg:px-8',
                        maxWidthClass: 'max-w-5xl mx-auto',
                    },
                },
                {
                    type: 'DynamicApiCollectionBlock',
                    props: {
                        id: 'about-board-preview',
                        sourceKey: 'board-members',
                        headerSlot: [
                            { type: 'TailwindBadgePill', props: { id: 'abb-badge', text: 'Governance', variant: 'eyebrow' } },
                            { type: 'TailwindHeadingText', props: { id: 'abb-h2', tag: 'h2', eyebrow: '', text: 'Board & Trustees', fontFamilyClass: 'font-sans', fontSizeClass: 'text-2xl', fontWeightClass: 'font-semibold', paddingClass: 'p-0', tailwindClasses: 'text-slate-900 dark:text-white' } },
                        ],
                        itemTemplate: [],
                        footerSlot: [
                            { type: 'TailwindButton', props: { id: 'abb-all', label: 'Full Board Directory', href: '/about/board', variant: 'outline', size: 'sm' } },
                        ],
                        eyebrow: '',
                        heading: '',
                        layoutMode: 'grid',
                        limit: 4,
                        enableSearch: false,
                        columnsDesktop: 4,
                        viewAllHref: '',
                        viewAllLabel: '',
                        paddingClass: 'py-10 px-4 sm:px-6 lg:px-8',
                        maxWidthClass: 'max-w-6xl mx-auto',
                    },
                },
            ],
            zones: {},
        },
    },
    makeCollectionPage({
        idPrefix: 'about-board',
        title: 'Governing Board & Trustees',
        slug: 'about/board',
        page_type: 'about',
        eyebrow: 'Institutional Governance',
        heading: 'Governing Board & Academic Trustees',
        description: 'Meet the executive trustees and academic advisors guiding institutional policy and stewardship.',
        sourceKey: 'board-members',
        columnsDesktop: 3,
        backLabel: 'Back to About',
        backHref: '/about',
    }),
    makeCollectionPage({
        idPrefix: 'about-campus',
        title: 'Campus Overview & Infrastructure',
        slug: 'about/campus',
        page_type: 'about',
        eyebrow: 'Campus Grounds',
        heading: 'Campus Infrastructure & Academic Wings',
        description: 'Explore our modern academic buildings, science laboratories, library archives, and green campus grounds.',
        sourceKey: 'infrastructure',
        columnsDesktop: 3,
        backLabel: 'Back to About',
        backHref: '/about',
    }),
    makeCollectionPage({
        idPrefix: 'about-history',
        title: 'Institutional History & Milestones',
        slug: 'about/history',
        page_type: 'about',
        eyebrow: 'Heritage Timeline',
        heading: 'History & Founding Milestones',
        description: 'Chronological chapters of growth, academic achievement, and educational service.',
        sourceKey: 'histories',
        layoutMode: 'timeline',
        columnsDesktop: 1,
        backLabel: 'Back to About',
        backHref: '/about',
        extraBlocks: [
            {
                type: 'DynamicApiCollectionBlock',
                props: {
                    id: 'history-milestones',
                    sourceKey: 'milestones',
                    headerSlot: [
                        { type: 'TailwindBadgePill', props: { id: 'hm-badge', text: 'Milestones', variant: 'eyebrow' } },
                        { type: 'TailwindHeadingText', props: { id: 'hm-h2', tag: 'h2', eyebrow: '', text: 'Key Institutional Milestones', fontFamilyClass: 'font-sans', fontSizeClass: 'text-2xl', fontWeightClass: 'font-semibold', paddingClass: 'p-0', tailwindClasses: 'text-slate-900 dark:text-white' } },
                    ],
                    itemTemplate: [],
                    footerSlot: [],
                    eyebrow: '',
                    heading: '',
                    layoutMode: 'timeline',
                    limit: 20,
                    enableSearch: false,
                    columnsDesktop: 1,
                    paddingClass: 'py-8 px-4 sm:px-6 lg:px-8',
                    maxWidthClass: 'max-w-5xl mx-auto',
                },
            },
        ],
    }),
    makeCollectionPage({
        idPrefix: 'about-mission',
        title: 'Institutional Mission',
        slug: 'about/mission',
        page_type: 'about',
        eyebrow: 'Our Purpose',
        heading: 'Core Educational Mission',
        description: 'Guiding principles shaping student mentorship, research curiosity, and ethical citizenship.',
        sourceKey: 'missions',
        columnsDesktop: 2,
        backLabel: 'Back to About',
        backHref: '/about',
    }),
    makeCollectionPage({
        idPrefix: 'about-vision',
        title: 'Institutional Vision',
        slug: 'about/vision',
        page_type: 'about',
        eyebrow: 'Future Outlook',
        heading: 'Long-Term Academic Vision',
        description: 'Shaping tomorrow’s scholars, innovators, and community leaders.',
        sourceKey: 'visions',
        columnsDesktop: 2,
        backLabel: 'Back to About',
        backHref: '/about',
    }),

    // 3. Admissions & Interactive Workflows
    makeModulePage({ idPrefix: 'adm', title: 'Admissions Portal', slug: 'admission', page_type: 'admission', moduleKey: 'admission' }),
    makeModulePage({ idPrefix: 'adm-apply', title: 'Apply for Admission', slug: 'admission/apply', page_type: 'admission', moduleKey: 'admission/apply' }),
    makeModulePage({ idPrefix: 'adm-admit', title: 'Download Admit Card', slug: 'admission/admit-card', page_type: 'admission', moduleKey: 'admission/admit-card' }),
    makeModulePage({ idPrefix: 'adm-res', title: 'Admission Selection Results', slug: 'admission/results', page_type: 'admission', moduleKey: 'admission/results' }),
    makeModulePage({ idPrefix: 'adm-up', title: 'Upload Admission Documents', slug: 'admission/upload/[id]', page_type: 'admission', moduleKey: 'admission/upload/[id]' }),

    // 4. Alumni & Collaborations
    {
        title: 'Alumni Association',
        slug: 'alumni',
        page_type: 'alumni',
        is_homepage: false,
        puck_data: {
            root: { props: { title: 'Alumni Association' } },
            content: [
                {
                    type: 'DynamicPageHeaderBlock',
                    props: {
                        id: 'alumni-hdr',
                        content: [
                            { type: 'TailwindBadgePill', props: { id: 'alm-badge', text: 'Graduates Network', variant: 'eyebrow' } },
                            { type: 'TailwindHeadingText', props: { id: 'alm-h1', tag: 'h1', eyebrow: '', text: 'Institutional Alumni Association', fontFamilyClass: 'font-sans', fontSizeClass: 'text-3xl sm:text-4xl lg:text-5xl', fontWeightClass: 'font-semibold', paddingClass: 'p-0', tailwindClasses: 'tracking-tight text-slate-900 dark:text-white' } },
                            { type: 'TailwindTextBlock', props: { id: 'alm-desc', text: 'Connecting graduates across academia, engineering enterprises, public service, and research fellowships.', paddingClass: 'p-0', tailwindClasses: 'max-w-3xl text-slate-600 dark:text-slate-300' } },
                        ],
                        eyebrow: '',
                        title: '',
                        description: '',
                        fontFamilyClass: 'font-sans',
                    },
                },
                {
                    type: 'DynamicApiCollectionBlock',
                    props: {
                        id: 'alumni-directory',
                        headerSlot: [
                            { type: 'TailwindBadgePill', props: { id: 'almd-badge', text: 'Graduated Cohorts', variant: 'eyebrow' } },
                            { type: 'TailwindHeadingText', props: { id: 'almd-h2', tag: 'h2', eyebrow: '', text: 'Graduated Students & Alumni Directory', fontFamilyClass: 'font-sans', fontSizeClass: 'text-2xl sm:text-3xl', fontWeightClass: 'font-semibold', paddingClass: 'p-0', tailwindClasses: 'text-slate-900 dark:text-white tracking-tight' } },
                            { type: 'TailwindTextBlock', props: { id: 'almd-sub', text: 'Verified institution graduates grouped by academic department, class, session, and semester.', paddingClass: 'p-0', tailwindClasses: 'max-w-2xl text-slate-600 dark:text-slate-400' } },
                        ],
                        itemTemplate: [],
                        footerSlot: [],
                        eyebrow: '',
                        heading: '',
                        subheading: '',
                        sourceKey: 'alumni',
                        layoutMode: 'grid',
                        columnsDesktop: 3,
                        columnsTablet: 2,
                        columnsMobile: 1,
                        limit: 48,
                        enableSearch: true,
                        titleField: 'name',
                        subtitleField: 'passing_class',
                        badgeField: 'graduation_year',
                        descriptionField: 'achievements',
                        imageField: 'photo_url',
                    },
                },
                {
                    type: 'FeatureHighlightsBlock',
                    props: {
                        id: 'alumni-pillars',
                        headerSlot: [
                            { type: 'TailwindBadgePill', props: { id: 'almp-badge', text: 'Network Benefits', variant: 'eyebrow', textAlignClass: 'text-center justify-center' } },
                            { type: 'TailwindHeadingText', props: { id: 'almp-h2', tag: 'h2', eyebrow: '', text: 'Lifelong Connection & Mentorship', fontFamilyClass: 'font-sans', fontSizeClass: 'text-2xl sm:text-3xl', fontWeightClass: 'font-semibold', textAlignClass: 'text-center', selfAlignClass: 'self-center mx-auto', tailwindClasses: 'text-slate-900 dark:text-white tracking-tight' } },
                            { type: 'TailwindTextBlock', props: { id: 'almp-sub', text: 'Stay engaged with your alma mater and mentor the next cohort of scholars.', textAlignClass: 'text-center', selfAlignClass: 'self-center mx-auto', tailwindClasses: 'max-w-2xl text-slate-600 dark:text-slate-400' } },
                        ],
                        contentSlot: [
                            {
                                type: 'TailwindFlexGridBox',
                                props: {
                                    id: 'almp-grid',
                                    columnsDesktop: 3,
                                    columnsTablet: 2,
                                    columnsMobile: 1,
                                    gapClass: 'gap-5',
                                    maxWidthClass: 'max-w-6xl mx-auto',
                                    paddingClass: 'p-0',
                                    col_0: [
                                        {
                                            type: 'TailwindCardBox',
                                            props: {
                                                id: 'almp-c1',
                                                paddingClass: 'p-6',
                                                tailwindClasses: 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700/80',
                                                content: [
                                                    { type: 'TailwindBadgePill', props: { id: 'almp-c1-b', text: '01 • Registry', variant: 'eyebrow' } },
                                                    { type: 'TailwindHeadingText', props: { id: 'almp-c1-h', tag: 'h3', eyebrow: '', text: 'Global Alumni Directory', fontFamilyClass: 'font-sans', fontSizeClass: 'text-base', fontWeightClass: 'font-semibold', paddingClass: 'p-0', tailwindClasses: 'text-slate-900 dark:text-white' } },
                                                    { type: 'TailwindTextBlock', props: { id: 'almp-c1-t', text: 'Exchange technical insights and professional mentorship worldwide.', paddingClass: 'p-0' } },
                                                    { type: 'TailwindButton', props: { id: 'almp-c1-btn', label: 'Contact Office', href: '/contact', variant: 'outline', size: 'sm' } },
                                                ],
                                            },
                                        },
                                    ],
                                    col_1: [
                                        {
                                            type: 'TailwindCardBox',
                                            props: {
                                                id: 'almp-c2',
                                                paddingClass: 'p-6',
                                                tailwindClasses: 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700/80',
                                                content: [
                                                    { type: 'TailwindBadgePill', props: { id: 'almp-c2-b', text: '02 • Careers', variant: 'eyebrow' } },
                                                    { type: 'TailwindHeadingText', props: { id: 'almp-c2-h', tag: 'h3', eyebrow: '', text: 'Industry Placements', fontFamilyClass: 'font-sans', fontSizeClass: 'text-base', fontWeightClass: 'font-semibold', paddingClass: 'p-0', tailwindClasses: 'text-slate-900 dark:text-white' } },
                                                    { type: 'TailwindTextBlock', props: { id: 'almp-c2-t', text: 'Internship sponsorships and career guidance from established graduates.', paddingClass: 'p-0' } },
                                                    { type: 'TailwindButton', props: { id: 'almp-c2-btn', label: 'Collaborations', href: '/collaborations', variant: 'outline', size: 'sm' } },
                                                ],
                                            },
                                        },
                                    ],
                                    col_2: [
                                        {
                                            type: 'TailwindCardBox',
                                            props: {
                                                id: 'almp-c3',
                                                paddingClass: 'p-6',
                                                tailwindClasses: 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700/80',
                                                content: [
                                                    { type: 'TailwindBadgePill', props: { id: 'almp-c3-b', text: '03 • Events', variant: 'eyebrow' } },
                                                    { type: 'TailwindHeadingText', props: { id: 'almp-c3-h', tag: 'h3', eyebrow: '', text: 'Annual Convocations & Talks', fontFamilyClass: 'font-sans', fontSizeClass: 'text-base', fontWeightClass: 'font-semibold', paddingClass: 'p-0', tailwindClasses: 'text-slate-900 dark:text-white' } },
                                                    { type: 'TailwindTextBlock', props: { id: 'almp-c3-t', text: 'Reunions, guest lectures, and curriculum advisory sessions.', paddingClass: 'p-0' } },
                                                    { type: 'TailwindButton', props: { id: 'almp-c3-btn', label: 'Upcoming Events', href: '/events', variant: 'outline', size: 'sm' } },
                                                ],
                                            },
                                        },
                                    ],
                                },
                            },
                        ],
                        eyebrow: '',
                        heading: '',
                        description: '',
                        columnsDesktop: 3,
                        cards: [],
                    },
                },
            ],
            zones: {},
        },
    },
    makeCollectionPage({
        idPrefix: 'collab',
        title: 'Collaborations & Partners',
        slug: 'collaborations',
        page_type: 'collaborations',
        eyebrow: 'Academic Network',
        heading: 'Institutional Collaborations & Partnerships',
        description: 'Official memorandums of understanding, research networks, and industry affiliations.',
        sourceKey: 'collaborations',
        columnsDesktop: 3,
    }),

    // 5. Awards, Classes, Clubs, Club News, Departments, Teachers, Faculty
    makeCollectionPage({
        idPrefix: 'awards',
        title: 'Awards & Accreditations',
        slug: 'awards',
        page_type: 'awards',
        eyebrow: 'Recognition',
        heading: 'Awards & Academic Honors',
        description: 'Institutional accreditations, national prizes, and verified educational distinctions.',
        sourceKey: 'awards',
        columnsDesktop: 3,
        linkPrefix: '/awards',
        linkSlugField: 'slug',
    }),
    makeModulePage({ idPrefix: 'award-detail', title: 'Award Detail', slug: 'awards/[slug]', page_type: 'detail', moduleKey: 'awards/[slug]' }),

    makeCollectionPage({
        idPrefix: 'classes',
        title: 'Academic Classes & Curriculum',
        slug: 'classes',
        page_type: 'classes',
        eyebrow: 'Curriculum Tiers',
        heading: 'Class Programs & Grade Levels',
        description: 'Browse active class structures, subject syllabi, and assigned academic divisions.',
        sourceKey: 'classes',
        columnsDesktop: 3,
        linkPrefix: '/classes',
        linkSlugField: 'id',
    }),
    makeModulePage({ idPrefix: 'class-detail', title: 'Class Program Detail', slug: 'classes/[id]', page_type: 'detail', moduleKey: 'classes/[id]' }),

    makeCollectionPage({
        idPrefix: 'clubs',
        title: 'Student Clubs & Societies',
        slug: 'clubs',
        page_type: 'clubs',
        eyebrow: 'Co-Curriculars',
        heading: 'Student Activity Clubs & Guilds',
        description: 'Discover robotics labs, debate teams, cultural societies, and student leadership groups.',
        sourceKey: 'clubs',
        columnsDesktop: 3,
        linkPrefix: '/clubs',
        linkSlugField: 'slug',
    }),
    makeModulePage({ idPrefix: 'club-detail', title: 'Club Detail', slug: 'clubs/[slug]', page_type: 'detail', moduleKey: 'clubs/[slug]' }),

    makeCollectionPage({
        idPrefix: 'club-news',
        title: 'Club News & Bulletins',
        slug: 'club-news',
        page_type: 'club-news',
        eyebrow: 'Student Organizations',
        heading: 'Club News & Society Highlights',
        description: 'Latest activity reports, competitions, and student guild announcements.',
        sourceKey: 'club-news',
        columnsDesktop: 3,
        linkPrefix: '/club-news',
        linkSlugField: 'slug',
    }),
    makeModulePage({ idPrefix: 'club-news-detail', title: 'Club News Article', slug: 'club-news/[slug]', page_type: 'detail', moduleKey: 'club-news/[slug]' }),

    makeCollectionPage({
        idPrefix: 'depts',
        title: 'Academic Departments',
        slug: 'departments',
        page_type: 'departments',
        eyebrow: 'Faculties & Wings',
        heading: 'Academic Departments',
        description: 'Explore subject divisions, faculty heads, and specialized academic tracks.',
        sourceKey: 'departments',
        columnsDesktop: 3,
        linkPrefix: '/departments',
        linkSlugField: 'slug',
    }),
    makeModulePage({ idPrefix: 'dept-detail', title: 'Department Detail', slug: 'departments/[slug]', page_type: 'detail', moduleKey: 'departments/[slug]' }),

    makeCollectionPage({
        idPrefix: 'teachers',
        title: 'Teachers & Faculty Directory',
        slug: 'teachers',
        page_type: 'teachers',
        eyebrow: 'Academic Educators',
        heading: 'Faculty & Teaching Directory',
        description: 'Meet our subject specialists, department heads, and dedicated educators.',
        sourceKey: 'teachers',
        columnsDesktop: 4,
        linkPrefix: '/teachers',
        linkSlugField: 'username',
    }),
    makeCollectionPage({
        idPrefix: 'faculty',
        title: 'Faculty Directory',
        slug: 'faculty',
        page_type: 'faculty',
        eyebrow: 'Academic Educators',
        heading: 'Faculty Directory',
        description: 'Browse verified institutional teachers, lecturers, and academic mentors.',
        sourceKey: 'teachers',
        columnsDesktop: 4,
        linkPrefix: '/teachers',
        linkSlugField: 'username',
    }),
    makeModulePage({ idPrefix: 'teacher-detail', title: 'Faculty Profile', slug: 'teachers/[username]', page_type: 'detail', moduleKey: 'teachers/[username]' }),

    // 6. Courses
    makeModulePage({ idPrefix: 'courses', title: 'Courses & Learning Catalog', slug: 'courses', page_type: 'courses', moduleKey: 'courses' }),
    makeModulePage({ idPrefix: 'course-detail', title: 'Course Details & Enrollment', slug: 'courses/[slug]', page_type: 'detail', moduleKey: 'courses/[slug]' }),

    // 7. Notices, Events, News
    makeCollectionPage({
        idPrefix: 'notices',
        title: 'Official Notices & Circulars',
        slug: 'notices',
        page_type: 'notices',
        eyebrow: 'Registry Bulletin',
        heading: 'Official Notices & Circulars',
        description: 'Access latest exam routines, administrative notices, and downloadable circulars.',
        sourceKey: 'notices',
        layoutMode: 'list',
        columnsDesktop: 1,
        linkPrefix: '/notices',
        linkSlugField: 'slug',
    }),
    makeModulePage({ idPrefix: 'notice-detail', title: 'Notice Details', slug: 'notices/[slug]', page_type: 'detail', moduleKey: 'notices/[slug]' }),

    makeCollectionPage({
        idPrefix: 'events',
        title: 'Campus Events & Calendar',
        slug: 'events',
        page_type: 'events',
        eyebrow: 'Campus Calendar',
        heading: 'Upcoming Events & Symposiums',
        description: 'Explore academic conferences, cultural nights, sports meets, and registration schedules.',
        sourceKey: 'events',
        columnsDesktop: 3,
        linkPrefix: '/events',
        linkSlugField: 'slug',
    }),
    makeModulePage({ idPrefix: 'event-detail', title: 'Event Details & Registration', slug: 'events/[slug]', page_type: 'detail', moduleKey: 'events/[slug]' }),

    makeCollectionPage({
        idPrefix: 'news',
        title: 'Campus News & Stories',
        slug: 'news',
        page_type: 'news',
        eyebrow: 'Campus Journalism',
        heading: 'Latest News & Press Releases',
        description: 'Updates on campus initiatives, student awards, and faculty research.',
        sourceKey: 'news',
        columnsDesktop: 3,
        linkPrefix: '/news',
        linkSlugField: 'slug',
    }),
    makeModulePage({ idPrefix: 'news-detail', title: 'News Article', slug: 'news/[slug]', page_type: 'detail', moduleKey: 'news/[slug]' }),

    // 8. Facilities, Classrooms, Hostels
    makeCollectionPage({
        idPrefix: 'facilities',
        title: 'Campus Facilities & Labs',
        slug: 'facilities',
        page_type: 'facilities',
        eyebrow: 'Campus Infrastructure',
        heading: 'Campus Facilities & Student Services',
        description: 'Modern laboratories, libraries, smart classrooms, and residential hostels.',
        sourceKey: 'facilities',
        columnsDesktop: 3,
        extraBlocks: [
            {
                type: 'TailwindButtonRow',
                props: {
                    id: 'fac-btns',
                    alignment: 'justify-center',
                    content: [
                        { type: 'TailwindButton', props: { id: 'fac-btn-1', label: 'Classrooms & Lecture Halls', href: '/facilities/classrooms', variant: 'outline' } },
                        { type: 'TailwindButton', props: { id: 'fac-btn-2', label: 'Residential Hostels', href: '/facilities/hostels', variant: 'primary' } },
                    ],
                },
            },
        ],
    }),
    {
        title: 'Classrooms & Lecture Halls',
        slug: 'facilities/classrooms',
        page_type: 'facilities',
        is_homepage: false,
        puck_data: {
            root: { props: { title: 'Classrooms & Lecture Halls' } },
            content: [
                {
                    type: 'DynamicPageHeaderBlock',
                    props: {
                        id: 'clsrm-hdr',
                        content: [
                            { type: 'TailwindButton', props: { id: 'clsrm-back', label: 'Back to Facilities Hub', href: '/facilities', variant: 'outline', size: 'sm' } },
                            { type: 'TailwindBadgePill', props: { id: 'clsrm-badge', text: 'Learning Spaces', variant: 'eyebrow' } },
                            { type: 'TailwindHeadingText', props: { id: 'clsrm-h1', tag: 'h1', eyebrow: '', text: 'Classrooms & Lecture Halls', fontFamilyClass: 'font-sans', fontSizeClass: 'text-3xl sm:text-4xl lg:text-5xl', fontWeightClass: 'font-semibold', paddingClass: 'p-0', tailwindClasses: 'tracking-tight text-slate-900 dark:text-white' } },
                            { type: 'TailwindTextBlock', props: { id: 'clsrm-desc', text: 'Designed for acoustic clarity, digital interactivity, and ergonomic study comfort.', paddingClass: 'p-0', tailwindClasses: 'max-w-3xl text-slate-600 dark:text-slate-300' } },
                        ],
                        backLabel: '',
                        backHref: '/facilities',
                        eyebrow: '',
                        title: '',
                        description: '',
                        fontFamilyClass: 'font-sans',
                    },
                },
                {
                    type: 'FeatureHighlightsBlock',
                    props: {
                        id: 'clsrm-features',
                        headerSlot: [
                            { type: 'TailwindBadgePill', props: { id: 'clsrm-f-b', text: 'Classroom Standards', variant: 'eyebrow', textAlignClass: 'text-center justify-center' } },
                            { type: 'TailwindHeadingText', props: { id: 'clsrm-f-h', tag: 'h2', eyebrow: '', text: 'Smart Instruction Infrastructure', fontFamilyClass: 'font-sans', fontSizeClass: 'text-2xl sm:text-3xl', fontWeightClass: 'font-semibold', textAlignClass: 'text-center', selfAlignClass: 'self-center mx-auto', tailwindClasses: 'text-slate-900 dark:text-white tracking-tight' } },
                            { type: 'TailwindTextBlock', props: { id: 'clsrm-f-d', text: 'Multimedia projection, redundant campus fiber connectivity, and climate-controlled learning rooms.', textAlignClass: 'text-center', selfAlignClass: 'self-center mx-auto', tailwindClasses: 'max-w-2xl text-slate-600 dark:text-slate-400' } },
                        ],
                        contentSlot: [
                            {
                                type: 'TailwindFlexGridBox',
                                props: {
                                    id: 'clsrm-f-grid',
                                    columnsDesktop: 3,
                                    columnsTablet: 2,
                                    columnsMobile: 1,
                                    gapClass: 'gap-5',
                                    maxWidthClass: 'max-w-6xl mx-auto',
                                    paddingClass: 'p-0',
                                    col_0: [
                                        {
                                            type: 'TailwindCardBox',
                                            props: {
                                                id: 'clsrm-c1',
                                                paddingClass: 'p-6',
                                                tailwindClasses: 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700/80',
                                                content: [
                                                    { type: 'TailwindBadgePill', props: { id: 'clsrm-c1-b', text: 'Standard 01', variant: 'eyebrow' } },
                                                    { type: 'TailwindHeadingText', props: { id: 'clsrm-c1-h', tag: 'h3', eyebrow: '', text: 'Interactive Projector Systems', fontFamilyClass: 'font-sans', fontSizeClass: 'text-base', fontWeightClass: 'font-semibold', paddingClass: 'p-0', tailwindClasses: 'text-slate-900 dark:text-white' } },
                                                    { type: 'TailwindTextBlock', props: { id: 'clsrm-c1-t', text: 'Smart overhead displays and digital boards enable seamless simulations.', paddingClass: 'p-0' } },
                                                ],
                                            },
                                        },
                                    ],
                                    col_1: [
                                        {
                                            type: 'TailwindCardBox',
                                            props: {
                                                id: 'clsrm-c2',
                                                paddingClass: 'p-6',
                                                tailwindClasses: 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700/80',
                                                content: [
                                                    { type: 'TailwindBadgePill', props: { id: 'clsrm-c2-b', text: 'Standard 02', variant: 'eyebrow' } },
                                                    { type: 'TailwindHeadingText', props: { id: 'clsrm-c2-h', tag: 'h3', eyebrow: '', text: 'Campus Fiber & Backup Power', fontFamilyClass: 'font-sans', fontSizeClass: 'text-base', fontWeightClass: 'font-semibold', paddingClass: 'p-0', tailwindClasses: 'text-slate-900 dark:text-white' } },
                                                    { type: 'TailwindTextBlock', props: { id: 'clsrm-c2-t', text: 'Continuous electrical redundancy keeps lab computers running smoothly.', paddingClass: 'p-0' } },
                                                ],
                                            },
                                        },
                                    ],
                                    col_2: [
                                        {
                                            type: 'TailwindCardBox',
                                            props: {
                                                id: 'clsrm-c3',
                                                paddingClass: 'p-6',
                                                tailwindClasses: 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700/80',
                                                content: [
                                                    { type: 'TailwindBadgePill', props: { id: 'clsrm-c3-b', text: 'Standard 03', variant: 'eyebrow' } },
                                                    { type: 'TailwindHeadingText', props: { id: 'clsrm-c3-h', tag: 'h3', eyebrow: '', text: 'Controlled Climate & Acoustics', fontFamilyClass: 'font-sans', fontSizeClass: 'text-base', fontWeightClass: 'font-semibold', paddingClass: 'p-0', tailwindClasses: 'text-slate-900 dark:text-white' } },
                                                    { type: 'TailwindTextBlock', props: { id: 'clsrm-c3-t', text: 'Air filtration and balanced lighting support student focus.', paddingClass: 'p-0' } },
                                                ],
                                            },
                                        },
                                    ],
                                },
                            },
                        ],
                        eyebrow: '',
                        heading: '',
                        description: '',
                        columnsDesktop: 3,
                        cards: [],
                    },
                },
            ],
            zones: {},
        },
    },
    makeCollectionPage({
        idPrefix: 'hostels',
        title: 'Residential Hostels & Halls',
        slug: 'facilities/hostels',
        page_type: 'facilities',
        eyebrow: 'Student Residences',
        heading: 'Campus Hostels & Residence Halls',
        description: 'Safe, supervised campus residences with study lounges and online seat applications.',
        sourceKey: 'hostels',
        columnsDesktop: 3,
        backLabel: 'Back to Facilities Hub',
        backHref: '/facilities',
        linkPrefix: '/facilities/hostels',
        linkSlugField: 'id',
        extraBlocks: [
            {
                type: 'TailwindButtonRow',
                props: {
                    id: 'hostel-apply-btn',
                    alignment: 'justify-center',
                    content: [
                        { type: 'TailwindButton', props: { id: 'hostel-apply-cta', label: 'Apply for Hostel Seat', href: '/facilities/hostels/apply', variant: 'primary' } },
                    ],
                },
            },
        ],
    }),
    makeModulePage({ idPrefix: 'hostel-apply', title: 'Apply for Hostel Residence', slug: 'facilities/hostels/apply', page_type: 'facilities', moduleKey: 'facilities/hostels/apply' }),
    makeModulePage({ idPrefix: 'hostel-detail', title: 'Hostel Hall Details', slug: 'facilities/hostels/[id]', page_type: 'detail', moduleKey: 'facilities/hostels/[id]' }),

    // 9. FAQs, Gallery, Policies, Contact
    makeCollectionPage({
        idPrefix: 'faqs',
        title: 'Frequently Asked Questions',
        slug: 'faqs',
        page_type: 'faqs',
        eyebrow: 'Help Center',
        heading: 'Frequently Asked Questions',
        description: 'Answers regarding admissions, tuition billing, online portals, and campus life.',
        sourceKey: 'faqs',
        layoutMode: 'accordion',
        columnsDesktop: 1,
    }),
    makeCollectionPage({
        idPrefix: 'gallery',
        title: 'Campus Photo Gallery',
        slug: 'gallery',
        page_type: 'gallery',
        eyebrow: 'Visual Archive',
        heading: 'Campus Life & Events Gallery',
        description: 'Moments from graduations, laboratory fairs, athletic championships, and campus life.',
        sourceKey: 'gallery',
        layoutMode: 'gallery',
        columnsDesktop: 3,
    }),
    makeCollectionPage({
        idPrefix: 'policies',
        title: 'Institutional Policies & Codes',
        slug: 'policies',
        page_type: 'policies',
        eyebrow: 'Governance & Compliance',
        heading: 'Campus Policies & Academic Regulations',
        description: 'Official codes of conduct, exam regulations, fee policies, and student charters.',
        sourceKey: 'policies',
        layoutMode: 'list',
        columnsDesktop: 1,
    }),
    makeModulePage({ idPrefix: 'contact', title: 'Contact Campus Office', slug: 'contact', page_type: 'contact', moduleKey: 'contact' }),

    // 10. Online Fee Payments & Student Fees
    makeModulePage({ idPrefix: 'pay', title: 'Online Fee Payment Portal', slug: 'pay', page_type: 'pay', moduleKey: 'pay' }),
    makeModulePage({ idPrefix: 'pay-adm', title: 'Pay Admission Fees', slug: 'pay/admission-fees', page_type: 'pay', moduleKey: 'pay/admission-fees' }),
    makeModulePage({ idPrefix: 'pay-adm-id', title: 'Admission Fee Checkout', slug: 'pay/admission-fees/[id]', page_type: 'pay', moduleKey: 'pay/admission-fees/[id]' }),
    makeModulePage({ idPrefix: 'pay-edu', title: 'Pay Education / Tuition Fees', slug: 'pay/education-fees', page_type: 'pay', moduleKey: 'pay/education-fees' }),
    makeModulePage({ idPrefix: 'pay-exam', title: 'Pay Examination Fees', slug: 'pay/exam-fees', page_type: 'pay', moduleKey: 'pay/exam-fees' }),
    makeModulePage({ idPrefix: 'pay-res', title: 'Pay Residential Hostel Fees', slug: 'pay/residential-fees', page_type: 'pay', moduleKey: 'pay/residential-fees' }),
    makeModulePage({ idPrefix: 'stu-fees', title: 'Student Fee Schedule', slug: 'student-fees', page_type: 'fees', moduleKey: 'student-fees' }),

    // 11. Results & Document Verifications
    makeModulePage({ idPrefix: 'res', title: 'Results Portal', slug: 'results', page_type: 'results', moduleKey: 'results' }),
    makeModulePage({ idPrefix: 'res-acad', title: 'Academic Exam Results', slug: 'results/academic', page_type: 'results', moduleKey: 'results/academic' }),
    makeModulePage({ idPrefix: 'res-adm', title: 'Admission Merit Results', slug: 'results/admission', page_type: 'results', moduleKey: 'results/admission' }),
    makeModulePage({ idPrefix: 'ver-id', title: 'Verify ID Card', slug: 'verify-id-card', page_type: 'verify', moduleKey: 'verify-id-card' }),
    makeModulePage({ idPrefix: 'ver-stu', title: 'Verify Student', slug: 'verify-student', page_type: 'verify', moduleKey: 'verify-student' }),
    makeModulePage({ idPrefix: 'ver-tc', title: 'Verify Transfer Certificate', slug: 'verify-tc', page_type: 'verify', moduleKey: 'verify-tc' }),
    makeModulePage({ idPrefix: 'ver-testi', title: 'Verify Testimonial', slug: 'verify-testimonial', page_type: 'verify', moduleKey: 'verify-testimonial' }),
];

/**
 * Matches a URL path segment (e.g. "about/board" or "notices/annual-exam") against
 * published theme pages (supporting both exact slug and dynamic "[param]" patterns).
 */
export function matchThemePageByPath(
    pages: ThemePageRecord[],
    rawSlugPath: string
): { page: ThemePageRecord; routeParams: Record<string, string> } | null {
    if (!Array.isArray(pages) || pages.length === 0) return null;
    const cleanTarget = String(rawSlugPath || '').trim().replace(/^\/+|\/+$/g, '').toLowerCase();
    const published = pages.filter((p) => p.is_published !== false);

    if (!cleanTarget || cleanTarget === 'home') {
        const homePage =
            published.find((p) => p.is_homepage) ||
            published.find((p) => String(p.slug || '').toLowerCase() === 'home' || p.page_type === 'home') ||
            null;
        return homePage ? { page: homePage, routeParams: {} } : null;
    }

    // 1. Exact slug match first (ensures static nested routes like facilities/hostels/apply win over [id])
    const exactMatch = published.find(
        (p) => String(p.slug || '').trim().replace(/^\/+|\/+$/g, '').toLowerCase() === cleanTarget
    );
    if (exactMatch) {
        return { page: exactMatch, routeParams: {} };
    }

    // 2. Dynamic parameter pattern match (e.g. "notices/[slug]" matching "notices/exam-schedule")
    const targetParts = cleanTarget.split('/').filter(Boolean);
    for (const p of published) {
        const patternParts = String(p.slug || '').trim().replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);
        if (patternParts.length !== targetParts.length) continue;

        const extracted: Record<string, string> = {};
        let matched = true;
        let dynamicCount = 0;

        for (let i = 0; i < patternParts.length; i++) {
            const pat = patternParts[i];
            const val = targetParts[i];
            const paramMatch = pat.match(/^\[([a-zA-Z0-9_]+)\]$/);
            if (paramMatch) {
                extracted[paramMatch[1]] = decodeURIComponent(val);
                dynamicCount++;
            } else if (pat.toLowerCase() !== val.toLowerCase()) {
                matched = false;
                break;
            }
        }

        if (matched && dynamicCount > 0) {
            return { page: p, routeParams: extracted };
        }
    }

    return null;
}
