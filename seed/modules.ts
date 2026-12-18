import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { pool, query } from './db.ts';

export interface PlatformModule {
  name: string;
  slug: string;
  page_path: string;
  api_path: string;
  icon: string;
  description: string;
}

export const PLATFORM_MODULES: PlatformModule[] = [
  // Workspace
  { name: 'Developer Console', slug: 'console', page_path: '/developer', api_path: '/api/marketing/developer', icon: 'BiTerminal', description: 'Main developer console home and module launcher' },
  { name: 'Developer Overview', slug: 'overview', page_path: '/developer/overview', api_path: '/api/marketing/developer', icon: 'BiGridAlt', description: 'Platform analytics, KPIs, tenant metrics, and developer overview' },
  { name: 'Developer Notifications', slug: 'notifications', page_path: '/developer/notifications', api_path: '/api/marketing/developer/notifications', icon: 'BiBell', description: 'Personal platform alerts for tasks, tickets, payments, and subscriptions' },
  { name: 'Sprint Tasks', slug: 'tasks', page_path: '/developer/tasks', api_path: '/api/marketing/developer/tasks', icon: 'BiCheckSquare', description: 'Engineering agile task tracker, todo items, deadlines, and task comments' },
  { name: 'Company Notices', slug: 'notices', page_path: '/developer/notices', api_path: '/api/marketing/developer/notices', icon: 'BiBroadcast', description: 'Internal corporate broadcasts, memos, and developer announcements' },
  { name: 'Notice Board', slug: 'notice-board', page_path: '/developer/notice-board', api_path: '/api/marketing/developer/notices', icon: 'BiClipboard', description: 'Developer noticeboard feed and company announcements' },
  { name: 'Internal Team Chats', slug: 'chats', page_path: '/developer/chats', api_path: '/api/marketing/developer/chats', icon: 'BiChat', description: 'Platform internal developer messaging, channels, and direct chats' },

  // Audience & Tenants
  { name: 'Multi-Tenant Websites', slug: 'websites', page_path: '/developer/websites', api_path: '/api/marketing/developer/websites', icon: 'BiGlobe', description: 'Institutional portals, custom domains (*.edu.bd), and tenant subdomains' },
  { name: 'Creators & Tenants', slug: 'creators', page_path: '/developer/creators', api_path: '/api/marketing/developer/creators', icon: 'BiBuilding', description: 'School owners, institutional customers, and multi-tenant profiles' },
  { name: 'Sales Leads', slug: 'leads', page_path: '/developer/leads', api_path: '/api/marketing/developer/leads', icon: 'BiTargetLock', description: 'Prospective institutional leads, CRM stages, and demo conversion tracking' },
  { name: 'Newsletter Subscribers', slug: 'subscribers', page_path: '/developer/subscribers', api_path: '/api/marketing/developer/subscribers', icon: 'BiMailSend', description: 'Email newsletter audience, campaign subscriptions, and subscriber lists' },
  { name: 'Platform Users', slug: 'users', page_path: '/developer/users', api_path: '/api/marketing/developer/users', icon: 'BiUserCheck', description: 'Global registered users, auth sessions, and user management' },

  // Commerce & Packages
  { name: 'Subscription Packages', slug: 'packages', page_path: '/developer/packages', api_path: '/api/marketing/developer/packages', icon: 'BiPackage', description: 'Platform billing plans, pricing tiers, and feature/module package limits' },
  { name: 'Promo Codes & Discounts', slug: 'promos', page_path: '/developer/promos', api_path: '/api/marketing/developer/promos', icon: 'BiPurchaseTag', description: 'Promotional coupon codes, percentage/flat discounts, and redemption limits' },
  { name: 'Platform Features', slug: 'features', page_path: '/developer/features', api_path: '/api/marketing/developer/features', icon: 'BiLayer', description: 'Granular feature toggles, quota specifications, and platform capabilities' },
  { name: 'Tenant Subscriptions', slug: 'subscriptions', page_path: '/developer/subscriptions', api_path: '/api/marketing/developer/subscriptions', icon: 'BiRefresh', description: 'Active institutional recurring plans, renewals, and subscription cycles' },
  { name: 'Purchases & Orders', slug: 'purchases', page_path: '/developer/purchases', api_path: '/api/marketing/developer/purchases', icon: 'BiCart', description: 'Customer software licenses, package purchase logs, and invoice orders' },
  { name: 'Payments Ledger', slug: 'payments', page_path: '/developer/payments', api_path: '/api/marketing/developer/payments', icon: 'BiCreditCard', description: 'Platform financial transactions, payment gateway settlements, and billing history' },

  // Themes & Templates
  { name: 'Platform Themes', slug: 'themes', page_path: '/developer/themes', api_path: '/api/marketing/developer/themes', icon: 'BiPalette', description: 'Modular Puck themes, theme images library, pages, navbars, footers, sidebars, and cards' },
  { name: 'Document Templates', slug: 'templates', page_path: '/developer/templates', api_path: '/api/marketing/developer/templates', icon: 'BiFile', description: 'Visual designer templates, student/teacher/officer ID cards, admit cards, certificates, receipts, posters, and TC templates' },
  { name: 'Developer ID Cards', slug: 'developer-id', page_path: '/developer/templates/developer-id-card', api_path: '/api/marketing/developer/developer-ids', icon: 'BiIdCard', description: 'Internal developer ID card templates, credential issuance, and PDF badges' },

  // Content & Docs
  { name: 'Blog & Articles', slug: 'blogs', page_path: '/developer/blogs', api_path: '/api/marketing/developer/blogs', icon: 'BiBookOpen', description: 'Marketing articles, news publications, and platform educational blog' },
  { name: 'Company Policies', slug: 'policies', page_path: '/developer/policies', api_path: '/api/marketing/developer/policies', icon: 'BiFileText', description: 'Terms of service, privacy policies, refund terms, and legal compliance' },
  { name: 'Product Updates', slug: 'updates', page_path: '/developer/updates', api_path: '/api/marketing/developer/updates', icon: 'BiBell', description: 'Changelog entries, platform version announcements, and release notes' },
  { name: 'Academy Tutorials', slug: 'tutorials', page_path: '/developer/tutorials', api_path: '/api/marketing/developer/tutorials', icon: 'BiVideo', description: 'Video guides, system documentation, and interactive walk-throughs' },
  { name: 'Platform FAQs', slug: 'faqs', page_path: '/developer/faqs', api_path: '/api/marketing/developer/faqs', icon: 'BiHelpCircle', description: 'Frequently asked questions, knowledge base entries, and customer help docs' },
  { name: 'Careers & Hiring', slug: 'careers', page_path: '/developer/careers', api_path: '/api/marketing/developer/careers', icon: 'BiBriefcase', description: 'Job openings, candidate job applications, and recruitment pipelines' },

  // Email Campaigns
  { name: 'Email Creators', slug: 'email-creators', page_path: '/developer/email-creators', api_path: '/api/marketing/developer/emails', icon: 'BiMailSend', description: 'Targeted broadcast emails to institution creators and website owners' },
  { name: 'Email Subscribers', slug: 'email-subscribers', page_path: '/developer/email-subscribers', api_path: '/api/marketing/developer/emails', icon: 'BiMailSend', description: 'Newsletter broadcast campaigns to platform subscribers' },
  { name: 'Email Developers', slug: 'email-developers', page_path: '/developer/email-developers', api_path: '/api/marketing/developer/emails', icon: 'BiMailSend', description: 'Internal platform team email broadcasts' },
  { name: 'Email Leads', slug: 'email-leads', page_path: '/developer/email-leads', api_path: '/api/marketing/developer/emails', icon: 'BiMailSend', description: 'Outbound email campaigns to sales leads and prospects' },
  { name: 'Custom Email Composer', slug: 'custom-email', page_path: '/developer/custom-email', api_path: '/api/marketing/developer/custom-email', icon: 'BiEnvelopeOpen', description: 'Compose direct custom emails with attachments and templates' },
  { name: 'Platform Email Engine', slug: 'emails', page_path: '/developer/custom-email', api_path: '/api/marketing/developer/emails', icon: 'BiEnvelope', description: 'Global transactional and broadcast mailer permissions' },

  // Support & Moderation
  { name: 'Support Help Desk', slug: 'support', page_path: '/developer/support', api_path: '/api/marketing/developer/support', icon: 'BiSupport', description: 'Technical support tickets, developer triage, attachments, and resolution tracking' },
  { name: 'Live Chat Support', slug: 'live-chats', page_path: '/developer/live-chats', api_path: '/api/marketing/developer/live-chats', icon: 'BiMessage', description: 'Real-time WebSocket visitor chats, agent queues, and customer live support' },
  { name: 'Contact Inquiries', slug: 'contacts', page_path: '/developer/contacts', api_path: '/api/marketing/developer/contacts', icon: 'BiEnvelope', description: 'Platform inbound contact messages, lead inquiries, and customer replies' },
  { name: 'System Reports', slug: 'reports', page_path: '/developer/reports', api_path: '/api/marketing/developer/reports', icon: 'BiBarChart', description: 'Platform health monitoring, operational alerts, and audit analytics' },
  { name: 'Customer Reviews', slug: 'reviews', page_path: '/developer/reviews', api_path: '/api/marketing/developer/reviews', icon: 'BiStar', description: 'Tenant testimonials, software ratings, and platform public feedback' },
  { name: 'Spam Defense', slug: 'spams', page_path: '/developer/spams', api_path: '/api/marketing/developer/spams', icon: 'BiShieldX', description: 'IP rate-limiting, disposable email blockers, bot protection, and security filters' },

  // Meta Messaging
  { name: 'Meta Integration Hub', slug: 'meta', page_path: '/developer/facebook-messages', api_path: '/api/marketing/developer/meta/config', icon: 'BiShareAlt', description: 'Shared Meta Graph API messaging configuration and webhooks' },
  { name: 'Facebook Messages', slug: 'facebook-messages', page_path: '/developer/facebook-messages', api_path: '/api/marketing/developer/meta/messages', icon: 'BiLogoFacebook', description: 'Meta Graph API Facebook page messaging and automated webhook inbound' },
  { name: 'Instagram Messages', slug: 'instagram-messages', page_path: '/developer/instagram-messages', api_path: '/api/marketing/developer/meta/messages', icon: 'BiLogoInstagram', description: 'Meta Instagram direct messaging sync and customer conversation threads' },
  { name: 'WhatsApp Messages', slug: 'whatsapp-messages', page_path: '/developer/whatsapp-messages', api_path: '/api/marketing/developer/meta/messages', icon: 'BiLogoWhatsapp', description: 'WhatsApp Business API cloud conversations, message templates, and alerts' },

  // Developers & Team
  { name: 'Developers Team', slug: 'developers', page_path: '/developer/developers', api_path: '/api/marketing/developer/devs', icon: 'BiUser', description: 'Developer user accounts, authentication profiles, and team management' },
  { name: 'Roles & Permissions', slug: 'roles', page_path: '/developer/roles', api_path: '/api/marketing/developer/roles', icon: 'BiShieldQuarter', description: 'Developer access levels, module authorization, and role configuration' },
  { name: 'Engineering Team', slug: 'team', page_path: '/developer/team', api_path: '/api/marketing/developer/devs', icon: 'BiGroup', description: 'Internal platform engineering staff, contributors, and designations' },
  { name: 'Staff Payroll', slug: 'payroll', page_path: '/developer/payroll', api_path: '/api/marketing/developer/payroll', icon: 'BiMoney', description: 'Employee salary allocations, payroll generation, and salary disbursements' },
  { name: 'My Developer Salaries', slug: 'my-salaries', page_path: '/developer/my-salaries', api_path: '/api/marketing/developer/my-salaries', icon: 'BiWallet', description: 'Individual developer pay-stubs, salary vouchers, and compensation history' },

  // Finance & Equity
  { name: 'Shareholders & Equity', slug: 'shareholders', page_path: '/developer/shareholders', api_path: '/api/marketing/developer/shareholders', icon: 'BiAward', description: 'Shareholders registry, equity ownership classes, and dividend allocations' },
  { name: 'Capital & Investments', slug: 'investments', page_path: '/developer/investments', api_path: '/api/marketing/developer/investments', icon: 'BiTrendingUp', description: 'Capital funding rounds, shareholder investments, and equity issuances' },
  { name: 'Company Expenses', slug: 'expenses', page_path: '/developer/expenses', api_path: '/api/marketing/developer/expenses', icon: 'BiReceipt', description: 'Platform operational expenses, vendor bills, and expense transactions' },
  { name: 'Monthly Accounting', slug: 'monthly-accounting', page_path: '/developer/monthly-accounting', api_path: '/api/marketing/developer/monthly-accounting', icon: 'BiBarChartAlt2', description: 'Monthly revenue, expenses, profit distribution, dividends, and reinvestments' },
  { name: 'Balance Withdrawals', slug: 'withdraws', page_path: '/developer/withdraws', api_path: '/api/marketing/developer/withdraws', icon: 'BiTransferAlt', description: 'Platform & shareholder payout withdrawals and settlement tracking' },
  { name: 'Company Cashflow', slug: 'cashflow', page_path: '/developer/cashflow', api_path: '/api/marketing/developer/cashflow', icon: 'BiLineChart', description: 'Master financial cashflow ledger, platform balances, and audit trail' },

  // System
  { name: 'Database & Modules', slug: 'modules', page_path: '/developer/modules', api_path: '/api/marketing/developer/modules', icon: 'BiData', description: 'PostgreSQL catalog introspection, home/control modules, and system setup' },
  { name: 'Platform Apps', slug: 'apps', page_path: '/developer/apps', api_path: '/api/marketing/developer/settings', icon: 'BiCategory', description: 'Third-party integrations, OAuth providers, and ecosystem developer apps' },
  { name: 'Projects & Boards', slug: 'projects', page_path: '/developer/projects', api_path: '/api/marketing/developer/tasks', icon: 'BiTrello', description: 'Developer project management, sprint backlogs, and milestone tracking' },
  { name: 'System Settings', slug: 'settings', page_path: '/developer/settings', api_path: '/api/marketing/developer/settings', icon: 'BiCog', description: 'Global SaaS branding, environment variables, and master configuration' },
  { name: 'Developer Profile', slug: 'profile', page_path: '/developer/profile', api_path: '/api/marketing/developer/profile', icon: 'BiIdCard', description: 'Personal developer profile, security preferences, and credential management' },
];

