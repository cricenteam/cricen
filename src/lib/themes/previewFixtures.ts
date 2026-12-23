import { buildCanonicalFeedEndpoint } from './liveApiFetchCache';
import { getApiSourceSpec } from './apiDataSources';

export const DEMO_NOTICES = [
    {
        id: 901,
        title: 'Fall Academic Session Class Commencement & Orientation Schedule',
        slug: 'fall-academic-orientation',
        description: 'All incoming cohorts are advised to complete ID verification at Registrar Desk B before Monday.',
        target_audience: 'all',
        is_pinned: true,
        published_date: '2026-12-15T09:00:00Z',
    },
    {
        id: 902,
        title: 'Mid-Term Examination Hall Routine & Seat Plan Published',
        slug: 'midterm-exam-routine',
        description: 'Students can download their verified admit card directly from the student portal.',
        target_audience: 'students',
        is_pinned: true,
        published_date: '2026-12-12T10:30:00Z',
    },
    {
        id: 903,
        title: 'Annual STEM & Robotics Fair Project Abstract Deadline',
        slug: 'stem-robotics-fair-deadline',
        description: 'Submit team rosters and prototype summaries via the Academic Club Coordinator.',
        target_audience: 'all',
        is_pinned: false,
        published_date: '2026-12-10T11:00:00Z',
    },
    {
        id: 904,
        title: 'Merit Scholarship & Stipend Application Window Now Open',
        slug: 'merit-scholarship-window',
        description: 'High-achieving scholars may apply with semester transcripts before the registrar cutoff.',
        target_audience: 'students',
        is_pinned: false,
        published_date: '2026-12-08T08:45:00Z',
    },
    {
        id: 905,
        title: 'Digital Library Extended Reading Hours During Assessment Week',
        slug: 'library-extended-hours',
        description: 'Central reading hall and computer research labs remain open until 9:00 PM daily.',
        target_audience: 'all',
        is_pinned: false,
        published_date: '2026-12-05T14:15:00Z',
    },
    {
        id: 906,
        title: 'Parent-Faculty Academic Progress Review Conference',
        slug: 'parent-faculty-conference',
        description: 'Scheduled department-wise briefings covering semester attendance and assessment outcomes.',
        target_audience: 'parents',
        is_pinned: false,
        published_date: '2026-12-02T12:00:00Z',
    },
];

export const DEMO_COURSES = [
    {
        id: 801,
        title: 'Higher Mathematics & Analytical Calculus Cohort',
        slug: 'higher-mathematics-calculus',
        description: 'Live interactive problem sets, lecture archives, and weekly proctored evaluations.',
        price: 1800,
        is_free: false,
        currency_code: 'BDT',
        currency_symbol: '৳',
        level: 'Intermediate',
        duration_label: '12 Weeks',
        class_name: 'Grade XII',
        subject_name: 'Mathematics',
        primary_teacher_name: 'Nadia Karim',
        enrolled_count: 64,
        seats_remaining: 16,
        lessons_count: 24,
    },
    {
        id: 802,
        title: 'Full-Stack Web Engineering & Data Structures',
        slug: 'fullstack-web-algorithms',
        description: 'Hands-on systems curriculum covering TypeScript, Postgres SQL, and React architecture.',
        price: 2500,
        is_free: false,
        currency_code: 'BDT',
        currency_symbol: '৳',
        level: 'Beginner',
        duration_label: '16 Weeks',
        class_name: 'CS Track',
        subject_name: 'Computer Science',
        primary_teacher_name: 'Prof. Mahmud Hasan',
        enrolled_count: 92,
        seats_remaining: 8,
        lessons_count: 32,
    },
    {
        id: 803,
        title: 'Applied Physics Mechanics & Electromagnetism Lab',
        slug: 'applied-physics-lab',
        description: 'Conceptual derivations paired with board exam structured drills and simulated experiments.',
        price: 1600,
        is_free: false,
        currency_code: 'BDT',
        currency_symbol: '৳',
        level: 'Advanced',
        duration_label: '10 Weeks',
        class_name: 'Grade XI',
        subject_name: 'Physics',
        primary_teacher_name: 'Dr. Farhana Rahman',
        enrolled_count: 48,
        seats_remaining: 22,
        lessons_count: 20,
    },
    {
        id: 804,
        title: 'Academic English Composition & Rhetoric Mastery',
        slug: 'academic-english-mastery',
        description: 'Structured writing workshops, reading comprehension, and research citation drills.',
        price: 1200,
        is_free: false,
        currency_code: 'BDT',
        currency_symbol: '৳',
        level: 'All Levels',
        duration_label: '8 Weeks',
        class_name: 'Foundation',
        subject_name: 'English',
        primary_teacher_name: 'Tariq Ahmed',
        enrolled_count: 55,
        seats_remaining: 25,
        lessons_count: 16,
    },
    {
        id: 805,
        title: 'Foundational Organic & Analytical Chemistry',
        slug: 'organic-analytical-chemistry',
        description: 'Reaction mechanisms, volumetric titration prep, and guided weekly quizzes.',
        price: 1500,
        is_free: false,
        currency_code: 'BDT',
        currency_symbol: '৳',
        level: 'Intermediate',
        duration_label: '12 Weeks',
        class_name: 'Science Track',
        subject_name: 'Chemistry',
        primary_teacher_name: 'Dr. Samira Chowdhury',
        enrolled_count: 41,
        seats_remaining: 19,
        lessons_count: 22,
    },
    {
        id: 806,
        title: 'Open Campus Orientation & Study Skills Workshop',
        slug: 'campus-orientation-workshop',
        description: 'Complimentary onboarding guide for newly admitted scholars and LMS learners.',
        price: 0,
        is_free: true,
        currency_code: 'BDT',
        currency_symbol: '৳',
        level: 'Open Access',
        duration_label: '2 Weeks',
        class_name: 'General',
        subject_name: 'Study Skills',
        primary_teacher_name: 'Academic Advising Office',
        enrolled_count: 210,
        seats_remaining: 90,
        lessons_count: 6,
    },
];

