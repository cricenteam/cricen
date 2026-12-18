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
                        backLabel: opts.backLabel || '',
                        backHref: opts.backHref || '/',
                        eyebrow: opts.eyebrow,
                        title: opts.heading,
                        description: opts.description,
                        alignment: 'text-left',
                        fontFamilyClass: 'font-serif',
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
                        eyebrow: opts.eyebrow,
                        heading: opts.heading,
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
                        badgeText: '',
                        headline: '',
                        subheadline: 'Empowering learners with progressive curriculum, research-led mentorship, and transparent digital campus governance.',
                        alignment: 'center',
                        showLiveStats: true,
                        primaryCtaLabel: 'Apply for Admission',
                        primaryCtaHref: '/admission/apply',
                        secondaryCtaLabel: 'Student Portal',
                        secondaryCtaHref: '/auth/student',
                        tertiaryCtaLabel: 'Notice Board',
                        tertiaryCtaHref: '/notices',
                        bgStyle: 'subtle',
                        paddingY: 'lg',
                    },
                },
                {
                    type: 'FeatureHighlightsBlock',
                    props: {
                        id: 'home-features-1',
                        eyebrow: 'Institutional Pillars',
                        heading: 'Scholarship, Infrastructure & Global Readiness',
                        description: 'Designed to nurture analytical inquiry, ethical leadership, and real-world competence across every grade and faculty.',
                        columnsDesktop: 3,
                        columnsTablet: 2,
                        columnsMobile: 1,
                        cards: [
                            { tag: '01 • Infrastructure', title: 'Smart Classrooms & STEM Labs', summary: 'Digital teaching aids, modern computing labs, and interactive science workspaces.', href: '/facilities' },
                            { tag: '02 • Mentorship', title: 'Dedicated Faculty Advisors', summary: 'Subject specialists focused on individualized student progress and research guidance.', href: '/teachers' },
                            { tag: '03 • Governance', title: 'Digital Campus Operations', summary: 'Unified academic results, attendance records, fee payments, and instant notices online.', href: '/pay' },
                        ],
                    },
                },
                {
                    type: 'DynamicNoticesBlock',
                    props: {
                        id: 'home-notices-1',
                        eyebrow: 'Official Bulletin',
                        heading: 'Administrative Notices & Circulars',
                        subheading: 'Updates released by the registrar office, exam cell, and departments.',
                        limit: 4,
                        columnsDesktop: 2,
                        showViewAll: true,
                    },
                },
                {
                    type: 'AdmissionCtaBlock',
                    props: {
                        id: 'home-admission-1',
                        eyebrow: 'Admissions Enrollment',
                        heading: 'Begin Your Educational Journey Today',
                        description: 'Submit admission applications online, upload credentials, and track selection merit lists seamlessly.',
                        primaryLabel: 'Apply Online',
                        primaryHref: '/admission/apply',
                        secondaryLabel: 'Admission Circulars',
                        secondaryHref: '/admission',
                    },
                },
                {
                    type: 'DynamicEventsBlock',
                    props: {
                        id: 'home-events-1',
                        eyebrow: 'Campus Life',
                        heading: 'Upcoming Campus Events',
                        subheading: 'Symposiums, cultural fests, athletics, and academic workshops.',
                        limit: 3,
                        columnsDesktop: 3,
                        showViewAll: true,
                    },
                },
                {
                    type: 'DynamicNewsBlock',
                    props: {
                        id: 'home-news-1',
                        eyebrow: 'Journalism & Stories',
                        heading: 'Latest Campus News',
                        subheading: 'Highlights from departments, faculty achievements, and student milestones.',
                        limit: 3,
                        columnsDesktop: 3,
                        showViewAll: true,
                    },
                },
                {
                    type: 'DynamicAwardsBlock',
                    props: {
                        id: 'home-awards-1',
                        eyebrow: 'Recognition',
                        heading: 'Awards & Accreditations',
                        subheading: 'Institutional distinctions and verified board credentials.',
                        limit: 4,
                        showViewAll: true,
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
                        badgeText: 'About Our Institution',
                        headline: 'Heritage of Scholarship & Purpose',
                        subheadline: 'Discover our founding vision, governing trustees, campus infrastructure, and dedication to accessible education.',
                        alignment: 'left',
                        showLiveStats: true,
                        primaryCtaLabel: 'Governing Board',
                        primaryCtaHref: '/about/board',
                        secondaryCtaLabel: 'Mission & Vision',
                        secondaryCtaHref: '/about/mission',
                        tertiaryCtaLabel: 'Campus Tour',
                        tertiaryCtaHref: '/about/campus',
                        bgStyle: 'gradient',
                        paddingY: 'md',
                    },
                },
                {
                    type: 'DynamicApiCollectionBlock',
                    props: {
                        id: 'about-entries',
                        sourceKey: 'abouts',
                        eyebrow: 'Institutional Profile',
                        heading: 'Leadership & Overview',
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
                        eyebrow: 'Governance',
                        heading: 'Board & Trustees',
                        layoutMode: 'grid',
                        limit: 4,
                        enableSearch: false,
                        columnsDesktop: 4,
                        viewAllHref: '/about/board',
                        viewAllLabel: 'Full Board Directory',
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
                    eyebrow: 'Milestones',
                    heading: 'Key Institutional Milestones',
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
                        eyebrow: 'Graduates Network',
                        title: 'Institutional Alumni Association',
                        description: 'Connecting graduates across academia, engineering enterprises, public service, and research fellowships.',
                    },
                },
                {
                    type: 'DynamicApiCollectionBlock',
                    props: {
                        id: 'alumni-directory',
                        eyebrow: 'Graduated Cohorts',
                        heading: 'Graduated Students & Alumni Directory',
                        description: 'Verified institution graduates grouped by academic department, class, session, and semester.',
                        sourceKey: 'alumni',
                        endpoint: 'alumni',
                        responseKey: 'alumni',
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
                        eyebrow: 'Network Benefits',
                        heading: 'Lifelong Connection & Mentorship',
                        description: 'Stay engaged with your alma mater and mentor the next cohort of scholars.',
                        columnsDesktop: 3,
                        columnsTablet: 2,
                        columnsMobile: 1,
                        cards: [
                            { tag: '01 • Registry', title: 'Global Alumni Directory', summary: 'Exchange technical insights and professional mentorship worldwide.', href: '/contact' },
                            { tag: '02 • Careers', title: 'Industry Placements', summary: 'Internship sponsorships and career guidance from established graduates.', href: '/collaborations' },
                            { tag: '03 • Events', title: 'Annual Convocations & Talks', summary: 'Reunions, guest lectures, and curriculum advisory sessions.', href: '/events' },
                        ],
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
                    buttons: [
                        { label: 'Classrooms & Lecture Halls', href: '/facilities/classrooms', variant: 'outline' },
                        { label: 'Residential Hostels', href: '/facilities/hostels', variant: 'primary' },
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
                        backLabel: 'Back to Facilities Hub',
                        backHref: '/facilities',
                        eyebrow: 'Learning Spaces',
                        title: 'Classrooms & Lecture Halls',
                        description: 'Designed for acoustic clarity, digital interactivity, and ergonomic study comfort.',
                    },
                },
                {
                    type: 'FeatureHighlightsBlock',
                    props: {
                        id: 'clsrm-features',
                        eyebrow: 'Classroom Standards',
                        heading: 'Smart Instruction Infrastructure',
                        description: 'Multimedia projection, redundant campus fiber connectivity, and climate-controlled learning rooms.',
                        columnsDesktop: 3,
                        cards: [
                            { tag: 'Standard 01', title: 'Interactive Projector Systems', summary: 'Smart overhead displays and digital boards enable seamless simulations.' },
                            { tag: 'Standard 02', title: 'Campus Fiber & Backup Power', summary: 'Continuous electrical redundancy keeps lab computers running smoothly.' },
                            { tag: 'Standard 03', title: 'Controlled Climate & Acoustics', summary: 'Air filtration and balanced lighting support student focus.' },
                        ],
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
                    buttons: [
                        { label: 'Apply for Hostel Seat', href: '/facilities/hostels/apply', variant: 'primary' },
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