export function toTitleCase(slug: string): string {
  return slug
    .split('-')
    .map((w) => {
      const upper = w.toUpperCase();
      if (['SIS', 'LMS', 'CBT', 'TC', 'ID', 'SMS', 'FAQ', 'FAQS', 'PDF', 'QR', 'NID', 'EIIN'].includes(upper)) {
        return upper;
      }
      return w.charAt(0).toUpperCase() + w.slice(1);
    })
    .join(' ');
}

export interface HomeModuleMeta {
  name: string;
  path?: string;
  category: string;
  description: string;
  icon: string;
}

export const HOME_META_MAP: Record<string, HomeModuleMeta> = {
  home: { name: 'Home Landing Page', path: '/', category: 'Core', description: 'Institutional public front page, hero showcase, statistics, and quick navigation', icon: 'BiHome' },
  about: { name: 'About Institution', category: 'Academic', description: 'School history, core values, mission, vision, leadership, and campus background', icon: 'BiInfoCircle' },
  admission: { name: 'Online Admissions', category: 'Admissions', description: 'Admission circulars, applicant requirements, registration procedures, and merit results', icon: 'BiUserPlus' },
  alumni: { name: 'Alumni Association', category: 'Academic', description: 'Graduated students association, alumni directory, success stories, and alumni registrations', icon: 'BiGraduation' },
  awards: { name: 'Awards & Honors', category: 'Media', description: 'Academic honors, national achievements, sports accolades, and competition trophies', icon: 'BiAward' },
  classes: { name: 'Academic Classes', category: 'Academic', description: 'Offered curriculum grades, academic class structures, section details, and course overviews', icon: 'BiBookOpen' },
  'club-news': { name: 'Club Announcements', category: 'Media', description: 'Campus extracurricular club bulletins, student organization updates, and activity feeds', icon: 'BiNews' },
  clubs: { name: 'Campus Clubs', category: 'Academic', description: 'Science, debate, cultural, robotics, and sports club member rosters and executive councils', icon: 'BiCompass' },
  collaborations: { name: 'Collaborations & Partners', category: 'Academic', description: 'Academic partnerships, institutional affiliations, university linkages, and MoUs', icon: 'BiNetworkChart' },
  contact: { name: 'Contact & Location', category: 'General', description: 'Campus location map, inquiry form, institutional phone contacts, and physical address', icon: 'BiPhone' },
  courses: { name: 'Online Courses & LMS', category: 'Academic', description: 'Browse institutional courses, live playlists, pricing, and online enrollment checkout', icon: 'BiVideo' },
  departments: { name: 'Academic Departments', category: 'Academic', description: 'Faculty departments, subjects offered, head of departments, and syllabi guidelines', icon: 'BiBuilding' },
  events: { name: 'Campus Events', category: 'Media', description: 'Annual sports, science fairs, cultural festivals, academic seminars, and event calendar', icon: 'BiCalendarEvent' },
  facilities: { name: 'Campus Facilities', category: 'Campus', description: 'Modern laboratories, library halls, computer rooms, auditorium, sports playgrounds, and hostels', icon: 'BiBuildingHouse' },
  faqs: { name: 'Frequently Asked Questions', category: 'General', description: 'Parent and applicant common questions regarding enrollment, exams, campus life, and rules', icon: 'BiHelpCircle' },
  gallery: { name: 'Photo & Video Gallery', category: 'Media', description: 'High-resolution campus photo albums, historical archives, and event coverage', icon: 'BiImages' },
  news: { name: 'School News & Press', category: 'Media', description: 'Official campus press releases, institutional highlights, and daily campus journals', icon: 'BiNews' },
  notices: { name: 'Public Notice Board', category: 'Media', description: 'Digital official notice board, exam timetables, holiday schedules, and emergency circulars', icon: 'BiBell' },
  pay: { name: 'Quick Online Pay', category: 'Finance', description: 'Instant online student tuition and admission fees checkout via configured gateways', icon: 'BiCreditCard' },
  policies: { name: 'Institutional Policies', category: 'General', description: 'Student code of conduct, campus ethics, anti-ragging policies, and academic rules', icon: 'BiFileBlank' },
  results: { name: 'Public Exam Results', category: 'Academic', description: 'Term exam merit lists, public board examination statistics, and candidate scorecards', icon: 'BiFileText' },
  'student-fees': { name: 'Fee Structures & Dues', category: 'Finance', description: 'Transparent breakdown of tuition, lab fees, session charges, and payment guidelines', icon: 'BiMoney' },
  teachers: { name: 'Faculty Directory', category: 'Academic', description: 'Comprehensive directory of faculty members, academic qualifications, and departments', icon: 'BiGroup' },
  'verify-id-card': { name: 'Verify Student & Staff ID', category: 'Verification', description: 'Public QR verification portal for valid student and faculty identity cards', icon: 'BiCheckShield' },
  'verify-student': { name: 'Verify Student Enrollment', category: 'Verification', description: 'Instant student enrollment validity and active enrollment status checker', icon: 'BiCheckCircle' },
  'verify-tc': { name: 'Verify Transfer Certificate (TC)', category: 'Verification', description: 'Official authentication portal for school issued student Transfer Certificates', icon: 'BiFileFind' },
  'verify-testimonial': { name: 'Verify Character Testimonial', category: 'Verification', description: 'Official certificate verification for academic character and completion testimonials', icon: 'BiCertification' },
};

