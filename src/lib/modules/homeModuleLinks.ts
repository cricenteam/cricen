export interface HomeModuleLinkItem {
    label: string;
    path: string;
    moduleSlug: string;
    category: string;
    isPortal?: boolean;
}

export const HOME_MODULE_LINK_CATALOG: HomeModuleLinkItem[] = [
    // Core
    { label: 'Home', path: '/', moduleSlug: 'home', category: 'Core' },

    // About & Campus
    { label: 'About Us', path: '/about', moduleSlug: 'about', category: 'About & Campus' },
    { label: 'Mission', path: '/about/mission', moduleSlug: 'about', category: 'About & Campus' },
    { label: 'Vision', path: '/about/vision', moduleSlug: 'about', category: 'About & Campus' },
    { label: 'History', path: '/about/history', moduleSlug: 'about', category: 'About & Campus' },
    { label: 'Governing Board', path: '/about/board', moduleSlug: 'about', category: 'About & Campus' },
    { label: 'Campus Overview', path: '/about/campus', moduleSlug: 'about', category: 'About & Campus' },
    { label: 'Campus Facilities', path: '/facilities', moduleSlug: 'facilities', category: 'About & Campus' },
    { label: 'Classrooms & Labs', path: '/facilities/classrooms', moduleSlug: 'facilities', category: 'About & Campus' },
    { label: 'Residential Hostels', path: '/facilities/hostels', moduleSlug: 'facilities', category: 'About & Campus' },
    { label: 'Apply for Hostel Seat', path: '/facilities/hostels/apply', moduleSlug: 'facilities', category: 'About & Campus' },

    // Academics
    { label: 'Academic Departments', path: '/departments', moduleSlug: 'departments', category: 'Academics' },
    { label: 'Class Programs', path: '/classes', moduleSlug: 'classes', category: 'Academics' },
    { label: 'Courses & LMS', path: '/courses', moduleSlug: 'courses', category: 'Academics' },
    { label: 'Faculty & Teachers', path: '/teachers', moduleSlug: 'teachers', category: 'Academics' },
    { label: 'Exam Results', path: '/results', moduleSlug: 'results', category: 'Academics' },
    { label: 'Academic Exam Results', path: '/results/academic', moduleSlug: 'results', category: 'Academics' },
    { label: 'Collaborations & Partners', path: '/collaborations', moduleSlug: 'collaborations', category: 'Academics' },
    { label: 'Alumni Association', path: '/alumni', moduleSlug: 'alumni', category: 'Academics' },

    // Admissions
    { label: 'Admission Circulars', path: '/admission', moduleSlug: 'admission', category: 'Admissions' },
    { label: 'Apply Online', path: '/admission/apply', moduleSlug: 'admission', category: 'Admissions' },
    { label: 'Download Admit Card', path: '/admission/admit-card', moduleSlug: 'admission', category: 'Admissions' },
    { label: 'Admission Merit Results', path: '/admission/results', moduleSlug: 'admission', category: 'Admissions' },
    { label: 'Admission Results Portal', path: '/results/admission', moduleSlug: 'results', category: 'Admissions' },

    // Media & Bulletins
    { label: 'Official Notices', path: '/notices', moduleSlug: 'notices', category: 'Media & Bulletins' },
    { label: 'Campus Events', path: '/events', moduleSlug: 'events', category: 'Media & Bulletins' },
    { label: 'Campus News', path: '/news', moduleSlug: 'news', category: 'Media & Bulletins' },
    { label: 'Awards & Honors', path: '/awards', moduleSlug: 'awards', category: 'Media & Bulletins' },
    { label: 'Clubs & Societies', path: '/clubs', moduleSlug: 'clubs', category: 'Media & Bulletins' },
    { label: 'Club Announcements', path: '/club-news', moduleSlug: 'club-news', category: 'Media & Bulletins' },
    { label: 'Photo Gallery', path: '/gallery', moduleSlug: 'gallery', category: 'Media & Bulletins' },

    // Finance
    { label: 'Pay Fees Online', path: '/pay', moduleSlug: 'pay', category: 'Finance' },
    { label: 'Pay Education Fees', path: '/pay/education-fees', moduleSlug: 'pay', category: 'Finance' },
    { label: 'Pay Admission Fees', path: '/pay/admission-fees', moduleSlug: 'pay', category: 'Finance' },
    { label: 'Pay Exam Fees', path: '/pay/exam-fees', moduleSlug: 'pay', category: 'Finance' },
    { label: 'Pay Residential Fees', path: '/pay/residential-fees', moduleSlug: 'pay', category: 'Finance' },
    { label: 'Fee Schedule & Dues', path: '/student-fees', moduleSlug: 'student-fees', category: 'Finance' },

    // Verification
    { label: 'Verify Student', path: '/verify-student', moduleSlug: 'verify-student', category: 'Verification' },
    { label: 'Verify ID Card', path: '/verify-id-card', moduleSlug: 'verify-id-card', category: 'Verification' },
    { label: 'Verify Transfer Certificate', path: '/verify-tc', moduleSlug: 'verify-tc', category: 'Verification' },
    { label: 'Verify Testimonial', path: '/verify-testimonial', moduleSlug: 'verify-testimonial', category: 'Verification' },

    // General Info
    { label: 'Campus Policies', path: '/policies', moduleSlug: 'policies', category: 'Info' },
    { label: 'FAQs', path: '/faqs', moduleSlug: 'faqs', category: 'Info' },
    { label: 'Contact Office', path: '/contact', moduleSlug: 'contact', category: 'Info' },

    // Portals
    { label: 'Student Portal', path: '/auth/student', moduleSlug: 'auth-student', category: 'Portals', isPortal: true },
    { label: 'Staff / Teacher Login', path: '/auth/access', moduleSlug: 'auth-access', category: 'Portals', isPortal: true },
    { label: 'Applicant Portal', path: '/auth/applicant', moduleSlug: 'auth-applicant', category: 'Portals', isPortal: true },
    { label: 'Learner Portal', path: '/auth/learner', moduleSlug: 'auth-learner', category: 'Portals', isPortal: true },
];

export const HOME_MODULE_LINK_GROUPS: Array<{ category: string; items: HomeModuleLinkItem[] }> = (() => {
    const map = new Map<string, HomeModuleLinkItem[]>();
    for (const item of HOME_MODULE_LINK_CATALOG) {
        if (!map.has(item.category)) map.set(item.category, []);
        map.get(item.category)!.push(item);
    }
    return Array.from(map.entries()).map(([category, items]) => ({ category, items }));
})();
