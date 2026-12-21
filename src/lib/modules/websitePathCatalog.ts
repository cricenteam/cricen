export interface WebsitePathItem {
    label: string;
    path: string;
    category: string;
    isPortal?: boolean;
}

export const WEBSITE_PATH_CATALOG: WebsitePathItem[] = [
    // Core
    { label: 'Home', path: '/', category: 'Core' },

    // About & Campus
    { label: 'About Us', path: '/about', category: 'About & Campus' },
    { label: 'Mission', path: '/about/mission', category: 'About & Campus' },
    { label: 'Vision', path: '/about/vision', category: 'About & Campus' },
    { label: 'History', path: '/about/history', category: 'About & Campus' },
    { label: 'Governing Board', path: '/about/board', category: 'About & Campus' },
    { label: 'Campus Overview', path: '/about/campus', category: 'About & Campus' },
    { label: 'Campus Facilities', path: '/facilities', category: 'About & Campus' },
    { label: 'Classrooms & Labs', path: '/facilities/classrooms', category: 'About & Campus' },
    { label: 'Residential Hostels', path: '/facilities/hostels', category: 'About & Campus' },
    { label: 'Apply for Hostel Seat', path: '/facilities/hostels/apply', category: 'About & Campus' },

    // Academics
    { label: 'Academic Departments', path: '/departments', category: 'Academics' },
    { label: 'Class Programs', path: '/classes', category: 'Academics' },
    { label: 'Courses & LMS', path: '/courses', category: 'Academics' },
    { label: 'Faculty & Teachers', path: '/teachers', category: 'Academics' },
    { label: 'Exam Results', path: '/results', category: 'Academics' },
    { label: 'Academic Exam Results', path: '/results/academic', category: 'Academics' },
    { label: 'Collaborations & Partners', path: '/collaborations', category: 'Academics' },
    { label: 'Alumni Association', path: '/alumni', category: 'Academics' },

    // Admissions
    { label: 'Admission Circulars', path: '/admission', category: 'Admissions' },
    { label: 'Apply Online', path: '/admission/apply', category: 'Admissions' },
    { label: 'Download Admit Card', path: '/admission/admit-card', category: 'Admissions' },
    { label: 'Admission Merit Results', path: '/admission/results', category: 'Admissions' },
    { label: 'Admission Results Portal', path: '/results/admission', category: 'Admissions' },

    // Media & Bulletins
    { label: 'Official Notices', path: '/notices', category: 'Media & Bulletins' },
    { label: 'Campus Events', path: '/events', category: 'Media & Bulletins' },
    { label: 'Campus News', path: '/news', category: 'Media & Bulletins' },
    { label: 'Awards & Honors', path: '/awards', category: 'Media & Bulletins' },
    { label: 'Clubs & Societies', path: '/clubs', category: 'Media & Bulletins' },
    { label: 'Club Announcements', path: '/club-news', category: 'Media & Bulletins' },
    { label: 'Photo Gallery', path: '/gallery', category: 'Media & Bulletins' },

    // Finance
    { label: 'Pay Fees Online', path: '/pay', category: 'Finance' },
    { label: 'Pay Education Fees', path: '/pay/education-fees', category: 'Finance' },
    { label: 'Pay Admission Fees', path: '/pay/admission-fees', category: 'Finance' },
    { label: 'Pay Exam Fees', path: '/pay/exam-fees', category: 'Finance' },
    { label: 'Pay Residential Fees', path: '/pay/residential-fees', category: 'Finance' },
    { label: 'Fee Schedule & Dues', path: '/student-fees', category: 'Finance' },

    // Verification
    { label: 'Verify Student', path: '/verify-student', category: 'Verification' },
    { label: 'Verify ID Card', path: '/verify-id-card', category: 'Verification' },
    { label: 'Verify Transfer Certificate', path: '/verify-tc', category: 'Verification' },
    { label: 'Verify Testimonial', path: '/verify-testimonial', category: 'Verification' },

    // General Info
    { label: 'Campus Policies', path: '/policies', category: 'Info' },
    { label: 'FAQs', path: '/faqs', category: 'Info' },
    { label: 'Contact Office', path: '/contact', category: 'Info' },

    // Portals
    { label: 'Student Portal', path: '/auth/student', category: 'Portals', isPortal: true },
    { label: 'Admin / Teacher Login', path: '/auth/access', category: 'Portals', isPortal: true },
    { label: 'Applicant Portal', path: '/auth/applicant', category: 'Portals', isPortal: true },
    { label: 'Learner Portal', path: '/auth/learner', category: 'Portals', isPortal: true },
];

export const WEBSITE_PATH_GROUPS: Array<{ category: string; items: WebsitePathItem[] }> = (() => {
    const map = new Map<string, WebsitePathItem[]>();
    for (const item of WEBSITE_PATH_CATALOG) {
        if (!map.has(item.category)) map.set(item.category, []);
        map.get(item.category)!.push(item);
    }
    return Array.from(map.entries()).map(([category, items]) => ({ category, items }));
})();