export interface ControlMetadata {
  name: string;
  category: string;
  icon: string;
  description: string;
}

export function resolveControlMetadata(slug: string, panelType = 'staff'): ControlMetadata {
  const s = slug.toLowerCase();

  if (panelType === 'teacher') {
    const teacherDescriptions: Record<string, string> = {
      'teacher-dashboard': 'Teacher faculty workstation dashboard, daily routine, and quick actions',
      'teacher-assignments': 'Create, distribute, and grade classroom homework assignments',
      'teacher-attendance': 'Daily student period and classroom attendance marking',
      'teacher-classrooms': 'Virtual lecture rooms, lesson announcements, topics, links, and Zoom sessions',
      'teacher-clubs': 'Extracurricular student club leadership and moderation',
      'teacher-courses': 'Manage assigned courses, syllabus, lesson modules, video streams, and study files',
      'teacher-course-contents': 'Upload private videos, playlists, and study files for assigned courses',
      'teacher-course-chat': 'Answer learner questions, pin notices, and moderate course discussion channels',
      'teacher-exams': 'Exam scheduling, question drafting, and paper supervision',
      'teacher-id-card': 'Digital teacher faculty identity card and QR credentials',
      'teacher-leaves': 'Submit and track faculty leave of absence applications',
      'teacher-lessons': 'Syllabus lesson planning, chapter milestones, and teaching notes',
      'teacher-library': 'Browse institutional library catalog and personal issued books',
      'teacher-live-classes': 'Create and host Zoom live classes for classrooms and courses',
      'teacher-marks': 'Input and review term exam scores and continuous assessments',
      'teacher-materials': 'Upload lecture slides, reading PDFs, and reference resources',
      'teacher-notices': 'View institutional faculty circulars and administrative notices',
      'teacher-profile': 'Personal faculty credentials, subject assignments, and bio',
      'teacher-residence': 'Hall provost management of rooms, seats, allocations, and hostel applications',
      'teacher-salary': 'View monthly salary statements, allowances, and pay slips',
      'teacher-schedule': 'Weekly timetable matrix, periods, and room assignments',
      'teacher-subjects': 'Curriculum syllabus and enrolled student lists for taught subjects',
    };
    const cleanName = slug.replace(/^teacher-?/, '').trim() || 'Dashboard';
    return {
      name: `Teacher ${toTitleCase(cleanName)}`,
      category: 'Teacher Panel',
      icon: 'BiUserCheck',
      description: teacherDescriptions[slug] || `Teacher workstation for ${toTitleCase(cleanName).toLowerCase()}`,
    };
  }

  if (panelType === 'student') {
    const studentDescriptions: Record<string, string> = {
      'student-dashboard': "Student personal portal overview, today's schedule, and announcements",
      'student-assignments': 'View assigned tasks, submit coursework, and check teacher feedback',
      'student-attendance': 'Personal daily presence, absence logs, and attendance percentages',
      'student-cards': 'Download term exam admit cards, seat roll, and hall instructions',
      'student-certificates': 'Digital academic achievement certificates and diplomas',
      'student-classrooms': 'Access subject classrooms, lesson notes, links, and Zoom sessions',
      'student-clubs': 'Explore and join institutional science, sports, and cultural clubs',
      'student-courses': 'Browse and enroll in courses, watch playlists, and track progress',
      'student-course-chat': 'Participate in enrolled course discussion threads with instructors',
      'student-course-payments': 'View course invoices, applied promo discounts, and gateway transactions',
      'student-events': 'Upcoming school celebrations, sports day, and academic events',
      'student-exams': 'Take scheduled computer-based tests, quizzes, and view exam instructions',
      'student-fees': 'Review fee invoices, dues breakdown, and pay tuition fees online',
      'student-id-card': 'Official student digital identification card with verification QR',
      'student-library': 'Search library catalog and track borrowed books',
      'student-live-classes': 'Join scheduled Zoom live sessions linked to your classrooms or courses',
      'student-materials': 'Download lesson slides, practice sheets, and reference books',
      'student-notices': 'View published student notices and exam announcements',
      'student-profile': 'Personal bio, guardian contact details, and enrollment info',
      'student-receipts': 'Print money receipts and payment transaction records',
      'student-residence': 'Dormitory room allocation, hostel dues, and dining details',
      'student-results': 'View GPA, CGPA, subject-wise marks, and term grade sheets',
      'student-routine': 'Personal weekly class schedule, room numbers, and teachers',
      'student-subjects': 'List of compulsory and elective/4th subjects with syllabus',
      'student-tc': 'Apply for clearance, institutional migration, and download Transfer Certificate PDF',
      'student-testimonial': 'Official institutional testimonial and conduct certificates PDF',
    };
    const cleanName = slug.replace(/^student-?/, '').trim() || 'Dashboard';
    return {
      name: `Student ${toTitleCase(cleanName)}`,
      category: 'Student Panel',
      icon: 'BiUser',
      description: studentDescriptions[slug] || `Student portal for ${toTitleCase(cleanName).toLowerCase()}`,
    };
  }

  if (panelType === 'officer') {
    const officerDescriptions: Record<string, string> = {
      'officer-dashboard': 'Administrative officer workstation and departmental overview',
      'officer-club': 'Club approvals, event coordination, and officer supervision',
      'officer-configure-payments': 'Manage institutional payment gateway credentials and routing',
      'officer-events': 'Campus event scheduling, guest permits, and coordination',
      'officer-finance-counter': 'Collect manual counter payments across education, exam, admission, residence, and course fees',
      'officer-finance-withdraw': 'View merchant gateway balances and request balance withdrawals',
      'officer-finance-withdraw-transactions': 'Audit and manage balance withdrawal transactions',
      'officer-id-card': 'Officer and staff institutional identity card printing',
      'officer-library': 'Library shelves, book catalog, and circulation ledger',
      'officer-notices': 'Publish and manage campus notices and circulars',
      'officer-profile': 'Designation credentials, department, and officer preferences',
      'officer-residential': 'Staff and officer residential quarter allocations',
      'officer-settings': 'Administrative officer workstation preferences',
    };
    const cleanName = slug.replace(/^officer-?/, '').trim() || 'Dashboard';
    return {
      name: `Officer ${toTitleCase(cleanName)}`,
      category: 'Officer Panel',
      icon: 'BiShieldQuarter',
      description: officerDescriptions[slug] || `Officer workstation for ${toTitleCase(cleanName).toLowerCase()}`,
    };
  }

  if (panelType === 'learner') {
    const learnerDescriptions: Record<string, string> = {
      'learner-dashboard': 'Enrolled courses overview, video playlists, study materials, and progress',
      'learner-courses': 'Browse and watch enrolled course lessons, Zoom sessions, and private videos',
      'learner-payments': 'Course fee invoices, receipts, and payment transactions',
      'learner-course-chat': 'Direct instructor discussions and course community threads',
      'learner-profile': 'Learner personal credentials, bio, and enrolled cohort settings',
    };
    const cleanName = slug.replace(/^learner-?/, '').trim() || 'Dashboard';
    return {
      name: `Learner ${toTitleCase(cleanName)}`,
      category: 'Learner Panel',
      icon: 'BiBookReader',
      description: learnerDescriptions[slug] || `Learner portal for ${toTitleCase(cleanName).toLowerCase()}`,
    };
  }

  if (panelType === 'applicant') {
    const applicantDescriptions: Record<string, string> = {
      'applicant-dashboard': 'Admission application tracking, status alerts, and admission results',
      'applicant-circulars': 'Browse active admission circulars and submit online applications',
      'applicant-payments': 'Admission application fee & enrollment fee payments',
      'applicant-admit-cards': 'Download printed admission exam admit cards and seat allocations',
      'applicant-profile': 'Applicant personal details, guardian contacts, and academic transcripts',
    };
    const cleanName = slug.replace(/^applicant-?/, '').trim() || 'Dashboard';
    return {
      name: `Applicant ${toTitleCase(cleanName)}`,
      category: 'Applicant Panel',
      icon: 'BiUserPlus',
      description: applicantDescriptions[slug] || `Applicant portal for ${toTitleCase(cleanName).toLowerCase()}`,
    };
  }

  let category = 'General Management';
  let icon = 'BiGridAlt';

  if (
    s.startsWith('student') ||
    s.includes('admit-card') ||
    s.includes('testimonial') ||
    s.includes('id-card') ||
    s.includes('certificate') ||
    s === 'tc' ||
    s.includes('alumni') ||
    s.includes('graduated')
  ) {
    category = 'Student Information';
    icon = 'BiUser';
  } else if (s.includes('admission') || s.includes('applicant')) {
    category = 'Admissions & Enrollment';
    icon = 'BiUserPlus';
  } else if (s.includes('exam') || s.includes('grade') || s.includes('mark') || s.includes('result') || s.includes('question') || s.includes('cbt')) {
    category = 'Examinations & Grading';
    icon = 'BiAward';
  } else if (s.includes('fee') || s.includes('payment') || s.includes('finance') || s.includes('transaction') || s.includes('educational-expenses')) {
    category = 'Finance';
    icon = 'BiCreditCard';
  } else if (s.includes('salary') || s.includes('payroll') || s.includes('payscale') || s.includes('pay-scale')) {
    category = 'Payroll & Salaries';
    icon = 'BiLineChart';
  } else if (s.includes('teacher') || s.includes('faculty')) {
    category = 'Teacher Management';
    icon = 'BiUserCheck';
  } else if (s.includes('officer') || s.includes('designation')) {
    category = 'Officer Administration';
    icon = 'BiShieldQuarter';
  } else if (
    s.includes('routine') ||
    s.includes('class-') ||
    s.includes('department') ||
    s.includes('subject') ||
    s.includes('academic') ||
    s.includes('semester') ||
    s.includes('section')
  ) {
    category = 'Class & Routine';
    icon = 'BiTime';
  } else if (s.includes('library') || s.includes('book')) {
    category = 'Library & Circulation';
    icon = 'BiBookBookmark';
  } else if (s.includes('residence') || s.includes('hostel') || s.includes('dormitory') || s.includes('hall')) {
    category = 'Hostel & Dormitory';
    icon = 'BiBuilding';
  } else if (s.includes('club')) {
    category = 'Clubs & Activities';
    icon = 'BiCompass';
  } else if (s.includes('template') || s.includes('document')) {
    category = 'Documents & Templates';
    icon = 'BiFile';
  } else if (s.includes('inventory')) {
    category = 'Inventory & Assets';
    icon = 'BiPackage';
  } else if (s.includes('sms') || s.includes('mail') || s.includes('message-') || s.includes('meta') || s.includes('zoom')) {
    category = 'Communications & Gateways';
    icon = 'BiMessageRoundedDots';
  } else if (
    s.includes('notice') ||
    s.includes('news') ||
    s.includes('event') ||
    s.includes('award') ||
    s.includes('about') ||
    s.includes('facility') ||
    s.includes('campus') ||
    s.includes('history') ||
    s.includes('histories') ||
    s.includes('board-member') ||
    s.includes('institutional') ||
    s.includes('contact')
  ) {
    category = 'Institutional CMS';
    icon = 'BiDesktop';
  } else if (s.includes('lms') || s.includes('course') || s.includes('classroom')) {
    category = 'True LMS & Live Classes';
    icon = 'BiVideo';
  } else if (s.includes('staff') || s.includes('setting') || s.includes('system') || s.includes('module') || s.includes('notification') || s.includes('search-')) {
    category = 'Staff & System Settings';
    icon = 'BiCog';
  }

  const customDescriptions: Record<string, string> = {
    'academic-subject': 'Map curriculum subjects across department, class, session, section, and semester dimensions',
    'semesters': 'Administrative workstation for academic semesters and term cycles',
    'educational-expenses': 'Publish public tuition and academic fee schedules by department, class, section, session, and semester',
    'admission-applicants': 'Review and verify prospective student online admission applications',
    'admission-circulars': 'Create and manage seasonal student admission circulars and intake quotas',
    'admission-result': 'Publish entrance test results, merit lists, and waiting list candidates',
    'student-registration': 'Enroll verified students into official classes, sections, semesters, and academic sessions',
    'student-data': 'Master student directory with personal, guardian, and demographic records',
    'student-exits': 'Track graduated, transferred, dropped-out, and rusticated students and login durations',
    'graduated-students': 'Mark graduated students, manage post-graduation login time limits, and sync alumni profiles',
    'student-verify': 'Perform physical and digital identity verification for newly enrolled students',
    'exam-mark-input': 'Direct teacher mark entry portal for class tests, midterms, and finals',
    'exam-result-process': 'Compute automated GPA, CGPA, and letter grade tabulation from subject marks',
    'exam-result-publish': 'Publish processed exam results and digital mark sheets to students',
    'classrooms': 'Digital subject classrooms with topics, external links, assignments, and Zoom sessions',
    'courses': 'Create public/internal courses, set seat limits, assign teachers, and configure payment gateways',
    'finance-counter': 'Collect manual counter payments across education, exam, admission, residence, course, and other fees',
    'finance-withdraw': 'View merchant gateway balances and submit institutional withdrawal requests',
    'finance-withdraw-transactions': 'Audit and settle balance withdrawal transactions',
    'sms-balance': 'Monitor monthly SMS quota usage, delivery logs, and recipient analytics',
    'mail-balance': 'Track transactional and institutional email dispatches and quota usage',
    'modules': 'Comprehensive catalog of public home modules and administrative control workstations',
    'system': 'Institutional profile, domain routing, academic hierarchy presets, appearance, and direct portals',
    'zoom-settings': 'Configure institutional Zoom OAuth/SDK credentials for live online classes',
  };

  const name = toTitleCase(slug);
  return {
    name,
    category,
    icon,
    description: customDescriptions[slug] || `Administrative workstation for ${name.toLowerCase()}`,
  };
}