export const DEMO_EVENTS = [
    {
        id: 701,
        title: 'Annual Science & Robotics Exhibition',
        slug: 'annual-science-robotics-expo',
        description: 'Live campus showcase featuring student-built autonomous rovers and clean-energy models.',
        location: 'Central Auditorium',
        event_date: '2026-12-28T10:00:00Z',
        is_applicable: true,
        interested_count: 86,
        applicant_count: 24,
    },
    {
        id: 702,
        title: 'Inter-Department Parliamentary Debate Championship',
        slug: 'parliamentary-debate-championship',
        description: 'Teams compete across public policy, ethics, and science communication motions.',
        location: 'Senate Hall',
        event_date: '2027-01-05T14:00:00Z',
        is_applicable: true,
        interested_count: 54,
        applicant_count: 16,
    },
    {
        id: 703,
        title: 'Alumni Career & Research Mentorship Symposium',
        slug: 'alumni-mentorship-symposium',
        description: 'Distinguished graduates share academic pathways and industry engineering insights.',
        location: 'Conference Wing B',
        event_date: '2027-01-12T15:30:00Z',
        is_applicable: false,
        interested_count: 72,
        applicant_count: 0,
    },
    {
        id: 704,
        title: 'Winter Collegiate Athletics & Field Finals',
        slug: 'winter-athletics-finals',
        description: 'Track, football, and badminton finals at the main institutional sports complex.',
        location: 'Campus Stadium',
        event_date: '2027-01-20T09:00:00Z',
        is_applicable: false,
        interested_count: 118,
        applicant_count: 0,
    },
];

export const DEMO_NEWS = [
    {
        id: 601,
        title: 'New High-Performance Computing & AI Studio Inaugurated on Campus',
        slug: 'computing-ai-studio-inauguration',
        summary: 'Students across science and engineering departments gain dedicated workstation access.',
        content: 'Equipped with collaborative worktables and simulation servers, the new studio supports capstone projects and competitive programming.',
        category: 'Campus Infrastructure',
        published_date: '2026-12-14T08:00:00Z',
    },
    {
        id: 602,
        title: 'Record Cohort of Forty Scholars Honored With National Merit Citations',
        slug: 'national-merit-citations-cohort',
        summary: 'Outstanding academic performance recognized across regional board and olympiad distinctions.',
        content: 'Faculty advisors congratulated medalists and highlighted structured weekly mentoring sessions.',
        category: 'Academic Honor',
        published_date: '2026-12-09T11:00:00Z',
    },
    {
        id: 603,
        title: 'Institutional Robotics Team Advances to International Hardware Finals',
        slug: 'robotics-team-international-finals',
        summary: 'Five-student engineering squad placed first in regional autonomous navigation trials.',
        content: 'Built inside the campus makerspace, the autonomous prototype cleared every obstacle benchmark.',
        category: 'Student Research',
        published_date: '2026-12-04T13:30:00Z',
    },
    {
        id: 604,
        title: 'Digitized Exam Tabulation & Instant Transcript Portal Launches Across Panels',
        slug: 'digitized-exam-transcript-portal',
        summary: 'Teachers, students, and registrar staff collaborate on verified GPA computation.',
        content: 'Automated grade moderation reduces result processing turnaround while adding online verification codes.',
        category: 'EdTech Innovation',
        published_date: '2026-11-29T09:15:00Z',
    },
];

