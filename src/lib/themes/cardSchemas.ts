export type CardSchemaFieldType = 'text' | 'longtext' | 'date' | 'image' | 'badge' | 'number' | 'url' | 'boolean';

export interface CardSchemaColumnSpec {
    key: string;
    label: string;
    type: CardSchemaFieldType;
    description?: string;
}

export interface CardSchemaSpec {
    cardKey: string;
    title: string;
    sourceTable: string;
    description: string;
    detailPrefix: string;
    slugField: string;
    actionLabel: string;
    columns: CardSchemaColumnSpec[];
    sampleRecord: Record<string, any>;
}

export const WEBSITE_CARD_SCHEMAS: CardSchemaSpec[] = [
    {
        cardKey: 'notice',
        title: 'Notice Card',
        sourceTable: 'website_notices',
        description: 'Official institutional bulletins, exam routines, and PDF downloads.',
        detailPrefix: '/notices',
        slugField: 'slug',
        actionLabel: 'View Notice',
        columns: [
            { key: 'title', label: 'Title', type: 'text' },
            { key: 'description', label: 'Description', type: 'longtext' },
            { key: 'is_pinned', label: 'Pinned Status (is_pinned)', type: 'boolean' },
            { key: 'target_audience', label: 'Target Audience', type: 'badge' },
            { key: 'published_date', label: 'Published Date', type: 'date' },
            { key: 'expiry_date', label: 'Expiry Date', type: 'date' },
            { key: 'views_count', label: 'Views Count', type: 'number' },
            { key: 'file_name', label: 'Attachment File Name', type: 'text' },
            { key: 'pdf_url', label: 'PDF URL', type: 'url' },
            { key: 'drive_url', label: 'Drive Link', type: 'url' },
            { key: 'slug', label: 'Slug', type: 'text' },
        ],
        sampleRecord: {
            id: 1,
            title: 'Annual Examination Routine & Admit Card Distribution Notice',
            slug: 'exam-routine',
            description: 'Students are advised to clear term dues and collect examination admit cards before the semester finals.',
            is_pinned: true,
            target_audience: 'All Students',
            published_date: '2026-10-12',
            expiry_date: '2026-12-30',
            views_count: 342,
            file_name: 'Exam_Routine_2026.pdf',
            pdf_url: '',
        },
    },
    {
        cardKey: 'news',
        title: 'News & Article Card',
        sourceTable: 'website_news',
        description: 'Campus news articles with cover image (website_news_images), summary, and category.',
        detailPrefix: '/news',
        slugField: 'slug',
        actionLabel: 'Read Full Article',
        columns: [
            { key: 'title', label: 'Title', type: 'text' },
            { key: 'summary', label: 'Summary', type: 'longtext' },
            { key: 'content', label: 'Full Content', type: 'longtext' },
            { key: 'category', label: 'Category', type: 'badge' },
            { key: 'image', label: 'Cover Image (image / image_url)', type: 'image' },
            { key: 'published_date', label: 'Published Date', type: 'date' },
            { key: 'created_at', label: 'Created Date', type: 'date' },
            { key: 'slug', label: 'Slug', type: 'text' },
        ],
        sampleRecord: {
            id: 1,
            title: 'National Science Olympiad Gold Medalists Announced',
            slug: 'science-olympiad-2026',
            summary: 'Campus robotics and physics fellows secured top honors at the national academic convention.',
            content: 'Campus robotics and physics fellows secured top honors at the regional and national science convention.',
            category: 'Academic Honor',
            published_date: '2026-10-18',
            created_at: '2026-10-18',
            image: '',
        },
    },
    {
        cardKey: 'event',
        title: 'Campus Event Card',
        sourceTable: 'website_events',
        description: 'Scheduled symposiums, seminars, and cultural events with RSVP interested count.',
        detailPrefix: '/events',
        slugField: 'slug',
        actionLabel: 'Explore Event',
        columns: [
            { key: 'title', label: 'Event Title', type: 'text' },
            { key: 'description', label: 'Description', type: 'longtext' },
            { key: 'location', label: 'Venue / Location', type: 'text' },
            { key: 'event_date', label: 'Start Date & Time', type: 'date' },
            { key: 'end_date', label: 'End Date', type: 'date' },
            { key: 'image', label: 'Event Banner Image', type: 'image' },
            { key: 'interested_count', label: 'Interested Count', type: 'number' },
            { key: 'is_applicable', label: 'Open Registration', type: 'boolean' },
            { key: 'created_by_name', label: 'Organizer Name', type: 'text' },
        ],
        sampleRecord: {
            id: 1,
            title: 'Inter-Campus Innovation & Cultural Symposium 2026',
            slug: 'innovation-symposium',
            description: 'Keynote talks, robotics demos, and inter-department debate finals in the central auditorium.',
            location: 'Main Auditorium',
            event_date: '2026-11-20T10:00:00Z',
            interested_count: 128,
            is_applicable: true,
            created_by_name: 'Student Affairs Office',
            image: '',
        },
    },
    {
        cardKey: 'teacher',
        title: 'Faculty / Teacher Card',
        sourceTable: 'website_teachers',
        description: 'Faculty directory cards connected with website_teacher_designation.',
        detailPrefix: '/teachers',
        slugField: 'username',
        actionLabel: 'View Profile',
        columns: [
            { key: 'name', label: 'Full Name', type: 'text' },
            { key: 'designation', label: 'Designation Title', type: 'badge' },
            { key: 'department_name', label: 'Department', type: 'text' },
            { key: 'email', label: 'Email', type: 'text' },
            { key: 'phone', label: 'Phone / Number', type: 'text' },
            { key: 'photo_url', label: 'Profile Photo (photo_url / image)', type: 'image' },
            { key: 'joining_date', label: 'Joining Date', type: 'date' },
            { key: 'address', label: 'Campus Room / Address', type: 'text' },
        ],
        sampleRecord: {
            id: 1,
            name: 'Dr. Farhana Rahman',
            username: 'farhana-rahman',
            designation: 'Senior Professor, Physics',
            department_name: 'Physics & Applied Sciences',
            email: 'farhana@campus.edu',
            phone: '+880 1711-000101',
            photo_url: '',
        },
    },
    {
        cardKey: 'award',
        title: 'Award & Recognition Card',
        sourceTable: 'website_awards',
        description: 'Institutional honors, accreditations, and distinction awards.',
        detailPrefix: '/awards',
        slugField: 'slug',
        actionLabel: 'View Citation',
        columns: [
            { key: 'title', label: 'Award Title', type: 'text' },
            { key: 'issuer', label: 'Awarding Body / Issuer', type: 'text' },
            { key: 'year', label: 'Award Year', type: 'badge' },
            { key: 'description', label: 'Citation Description', type: 'longtext' },
            { key: 'image_url', label: 'Award Image / Crest', type: 'image' },
        ],
        sampleRecord: {
            id: 1,
            title: 'Excellence in STEM Education Distinction',
            slug: 'stem-distinction-2026',
            issuer: 'National Academic Board',
            year: 2026,
            description: 'Recognized for pioneering campus laboratories and national science olympiad mentorship.',
            image_url: '',
        },
    },
    {
        cardKey: 'club',
        title: 'Student Club Card',
        sourceTable: 'website_clubs',
        description: 'Student co-curricular clubs, societies, and moderator highlights.',
        detailPrefix: '/clubs',
        slugField: 'slug',
        actionLabel: 'Club Activities',
        columns: [
            { key: 'name', label: 'Club Name', type: 'text' },
            { key: 'category', label: 'Club Category', type: 'badge' },
            { key: 'motto', label: 'Club Motto', type: 'text' },
            { key: 'description', label: 'Description', type: 'longtext' },
            { key: 'logo_url', label: 'Logo / Cover Image', type: 'image' },
            { key: 'has_chat_box', label: 'Active Chat Room', type: 'boolean' },
        ],
        sampleRecord: {
            id: 1,
            name: 'Computing & Robotics Guild',
            slug: 'robotics-guild',
            category: 'Technology',
            motto: 'Build, Compute, Innovate',
            description: 'Weekly software engineering clinics, hardware prototyping labs, and programming olympiad prep.',
            logo_url: '',
            has_chat_box: true,
        },
    },
    {
        cardKey: 'club_news',
        title: 'Club News Card',
        sourceTable: 'website_club_news',
        description: 'Updates, match reports, and dispatches from student societies.',
        detailPrefix: '/club-news',
        slugField: 'slug',
        actionLabel: 'Read Dispatch',
        columns: [
            { key: 'title', label: 'Headline', type: 'text' },
            { key: 'summary', label: 'Summary', type: 'longtext' },
            { key: 'content', label: 'Article Body', type: 'longtext' },
            { key: 'image_url', label: 'Cover Image', type: 'image' },
            { key: 'published_date', label: 'Published Date', type: 'date' },
        ],
        sampleRecord: {
            id: 1,
            title: 'Inter-University Hackathon Runner-Up Trophy Secured',
            slug: 'hackathon-trophy',
            summary: 'Three student teams built civic-tech prototypes within 24 hours.',
            published_date: '2026-10-22',
            image_url: '',
        },
    },
    {
        cardKey: 'admission',
        title: 'Admission Circular Card',
        sourceTable: 'website_admissions',
        description: 'Open intake programs, fees, age bounds, and application deadlines from admission_tables.psql.',
        detailPrefix: '/apply',
        slugField: 'id',
        actionLabel: 'Apply for Admission',
        columns: [
            { key: 'title', label: 'Intake Title', type: 'text' },
            { key: 'class_name', label: 'Class / Grade Name', type: 'badge' },
            { key: 'department_name', label: 'Department Name', type: 'text' },
            { key: 'description', label: 'Circular Notes', type: 'longtext' },
            { key: 'status', label: 'Intake Status', type: 'badge' },
            { key: 'selection_method', label: 'Selection Method', type: 'badge' },
            { key: 'start_date', label: 'Start Date', type: 'date' },
            { key: 'end_date', label: 'Deadline Date (end_date / finish_date)', type: 'date' },
            { key: 'exam_date', label: 'Exam Date', type: 'date' },
            { key: 'capacity', label: 'Seat Capacity', type: 'number' },
            { key: 'fees', label: 'Admission Fee', type: 'number' },
            { key: 'monthly_fee', label: 'Monthly Tuition', type: 'number' },
            { key: 'min_age', label: 'Min Age', type: 'number' },
            { key: 'max_age', label: 'Max Age', type: 'number' },
        ],
        sampleRecord: {
            id: 1,
            title: 'Spring Academic Intake — Science & Business Track',
            class_name: 'Grade XI',
            department_name: 'Science',
            status: 'open',
            selection_method: 'exam',
            end_date: '2026-12-20',
            finish_date: '2026-12-20',
            capacity: 120,
            fees: 500,
            monthly_fee: 3500,
            min_age: 15,
            max_age: 18,
            description: 'Online applications open with digital admit cards and merit lists.',
        },
    },
    {
        cardKey: 'course',
        title: 'Course Catalog Card',
        sourceTable: 'website_courses',
        description: 'Public and institutional courses with level, pricing, duration, and instructor.',
        detailPrefix: '/courses',
        slugField: 'slug',
        actionLabel: 'View Course',
        columns: [
            { key: 'title', label: 'Course Title', type: 'text' },
            { key: 'level', label: 'Difficulty Level', type: 'badge' },
            { key: 'description', label: 'Course Summary', type: 'longtext' },
            { key: 'instructor_name', label: 'Instructor Name', type: 'text' },
            { key: 'duration_label', label: 'Duration', type: 'text' },
            { key: 'price', label: 'Course Fee', type: 'number' },
            { key: 'currency_code', label: 'Currency', type: 'text' },
            { key: 'thumbnail_url', label: 'Thumbnail Image', type: 'image' },
        ],
        sampleRecord: {
            id: 1,
            title: 'Foundations of Higher Mathematics & Problem Solving',
            slug: 'higher-mathematics',
            level: 'Intermediate',
            instructor_name: 'Dr. Nadia Karim',
            duration_label: '12 Weeks',
            price: 1800,
            currency_code: 'BDT',
            description: 'Concept-driven calculus, combinatorics, and olympiad problem solving.',
            thumbnail_url: '',
        },
    },
    {
        cardKey: 'department',
        title: 'Department Card',
        sourceTable: 'website_departments',
        description: 'Academic departments and faculties with code and motto/summary.',
        detailPrefix: '/departments',
        slugField: 'slug',
        actionLabel: 'Explore Department',
        columns: [
            { key: 'name', label: 'Department Name', type: 'text' },
            { key: 'code', label: 'Department Code', type: 'badge' },
            { key: 'description', label: 'Description', type: 'longtext' },
            { key: 'slug', label: 'Slug', type: 'text' },
        ],
        sampleRecord: {
            id: 1,
            name: 'Computer Science & Engineering',
            code: 'CSE',
            slug: 'cse',
            description: 'Undergraduate and certificate tracks in computing, AI, and distributed systems.',
        },
    },
    {
        cardKey: 'class',
        title: 'Class / Grade Card',
        sourceTable: 'website_classes',
        description: 'Classes and grade levels with class code and seat limits.',
        detailPrefix: '/classes',
        slugField: 'id',
        actionLabel: 'Class Syllabus',
        columns: [
            { key: 'name', label: 'Class Name', type: 'text' },
            { key: 'code', label: 'Class Code', type: 'badge' },
            { key: 'max_seats', label: 'Max Seats', type: 'number' },
            { key: 'description', label: 'Description', type: 'longtext' },
        ],
        sampleRecord: {
            id: 1,
            name: 'Grade Ten — Science Division',
            code: 'G10-SCI',
            max_seats: 60,
            description: 'Core natural sciences, higher mathematics, and computing foundations.',
        },
    },
    {
        cardKey: 'subject',
        title: 'Subject Card',
        sourceTable: 'website_subjects',
        description: 'Curriculum subjects with code and theory/practical type.',
        detailPrefix: '/classes',
        slugField: 'id',
        actionLabel: 'View Subject',
        columns: [
            { key: 'name', label: 'Subject Name', type: 'text' },
            { key: 'code', label: 'Subject Code', type: 'badge' },
            { key: 'type', label: 'Subject Type', type: 'badge' },
            { key: 'description', label: 'Description', type: 'longtext' },
        ],
        sampleRecord: {
            id: 1,
            name: 'Applied Physics & Laboratory',
            code: 'PHY-201',
            type: 'Both',
            description: 'Mechanics, wave optics, electromagnetism, and weekly practical experimentation.',
        },
    },
    {
        cardKey: 'facility',
        title: 'Campus Facility Card',
        sourceTable: 'website_facilities',
        description: 'Labs, libraries, sports grounds, and smart classrooms.',
        detailPrefix: '/facilities',
        slugField: 'id',
        actionLabel: 'Inspect Facility',
        columns: [
            { key: 'title', label: 'Facility Title', type: 'text' },
            { key: 'facility_type', label: 'Category Type', type: 'badge' },
            { key: 'description', label: 'Description', type: 'longtext' },
            { key: 'image', label: 'Facility Photo', type: 'image' },
        ],
        sampleRecord: {
            id: 1,
            title: 'Central Innovation & Digital Library Commons',
            facility_type: 'Academic Commons',
            description: 'Quiet study pods, 28,000+ print volumes, and digital academic database terminals.',
            image: '',
        },
    },
    {
        cardKey: 'hostel',
        title: 'Hostel / Hall Card',
        sourceTable: 'website_halls',
        description: 'Student residential halls with room counts, gender wing, and available seats.',
        detailPrefix: '/facilities/hostels',
        slugField: 'slug',
        actionLabel: 'Hall Details',
        columns: [
            { key: 'name', label: 'Hall Name', type: 'text' },
            { key: 'gender', label: 'Residence Type / Gender', type: 'badge' },
            { key: 'location', label: 'Campus Wing', type: 'text' },
            { key: 'total_room', label: 'Total Rooms', type: 'number' },
            { key: 'total_seats', label: 'Total Seats', type: 'number' },
            { key: 'allocated_seats', label: 'Allocated Seats', type: 'number' },
            { key: 'description', label: 'Description', type: 'longtext' },
            { key: 'image', label: 'Photo', type: 'image' },
        ],
        sampleRecord: {
            id: 1,
            name: 'Fazlul Haque Scholars Hall',
            slug: 'scholars-hall',
            gender: 'Boys',
            location: 'North Quadrangle',
            total_room: 48,
            total_seats: 192,
            allocated_seats: 164,
            description: 'Supervised residential hall with study rooms, dining commons, and 24/7 security.',
            image: '',
        },
    },
    {
        cardKey: 'board_member',
        title: 'Board / Authority Member Card',
        sourceTable: 'website_board_members',
        description: 'Governing trustees, principals, and academic council members.',
        detailPrefix: '/about/board',
        slugField: 'id',
        actionLabel: 'Read Bio',
        columns: [
            { key: 'name', label: 'Member Name', type: 'text' },
            { key: 'title', label: 'Honorific / Role Title', type: 'badge' },
            { key: 'designation', label: 'Designation', type: 'text' },
            { key: 'bio', label: 'Biography', type: 'longtext' },
            { key: 'image', label: 'Portrait Image', type: 'image' },
        ],
        sampleRecord: {
            id: 1,
            name: 'Prof. Syed Anwar Hossain',
            title: 'Chairman',
            designation: 'Governing Council Chair',
            bio: 'Forty years in higher educational governance, curriculum innovation, and public policy.',
            image: '',
        },
    },
    {
        cardKey: 'staff',
        title: 'Administrative Staff Card',
        sourceTable: 'website_staffs',
        description: 'Registrar, accounts, and administrative staff member profile cards.',
        detailPrefix: '/staffs',
        slugField: 'username',
        actionLabel: 'View Staff Profile',
        columns: [
            { key: 'name', label: 'Staff Name', type: 'text' },
            { key: 'designation', label: 'Role / Designation', type: 'badge' },
            { key: 'email', label: 'Email', type: 'text' },
            { key: 'phone', label: 'Phone / Number', type: 'text' },
            { key: 'bio', label: 'Biography', type: 'longtext' },
            { key: 'image', label: 'Photo', type: 'image' },
        ],
        sampleRecord: {
            id: 1,
            name: 'Kamrul Islam',
            username: 'kamrul-islam',
            designation: 'Senior Registrar',
            email: 'registrar@campus.edu',
            phone: '+880 1711-000202',
            bio: 'Oversees admissions compliance, academic transcripts, and student records.',
            image: '',
        },
    },
    {
        cardKey: 'alumni',
        title: 'Alumni Profile Card',
        sourceTable: 'website_alumni_records',
        description: 'Notable graduates, graduation cohort, career, and university placements.',
        detailPrefix: '/alumni',
        slugField: 'id',
        actionLabel: 'Alumni Story',
        columns: [
            { key: 'name', label: 'Graduate Name', type: 'text' },
            { key: 'graduation_year', label: 'Graduation Year', type: 'badge' },
            { key: 'passing_class', label: 'Academic Cohort Summary', type: 'text' },
            { key: 'department_name', label: 'Department', type: 'text' },
            { key: 'class_name', label: 'Class', type: 'text' },
            { key: 'session_name', label: 'Session', type: 'text' },
            { key: 'semester_name', label: 'Semester', type: 'text' },
            { key: 'current_profession', label: 'Current Profession', type: 'text' },
            { key: 'company_name', label: 'Organization / Company', type: 'text' },
            { key: 'higher_study_institute', label: 'Higher Study Institute', type: 'text' },
            { key: 'achievements', label: 'Achievements', type: 'longtext' },
            { key: 'photo_url', label: 'Portrait Image', type: 'image' },
        ],
        sampleRecord: {
            id: 1,
            name: 'Tahmidul Karim',
            graduation_year: 2019,
            passing_class: 'Grade XII — Science',
            current_profession: 'Research Software Engineer',
            company_name: 'Deep Compute Labs',
            higher_study_institute: 'BUET CSE',
            achievements: 'National Informatics Olympiad Silver Medalist.',
            photo_url: '',
        },
    },
];