export async function seedPlatformModules(): Promise<{ platform_modules_seeded: number; total_in_db: number }> {
  console.log(`-> Seeding ${PLATFORM_MODULES.length} platform developer modules into "modules"...`);
  let count = 0;
  for (let i = 0; i < PLATFORM_MODULES.length; i++) {
    const mod = PLATFORM_MODULES[i];
    await query(
      `INSERT INTO modules (name, slug, page_path, api_path, icon, description, sort_order, is_active, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE, CURRENT_TIMESTAMP)
       ON CONFLICT (slug) DO UPDATE SET
         name = EXCLUDED.name,
         page_path = EXCLUDED.page_path,
         api_path = EXCLUDED.api_path,
         icon = EXCLUDED.icon,
         description = EXCLUDED.description,
         sort_order = EXCLUDED.sort_order,
         is_active = TRUE,
         updated_at = CURRENT_TIMESTAMP`,
      [mod.name, mod.slug, mod.page_path, mod.api_path, mod.icon, mod.description, i + 1]
    );
    count++;
  }
  const res = await query('SELECT count(*)::int AS count FROM modules');
  const total = Number(res.rows[0]?.count || count);
  console.log(`✓ Inserted/updated ${count} platform modules in "modules" (Total in DB: ${total}).`);
  return { platform_modules_seeded: count, total_in_db: total };
}