export const DEMO_TEACHERS = [
    { id: 501, name: 'Dr. Farhana Rahman', designation: 'Professor & Head, Physics', username: 'farhana-rahman' },
    { id: 502, name: 'Prof. Mahmud Hasan', designation: 'Senior Faculty, Computer Science', username: 'mahmud-hasan' },
    { id: 503, name: 'Nadia Karim', designation: 'Associate Professor, Mathematics', username: 'nadia-karim' },
    { id: 504, name: 'Tariq Ahmed', designation: 'Senior Lecturer, English', username: 'tariq-ahmed' },
];

export const DEMO_AWARDS = [
    { id: 401, title: 'Best STEM Institution Distinction', issuer: 'National Education Council', year: 2026 },
    { id: 402, title: 'Digital Campus Excellence Citation', issuer: 'EdTech Standards Board', year: 2025 },
    { id: 403, title: 'National Collegiate Debate Cup', issuer: 'Inter-University Forum', year: 2025 },
    { id: 404, title: 'Green Sustainable Campus Honor', issuer: 'Civic Academic Board', year: 2024 },
];

export const DEMO_CLUBS = [
    { id: 301, name: 'Robotics & AI Society', slug: 'robotics', motto: 'Build for Tomorrow', description: 'Weekly hardware sprints, ROS workshops, and competitive robotics.' },
    { id: 302, name: 'Debate & Literary Guild', slug: 'debate', motto: 'Reason With Clarity', description: 'Parliamentary debate training and annual institutional journal.' },
    { id: 303, name: 'Science & Astronomy Circle', slug: 'science-circle', motto: 'Observe & Discover', description: 'Lab exhibitions, olympiad prep, and night-sky observation sessions.' },
];

export const DEMO_ADMISSION_STATUS = {
    success: true,
    status: 'open',
    hasOpen: true,
    hasUpcoming: false,
    data: [
        {
            id: 101,
            title: '2027 Academic Session — Undergraduate & College Admissions',
            description: 'Online applications open across Science, Business, and Humanities tracks.',
            status: 'open',
            start_date: '2026-12-01',
            end_date: '2027-01-31',
            department_name: 'All Academic Faculties',
        },
    ],
    circulars: [
        {
            id: 101,
            title: '2027 Academic Session — Undergraduate & College Admissions',
            description: 'Online applications open across Science, Business, and Humanities tracks.',
            status: 'open',
            start_date: '2026-12-01',
            end_date: '2027-01-31',
            department_name: 'All Academic Faculties',
        },
    ],
    activeWindow: {
        id: 101,
        title: '2027 Academic Session — Undergraduate & College Admissions',
        description: 'Online applications open across Science, Business, and Humanities tracks.',
        status: 'open',
        start_date: '2026-12-01',
        end_date: '2027-01-31',
        department_name: 'All Academic Faculties',
    },
    meta: { total: 1, limit: 10, offset: 0, hasMore: false },
};

function sliceFixtureList(list: any[], limit: number, sort: 'asc' | 'desc') {
    const ordered = sort === 'asc' ? [...list].reverse() : [...list];
    const items = ordered.slice(0, Math.min(ordered.length, Math.max(1, limit)));
    return { items, total: list.length };
}

function getFixtureResponse(resource: string, limit: number, sort: 'asc' | 'desc'): any {
    switch (resource) {
        case 'public/admission-status':
            return DEMO_ADMISSION_STATUS;
        case 'notices': {
            const { items, total } = sliceFixtureList(DEMO_NOTICES, limit, sort);
            return { success: true, data: items, meta: { total, limit, offset: 0, hasMore: items.length < total }, notices: items, payload: { notices: items }, total };
        }
        case 'courses': {
            const { items, total } = sliceFixtureList(DEMO_COURSES, limit, sort);
            return { success: true, data: items, meta: { total, limit, offset: 0, hasMore: items.length < total }, courses: items, myEnrollments: [], total };
        }
        case 'events': {
            const { items, total } = sliceFixtureList(DEMO_EVENTS, limit, sort);
            return { success: true, data: items, meta: { total, limit, offset: 0, hasMore: items.length < total }, events: items, payload: { events: items }, total };
        }
        case 'news': {
            const { items, total } = sliceFixtureList(DEMO_NEWS, limit, sort);
            return { success: true, data: items, meta: { total, limit, offset: 0, hasMore: items.length < total }, news: items, payload: { news: items }, total };
        }
        case 'teachers': {
            const { items, total } = sliceFixtureList(DEMO_TEACHERS, limit, sort);
            return { success: true, data: items, meta: { total, limit, offset: 0, hasMore: items.length < total }, teachers: items, payload: { teachers: items }, total };
        }
        case 'awards': {
            const { items, total } = sliceFixtureList(DEMO_AWARDS, limit, sort);
            return { success: true, data: items, meta: { total, limit, offset: 0, hasMore: items.length < total }, awards: items, recognitions: items, payload: { awards: items }, total };
        }
        case 'clubs': {
            const { items, total } = sliceFixtureList(DEMO_CLUBS, limit, sort);
            return { success: true, data: items, meta: { total, limit, offset: 0, hasMore: items.length < total }, clubs: items, payload: { clubs: items }, total };
        }
        default:
            return null;
    }
}