export function getCardSchemaSpec(cardKey: string): CardSchemaSpec | undefined {
    const clean = String(cardKey || '').trim().toLowerCase();
    return WEBSITE_CARD_SCHEMAS.find((s) => s.cardKey === clean);
}

export function getCardColumnsForKey(cardKey: string): CardSchemaColumnSpec[] {
    return getCardSchemaSpec(cardKey)?.columns || [
        { key: 'title', label: 'Title (title / name)', type: 'text' },
        { key: 'description', label: 'Description (description / summary)', type: 'longtext' },
        { key: 'category', label: 'Category / Badge', type: 'badge' },
        { key: 'image_url', label: 'Image (image / image_url / photo_url)', type: 'image' },
        { key: 'published_date', label: 'Date', type: 'date' },
    ];
}

export function buildDefaultCardPuckData(spec: CardSchemaSpec) {
    const k = spec.cardKey;
    const prefix = `card-${k}`;
    const hasImageCol = spec.columns.find((c) => c.type === 'image');
    const titleCol = spec.columns.find((c) => c.key === 'title' || c.key === 'name') || spec.columns[0];
    const badgeCol = spec.columns.find((c) => c.type === 'badge' || c.type === 'boolean');
    const dateCol = spec.columns.find((c) => c.type === 'date');
    const descCol = spec.columns.find((c) => c.type === 'longtext');
    const subCol = spec.columns.find((c) => ['location', 'issuer', 'instructor_name', 'department_name', 'motto', 'passing_class', 'current_profession'].includes(c.key));

    const innerContent: any[] = [];
    if (hasImageCol) {
        innerContent.push({
            type: 'CardDataImageBlock',
            props: {
                id: `${prefix}-img`,
                imageField: hasImageCol.key,
                aspectClass: k === 'teacher' || k === 'staff' ? 'aspect-square' : k === 'award' ? 'aspect-[4/3]' : 'aspect-[16/9]',
                objectFitClass: k === 'award' ? 'object-contain' : 'object-cover',
                showPlaceholderIfEmpty: k !== 'news',
                borderRadiusClass: 'rounded-xl',
            },
        });
    }

    const metaRowItems: any[] = [];
    if (badgeCol) {
        metaRowItems.push({
            type: 'CardDataBadgeBlock',
            props: {
                id: `${prefix}-badge`,
                fieldKey: badgeCol.key,
                booleanTrueLabel: badgeCol.key === 'is_pinned' ? 'Pinned' : 'Featured',
                tone: 'primary-tint',
            },
        });
    }
    if (dateCol) {
        metaRowItems.push({
            type: 'CardDataBadgeBlock',
            props: {
                id: `${prefix}-date`,
                fieldKey: dateCol.key,
                formatType: 'date',
                tone: 'neutral',
            },
        });
    }
    if (metaRowItems.length > 0) {
        innerContent.push({
            type: 'TailwindActionGroup',
            props: {
                id: `${prefix}-meta`,
                alignment: 'justify-between',
                gapClass: 'gap-2',
                tailwindClasses: '',
                content: metaRowItems,
            },
        });
    }

    if (titleCol) {
        innerContent.push({
            type: 'CardDataTextBlock',
            props: {
                id: `${prefix}-title`,
                fieldKey: titleCol.key,
                tag: 'h3',
                fontSizeClass: 'text-sm sm:text-base',
                fontWeightClass: 'font-semibold',
                lineClamp: 'line-clamp-2',
                tailwindClasses: 'text-slate-900 dark:text-white group-hover:text-primary transition-colors',
            },
        });
    }

    if (subCol) {
        innerContent.push({
            type: 'CardDataTextBlock',
            props: {
                id: `${prefix}-sub`,
                fieldKey: subCol.key,
                tag: 'p',
                fontSizeClass: 'text-xs',
                fontWeightClass: 'font-medium',
                lineClamp: 'line-clamp-1',
                tailwindClasses: 'text-slate-500 dark:text-slate-400',
            },
        });
    }

    if (descCol) {
        innerContent.push({
            type: 'CardDataTextBlock',
            props: {
                id: `${prefix}-desc`,
                fieldKey: descCol.key,
                tag: 'p',
                formatType: 'strip_html',
                fontSizeClass: 'text-xs',
                fontWeightClass: 'font-normal',
                lineClamp: 'line-clamp-2',
                tailwindClasses: 'text-slate-600 dark:text-slate-400 leading-relaxed',
            },
        });
    }

    innerContent.push({
        type: 'CardDataActionLinkBlock',
        props: {
            id: `${prefix}-btn`,
            label: spec.actionLabel,
            actionType: 'detail',
            variant: k === 'admission' ? 'primary-full' : 'link',
        },
    });

    return {
        root: { props: { title: spec.title } },
        content: [
            {
                type: 'CardContainerBlock',
                props: {
                    id: `${prefix}-shell`,
                    layoutDirection: 'flex flex-col justify-between',
                    gapClass: 'gap-3',
                    paddingClass: 'p-4 sm:p-5',
                    minHeightClass: 'h-full',
                    content: innerContent,
                },
            },
        ],
        zones: {},
    };
}

export function buildDefaultThemeCards() {
    return WEBSITE_CARD_SCHEMAS.map((spec, idx) => ({
        title: spec.title,
        card_key: spec.cardKey,
        source_table: spec.sourceTable,
        description: spec.description,
        puck_data: buildDefaultCardPuckData(spec),
        is_active: true,
        sort_order: idx,
    }));
}