export async function seedHomeModules(): Promise<{ home_modules_seeded: number; total_in_db: number }> {
  const homeDir = path.resolve(process.cwd(), 'src/app/[domain]/(home)');
  const discoveredSlugs: string[] = [];
  if (fs.existsSync(homeDir)) {
    const entries = fs.readdirSync(homeDir, { withFileTypes: true });
    for (const e of entries) {
      if (e.isDirectory() && !e.name.startsWith('[') && !e.name.startsWith('(')) {
        discoveredSlugs.push(e.name);
      }
    }
  }

  const allHomeSlugs = Array.from(new Set(['home', ...Object.keys(HOME_META_MAP), ...discoveredSlugs]));
  console.log(`-> Seeding ${allHomeSlugs.length} public home modules into "website_home_modules"...`);

  let count = 0;
  for (let i = 0; i < allHomeSlugs.length; i++) {
    const slug = allHomeSlugs[i];
    const meta = HOME_META_MAP[slug] || {
      name: toTitleCase(slug),
      category: 'General',
      description: `Public institutional portal module for ${toTitleCase(slug)}`,
      icon: 'BiGridAlt',
      path: slug === 'home' ? '/' : `/${slug}`,
    };
    const itemPath = meta.path || (slug === 'home' ? '/' : `/${slug}`);

    await query(
      `INSERT INTO website_home_modules (
         name, slug, path, category, description, icon, is_active, display_order, created_at, updated_at
       ) VALUES ($1, $2, $3, $4, $5, $6, TRUE, $7, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
       ON CONFLICT (slug) DO UPDATE SET
         name = EXCLUDED.name,
         path = EXCLUDED.path,
         category = EXCLUDED.category,
         description = EXCLUDED.description,
         icon = EXCLUDED.icon,
         display_order = EXCLUDED.display_order,
         is_active = TRUE,
         updated_at = CURRENT_TIMESTAMP`,
      [meta.name, slug, itemPath, meta.category, meta.description, meta.icon, i + 1]
    );
    count++;
  }

  const res = await query('SELECT count(*)::int AS count FROM website_home_modules');
  const total = Number(res.rows[0]?.count || count);
  console.log(`✓ Inserted/updated ${count} home modules in "website_home_modules" (Total in DB: ${total}).`);
  return { home_modules_seeded: count, total_in_db: total };
}