const PREVIEW_BLOCK_DEFAULTS: Record<string, { resource: string; baseEndpoint: string; defaultLimit: number }> = {
    DynamicNoticesBlock: { resource: 'notices', baseEndpoint: 'home/notices?home=true', defaultLimit: 4 },
    DynamicEventsBlock: { resource: 'events', baseEndpoint: 'home/events?home=true&limit=6', defaultLimit: 3 },
    DynamicNewsBlock: { resource: 'news', baseEndpoint: 'home/news?home=true', defaultLimit: 3 },
    DynamicCoursesBlock: { resource: 'courses', baseEndpoint: 'home/courses?scope=public', defaultLimit: 6 },
    DynamicTeachersBlock: { resource: 'teachers', baseEndpoint: 'home/teachers', defaultLimit: 4 },
    DynamicAwardsBlock: { resource: 'awards', baseEndpoint: 'home/awards', defaultLimit: 4 },
    DynamicClubsBlock: { resource: 'clubs', baseEndpoint: 'home/clubs', defaultLimit: 3 },
};

/**
 * Generates an initialDataMap keyed for `/api/preview/...` so public theme previews
 * render realistic demo EdTech datasets with zero database leaks and zero client spinners.
 */
export function buildPreviewInitialDataMap(puckData: any): Record<string, any> {
    const out: Record<string, any> = {};
    if (!puckData) return out;

    const visit = (node: any, depth = 0) => {
        if (depth > 20 || !node) return;
        if (Array.isArray(node)) {
            node.forEach((child) => visit(child, depth + 1));
            return;
        }
        if (typeof node !== 'object') return;

        const blockType = typeof node.type === 'string' ? node.type : '';
        const props = node.props && typeof node.props === 'object' ? node.props : null;

        if (blockType && props) {
            if (blockType === 'AdmissionCtaBlock') {
                out['/api/preview/home/admission-status'] = DEMO_ADMISSION_STATUS;
                out['/api/preview/home/public/admission-status'] = DEMO_ADMISSION_STATUS;
                out['/api/preview/public/admission-status'] = DEMO_ADMISSION_STATUS;
            } else if (PREVIEW_BLOCK_DEFAULTS[blockType]) {
                const def = PREVIEW_BLOCK_DEFAULTS[blockType];
                const limit = Math.min(50, Math.max(1, Number(props.limit) || def.defaultLimit));
                const sort: 'asc' | 'desc' = String(props.sort || '').toLowerCase() === 'asc' ? 'asc' : 'desc';
                const endpoint = buildCanonicalFeedEndpoint(def.baseEndpoint, props.customEndpoint, {
                    limit,
                    sort,
                    categoryId: def.resource === 'courses' ? props.categoryId : undefined,
                });
                const payload = getFixtureResponse(def.resource, limit, sort);
                if (endpoint && payload) {
                    out[`/api/preview/${endpoint}`] = payload;
                }
            } else if (blockType === 'DynamicApiCollectionBlock') {
                const spec = getApiSourceSpec(props.sourceKey);
                const rawEp = props.sourceKey === 'custom' ? String(props.customEndpoint || 'home/notices') : String(spec?.endpoint || 'home/notices');
                const resource = rawEp.replace(/^\/+/, '').split('?')[0].toLowerCase().replace(/^home\//, '');
                const limit = Math.min(50, Math.max(1, Number(props.limit) || 24));
                const sort: 'asc' | 'desc' = String(props.sort || '').toLowerCase() === 'asc' ? 'asc' : 'desc';
                const canonical = buildCanonicalFeedEndpoint(rawEp, null, { limit, sort });
                const payload = getFixtureResponse(resource, limit, sort);
                if (payload) {
                    if (canonical) out[`/api/preview/${canonical}`] = payload;
                    if (rawEp) out[`/api/preview/${rawEp.replace(/^\/+/, '')}`] = payload;
                }
            }
        }

        if (props) {
            for (const val of Object.values(props)) {
                if (Array.isArray(val) || (val && typeof val === 'object')) visit(val, depth + 1);
            }
        }
        if (Array.isArray(node.content)) visit(node.content, depth + 1);
        if (node.zones && typeof node.zones === 'object') {
            for (const z of Object.values(node.zones)) visit(z, depth + 1);
        }
    };

    visit(puckData);
    return out;
}