export async function seedControlModules(): Promise<{ control_modules_seeded: number; total_in_db: number }> {
  const allModulesToInsert: Array<{
    slug: string;
    name: string;
    path: string;
    category: string;
    description: string;
    icon: string;
  }> = [];

  const scanPanel = (relDir: string, urlPrefix: string, panelType: string, dashboardSlug?: string) => {
    const absDir = path.resolve(process.cwd(), relDir);
    if (!fs.existsSync(absDir)) return 0;

    let added = 0;
    if (dashboardSlug) {
      allModulesToInsert.push({
        slug: dashboardSlug,
        ...resolveControlMetadata(dashboardSlug, panelType),
        path: urlPrefix,
      });
      added++;
    }

    const entries = fs.readdirSync(absDir, { withFileTypes: true });
    const subDirs = entries
      .filter((e) => e.isDirectory() && !e.name.startsWith('[') && !e.name.startsWith('('))
      .map((e) => e.name)
      .sort();

    const slugs = panelType === 'staff' ? Array.from(new Set([...subDirs, 'modules', 'system'])).sort() : subDirs;
    for (const sub of slugs) {
      const slug = panelType === 'staff' ? sub : `${panelType}-${sub}`;
      const meta = resolveControlMetadata(slug, panelType);
      allModulesToInsert.push({
        slug,
        name: meta.name,
        path: `${urlPrefix}/${sub}`,
        category: meta.category,
        description: meta.description,
        icon: meta.icon,
      });
      added++;
    }
    return added;
  };

  const staffCount = scanPanel('src/app/[domain]/(staffs)/staff-panel', '/staff-panel', 'staff');
  const teacherCount = scanPanel('src/app/[domain]/(teacher)/teacher', '/teacher', 'teacher', 'teacher-dashboard');
  const studentCount = scanPanel('src/app/[domain]/(student)/student', '/student', 'student', 'student-dashboard');
  const officerCount = scanPanel('src/app/[domain]/(officer)/officer', '/officer', 'officer', 'officer-dashboard');
  const learnerCount = scanPanel('src/app/[domain]/(learner)/learner', '/learner', 'learner', 'learner-dashboard');
  const applicantCount = scanPanel('src/app/[domain]/(applicant)/applicant', '/applicant', 'applicant', 'applicant-dashboard');

  console.log(
    `-> Discovered control modules: staff=${staffCount}, teacher=${teacherCount}, student=${studentCount}, officer=${officerCount}, learner=${learnerCount}, applicant=${applicantCount} (total=${allModulesToInsert.length})`
  );

  let count = 0;
  for (let i = 0; i < allModulesToInsert.length; i++) {
    const mod = allModulesToInsert[i];
    await query(
      `INSERT INTO website_control_modules (
         name, slug, path, category, description, icon, is_active, display_order, created_at, updated_at
       ) VALUES ($1, $2, $3, $4, $5, $6, TRUE, $7, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
       ON CONFLICT (slug) DO UPDATE SET
         name = EXCLUDED.name,
         path = EXCLUDED.path,
         category = EXCLUDED.category,
         description = EXCLUDED.description,
         icon = EXCLUDED.icon,
         display_order = EXCLUDED.display_order,
         is_active = TRUE,
         updated_at = CURRENT_TIMESTAMP`,
      [mod.name, mod.slug, mod.path, mod.category, mod.description, mod.icon, i + 1]
    );
    count++;
  }

  const res = await query('SELECT count(*)::int AS count FROM website_control_modules');
  const total = Number(res.rows[0]?.count || count);
  console.log(`✓ Inserted/updated ${count} control modules in "website_control_modules" (Total in DB: ${total}).`);
  return { control_modules_seeded: count, total_in_db: total };
}

export async function seedModules(): Promise<{
  success: boolean;
  platform_modules_seeded: number;
  platform_modules_total: number;
  home_modules_seeded: number;
  home_modules_total: number;
  control_modules_seeded: number;
  control_modules_total: number;
}> {
  console.log('\n======================================================');
  console.log('2. SEEDING ALL MODULES (DEVELOPER, HOME & CONTROL)');
  console.log('======================================================');

  const platform = await seedPlatformModules();
  const home = await seedHomeModules();
  const control = await seedControlModules();

  return {
    success: true,
    platform_modules_seeded: platform.platform_modules_seeded,
    platform_modules_total: platform.total_in_db,
    home_modules_seeded: home.home_modules_seeded,
    home_modules_total: home.total_in_db,
    control_modules_seeded: control.control_modules_seeded,
    control_modules_total: control.total_in_db,
  };
}

const isMain =
  (typeof require !== 'undefined' && require.main === module) ||
  (typeof process !== 'undefined' &&
    Boolean(process.argv[1]) &&
    path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url)));

if (isMain) {
  seedModules()
    .then((res) => {
      console.log('\nAll platform, website home, and website control modules seeded successfully!', res);
      process.exit(0);
    })
    .catch((err) => {
      console.error('\n✗ Error seeding modules:', err);
      process.exit(1);
    })
    .finally(() => {
      pool.end();
    });
}
