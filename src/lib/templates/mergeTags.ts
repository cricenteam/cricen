export interface TemplateMergeTag {
  tag: string;
  label: string;
  category: string;
  sample: string;
}

export interface DataCategory {
  id: string;
  label: string;
}

export const COMPREHENSIVE_STUDENT_TAGS: TemplateMergeTag[] = [
  { tag: '{{student_name}}', label: 'Student Full Name', category: 'academic', sample: 'Tanvir Hossain' },
  { tag: '{{roll_no}}', label: 'Roll Number', category: 'academic', sample: '101' },
  { tag: '{{registration_no}}', label: 'Registration Number', category: 'academic', sample: 'REG-2026-904' },
  { tag: '{{student_unique_id}}', label: 'Student Unique ID', category: 'academic', sample: 'STU-98421' },
  { tag: '{{class_name}}', label: 'Class / Grade', category: 'academic', sample: 'Class 10' },
  { tag: '{{section_name}}', label: 'Section', category: 'academic', sample: 'Science-A' },
  { tag: '{{session_name}}', label: 'Academic Session', category: 'academic', sample: '2026-2027' },
  { tag: '{{department_name}}', label: 'Department / Group', category: 'academic', sample: 'Science' },
  { tag: '{{semester_name}}', label: 'Semester', category: 'academic', sample: '1st Semester' },
  { tag: '{{admission_date}}', label: 'Admission Date', category: 'academic', sample: '12 Jan 2024' },
  { tag: '{{card_number}}', label: 'Card Serial Number', category: 'academic', sample: 'STU-2026-00109' },
  { tag: '{{valid_upto}}', label: 'Valid Upto Date', category: 'academic', sample: '31 Dec 2027' },
  { tag: '{{barcode}}', label: 'Barcode Code', category: 'academic', sample: '*REG2026904*' },
  { tag: '{{qr_code}}', label: 'QR Code Data', category: 'academic', sample: 'https://school.edu/verify/REG-2026-904' },

  { tag: '{{gender}}', label: 'Gender', category: 'personal', sample: 'Male' },
  { tag: '{{blood_group}}', label: 'Blood Group', category: 'personal', sample: 'O+' },
  { tag: '{{date_of_birth}}', label: 'Date of Birth', category: 'personal', sample: '14 May 2010' },
  { tag: '{{religion}}', label: 'Religion', category: 'personal', sample: 'Islam' },
  { tag: '{{student_photo}}', label: 'Student Photo (URL / Frame)', category: 'personal', sample: '/default-avatar.png' },

  { tag: '{{email}}', label: 'Student Email', category: 'contact', sample: 'student@alpha.edu' },
  { tag: '{{phone}}', label: 'Student Phone / Mobile', category: 'contact', sample: '+880 1700-112233' },
  { tag: '{{emergency_contact}}', label: 'Emergency Contact Hotline', category: 'contact', sample: '+880 1700-000000' },

  { tag: '{{father_name}}', label: "Father's Full Name", category: 'guardian', sample: 'Rafiqul Hossain' },
  { tag: '{{father_phone}}', label: "Father's Phone Number", category: 'guardian', sample: '+880 1811-223344' },
  { tag: '{{father_occupation}}', label: "Father's Occupation", category: 'guardian', sample: 'Civil Engineer' },
  { tag: '{{father_nid}}', label: "Father's NID Number", category: 'guardian', sample: '1984261890123' },
  { tag: '{{mother_name}}', label: "Mother's Full Name", category: 'guardian', sample: 'Nasima Begum' },
  { tag: '{{mother_phone}}', label: "Mother's Phone Number", category: 'guardian', sample: '+880 1822-334455' },
  { tag: '{{mother_occupation}}', label: "Mother's Occupation", category: 'guardian', sample: 'Professor' },
  { tag: '{{mother_nid}}', label: "Mother's NID Number", category: 'guardian', sample: '1986261890456' },
  { tag: '{{guardian_name}}', label: 'Primary Guardian Name', category: 'guardian', sample: 'Rafiqul Hossain' },
  { tag: '{{guardian_relation}}', label: 'Guardian Relation', category: 'guardian', sample: 'Father' },
  { tag: '{{guardian_phone}}', label: 'Guardian Phone Number', category: 'guardian', sample: '+880 1811-223344' },
  { tag: '{{guardian_email}}', label: 'Guardian Email', category: 'guardian', sample: 'guardian@gmail.com' },
  { tag: '{{guardian_address}}', label: 'Guardian Residential Address', category: 'guardian', sample: 'House 42, Road 12, Dhanmondi' },

  { tag: '{{present_address}}', label: 'Present Address', category: 'address', sample: 'House 42, Road 12, Dhanmondi, Dhaka' },
  { tag: '{{permanent_address}}', label: 'Permanent Address', category: 'address', sample: 'Village Northgram, Upazila Sadar, Sylhet' },
  { tag: '{{city}}', label: 'City', category: 'address', sample: 'Dhaka' },
  { tag: '{{district}}', label: 'District', category: 'address', sample: 'Dhaka' },
  { tag: '{{upazila}}', label: 'Upazila / Sub-district', category: 'address', sample: 'Dhanmondi' },
  { tag: '{{postal_code}}', label: 'Postal Code', category: 'address', sample: '1209' },
  { tag: '{{country}}', label: 'Country', category: 'address', sample: 'Bangladesh' },

  { tag: '{{institution_name}}', label: 'Institution / School Name', category: 'institution', sample: 'Alpha International Academy' },
  { tag: '{{institution_logo}}', label: 'Institution Logo', category: 'institution', sample: '/school-logo.png' },
  { tag: '{{institution_address}}', label: 'Campus Address', category: 'institution', sample: 'Plot 18, Block B, Main Campus' },
  { tag: '{{institution_phone}}', label: 'Official Secretariat Phone', category: 'institution', sample: '+880 2 9876543' },
  { tag: '{{institution_email}}', label: 'Official Institution Email', category: 'institution', sample: 'info@alpha.edu' },
  { tag: '{{website_url}}', label: 'Portal Website URL', category: 'institution', sample: 'https://alpha.edu' },
  { tag: '{{signatory_title}}', label: 'Signatory Authority', category: 'institution', sample: 'Principal / Headmaster' },
];

export const COMPREHENSIVE_TEACHER_TAGS: TemplateMergeTag[] = [
  { tag: '{{teacher_name}}', label: 'Faculty Full Name', category: 'academic', sample: 'Dr. Michael Vance' },
  { tag: '{{designation}}', label: 'Academic Designation', category: 'academic', sample: 'Senior Lecturer' },
  { tag: '{{department}}', label: 'Department / Faculty', category: 'academic', sample: 'Computer Science & Engineering' },
  { tag: '{{teacher_id}}', label: 'Faculty / Admin ID', category: 'academic', sample: 'FAC-8021' },
  { tag: '{{employee_id}}', label: 'Employee Code', category: 'academic', sample: 'EMP-T-8021' },
  { tag: '{{joining_date}}', label: 'Joining / Appointment Date', category: 'academic', sample: '15 Aug 2021' },
  { tag: '{{card_number}}', label: 'Card Serial Number', category: 'academic', sample: 'TCH-2026-044' },
  { tag: '{{valid_upto}}', label: 'Valid Upto Date', category: 'academic', sample: '31 Dec 2028' },
  { tag: '{{barcode}}', label: 'Barcode Code', category: 'academic', sample: '*TCH2026044*' },
  { tag: '{{qr_code}}', label: 'QR Code Data', category: 'academic', sample: 'https://alpha.edu/verify/FAC-8021' },

  { tag: '{{gender}}', label: 'Gender', category: 'personal', sample: 'Male' },
  { tag: '{{blood_group}}', label: 'Blood Group', category: 'personal', sample: 'A+' },
  { tag: '{{date_of_birth}}', label: 'Date of Birth', category: 'personal', sample: '22 Mar 1988' },
  { tag: '{{religion}}', label: 'Religion', category: 'personal', sample: 'Christianity' },
  { tag: '{{teacher_photo}}', label: 'Faculty Photo (URL / Frame)', category: 'personal', sample: '/default-avatar.png' },

  { tag: '{{email}}', label: 'Official Faculty Email', category: 'contact', sample: 'vance@alpha.edu' },
  { tag: '{{phone}}', label: 'Contact Phone Number', category: 'contact', sample: '+880 1800-112233' },
  { tag: '{{emergency_contact}}', label: 'Emergency Contact Number', category: 'contact', sample: '+880 1800-998877' },

  { tag: '{{address}}', label: 'Present / Residential Address', category: 'address', sample: 'Faculty Quarters, Building 3, Campus' },
  { tag: '{{permanent_address}}', label: 'Permanent Address', category: 'address', sample: '44 Hillside Road, Chittagong' },

  { tag: '{{institution_name}}', label: 'Institution Name', category: 'institution', sample: 'Alpha International Academy' },
  { tag: '{{institution_logo}}', label: 'Institution Logo', category: 'institution', sample: '/school-logo.png' },
  { tag: '{{institution_address}}', label: 'Campus Address', category: 'institution', sample: 'Plot 18, Block B, Main Campus' },
  { tag: '{{institution_phone}}', label: 'Secretariat Phone', category: 'institution', sample: '+880 2 9876543' },
  { tag: '{{institution_email}}', label: 'Official Institution Email', category: 'institution', sample: 'hr@alpha.edu' },
  { tag: '{{website_url}}', label: 'Institution Website URL', category: 'institution', sample: 'https://alpha.edu' },
  { tag: '{{signatory_title}}', label: 'Signatory Authority', category: 'institution', sample: 'Dean / Registrar' },
];

export const COMPREHENSIVE_OFFICER_TAGS: TemplateMergeTag[] = [
  { tag: '{{officer_name}}', label: 'Officer Full Name', category: 'academic', sample: 'Sarah Jenkins' },
  { tag: '{{designation}}', label: 'Official Designation', category: 'academic', sample: 'Head Registrar' },
  { tag: '{{department}}', label: 'Administration / Department', category: 'academic', sample: 'Administration & Admissions' },
  { tag: '{{employee_id}}', label: 'Admin / Officer ID', category: 'academic', sample: 'ADM-1092' },
  { tag: '{{officer_id}}', label: 'Officer Code', category: 'academic', sample: 'OFF-1092' },
  { tag: '{{nid_number}}', label: 'National ID / NID Number', category: 'academic', sample: '1991261890987' },
  { tag: '{{joining_date}}', label: 'Appointment / Joining Date', category: 'academic', sample: '01 Feb 2020' },
  { tag: '{{card_number}}', label: 'Security Card Serial', category: 'academic', sample: 'OFF-2026-009' },
  { tag: '{{valid_upto}}', label: 'Valid Upto Date', category: 'academic', sample: '31 Dec 2028' },
  { tag: '{{barcode}}', label: 'Barcode Code', category: 'academic', sample: '*OFF2026009*' },
  { tag: '{{qr_code}}', label: 'Security Verification QR', category: 'academic', sample: 'https://alpha.edu/verify/ADM-1092' },

  { tag: '{{gender}}', label: 'Gender', category: 'personal', sample: 'Female' },
  { tag: '{{blood_group}}', label: 'Blood Group', category: 'personal', sample: 'B+' },
  { tag: '{{date_of_birth}}', label: 'Date of Birth', category: 'personal', sample: '18 Jul 1991' },
  { tag: '{{religion}}', label: 'Religion', category: 'personal', sample: 'Islam' },
  { tag: '{{officer_photo}}', label: 'Officer Photo (URL / Frame)', category: 'personal', sample: '/default-avatar.png' },
  { tag: '{{bio}}', label: 'Officer Bio / Summary', category: 'personal', sample: 'Senior Administration Specialist' },

  { tag: '{{email}}', label: 'Official Admin Email', category: 'contact', sample: 'registrar@alpha.edu' },
  { tag: '{{phone}}', label: 'Admin Contact Phone', category: 'contact', sample: '+880 1900-445566' },
  { tag: '{{emergency_contact}}', label: 'Emergency Administration Desk', category: 'contact', sample: '+880 1900-000000' },

  { tag: '{{address}}', label: 'Residential Address', category: 'address', sample: 'Sector 7, Uttara, Dhaka' },
  { tag: '{{permanent_address}}', label: 'Permanent Address', category: 'address', sample: 'Main Road, Bogura Sadar' },

  { tag: '{{institution_name}}', label: 'Institution Name', category: 'institution', sample: 'Alpha International Academy' },
  { tag: '{{institution_logo}}', label: 'Institution Logo', category: 'institution', sample: '/school-logo.png' },
  { tag: '{{institution_address}}', label: 'Headquarters Address', category: 'institution', sample: 'Plot 18, Block B, Main Campus' },
  { tag: '{{institution_phone}}', label: 'Security & Admin Phone', category: 'institution', sample: '+880 2 9876543' },
  { tag: '{{institution_email}}', label: 'Executive Email', category: 'institution', sample: 'admin@alpha.edu' },
  { tag: '{{website_url}}', label: 'Portal URL', category: 'institution', sample: 'https://alpha.edu' },
  { tag: '{{signatory_title}}', label: 'Signatory Authority', category: 'institution', sample: 'Executive Director / Registrar' },
];

export const COMPREHENSIVE_DEVELOPER_TAGS: TemplateMergeTag[] = [
  { tag: '{{developer_name}}', label: 'Developer Full Name', category: 'academic', sample: 'Tanvir Ahmmed' },
  { tag: '{{developer_id}}', label: 'Developer Numeric ID', category: 'academic', sample: 'DEV-0001' },
  { tag: '{{role_name}}', label: 'Role Title', category: 'academic', sample: 'Super Admin' },
  { tag: '{{designation}}', label: 'Engineering Designation', category: 'academic', sample: 'Lead Full-Stack Architect' },
  { tag: '{{department}}', label: 'Team / Department', category: 'academic', sample: 'Platform Engineering' },
  { tag: '{{card_number}}', label: 'Card Serial Number', category: 'academic', sample: 'DEV-2026-0001' },
  { tag: '{{joining_date}}', label: 'Member Since / Joined Date', category: 'academic', sample: '02 Oct 2026' },
  { tag: '{{issue_date}}', label: 'Card Issue Date', category: 'academic', sample: '07 Dec 2026' },
  { tag: '{{valid_upto}}', label: 'Valid Upto Date', category: 'academic', sample: '31 Dec 2028' },
  { tag: '{{card_status}}', label: 'Card Status', category: 'academic', sample: 'ACTIVE' },
  { tag: '{{barcode}}', label: 'Barcode Code', category: 'academic', sample: '*DEV20260001*' },
  { tag: '{{qr_code}}', label: 'Verification QR Data', category: 'academic', sample: 'https://cricen.com/verify/DEV-2026-0001' },

  { tag: '{{developer_photo}}', label: 'Developer Photo (URL / Avatar)', category: 'personal', sample: '/default-avatar.png' },
  { tag: '{{blood_group}}', label: 'Blood Group', category: 'personal', sample: 'O+' },
  { tag: '{{bio}}', label: 'Developer Bio', category: 'personal', sample: 'Platform Founder & Lead Full-Stack Architect' },

  { tag: '{{email}}', label: 'Official Developer Email', category: 'contact', sample: 'tanvir004006@gmail.com' },
  { tag: '{{phone}}', label: 'Developer Phone', category: 'contact', sample: '01987131369' },
  { tag: '{{emergency_contact}}', label: 'Emergency Contact', category: 'contact', sample: '+880 1700-000000' },
  { tag: '{{github_profile}}', label: 'GitHub Profile', category: 'contact', sample: 'https://github.com/tanvirahmmed2' },
  { tag: '{{linkedin_profile}}', label: 'LinkedIn Profile', category: 'contact', sample: 'https://linkedin.com/in/tanvirahmmed4' },

  { tag: '{{company_name}}', label: 'Platform / Company Name', category: 'institution', sample: 'Cricen Platform' },
  { tag: '{{company_logo}}', label: 'Company Logo URL', category: 'institution', sample: '/icon.png' },
  { tag: '{{website_url}}', label: 'Platform URL', category: 'institution', sample: 'https://cricen.com' },
  { tag: '{{signatory_title}}', label: 'Authorized Signatory', category: 'institution', sample: 'Chief Executive Officer' },
];

export const COMPREHENSIVE_CLUB_MEMBER_TAGS: TemplateMergeTag[] = [
  { tag: '{{member_name}}', label: 'Member Full Name', category: 'academic', sample: 'Tanvir Hossain' },
  { tag: '{{club_name}}', label: 'Club / Society Name', category: 'academic', sample: 'Science & Robotics Club' },
  { tag: '{{club_category}}', label: 'Club Category', category: 'academic', sample: 'STEM & Innovation' },
  { tag: '{{club_role}}', label: 'Club Role / Position', category: 'academic', sample: 'Executive Member' },
  { tag: '{{member_id}}', label: 'Club Member ID', category: 'academic', sample: 'CLB-0109' },
  { tag: '{{card_number}}', label: 'Club Card Serial', category: 'academic', sample: 'CLB-2026-0109' },
  { tag: '{{joined_date}}', label: 'Club Joined Date', category: 'academic', sample: '15 Jan 2026' },
  { tag: '{{valid_upto}}', label: 'Valid Upto', category: 'academic', sample: '31 Dec 2027' },
  { tag: '{{registration_no}}', label: 'Student Reg No', category: 'academic', sample: 'REG-2026-904' },
  { tag: '{{roll_no}}', label: 'Roll Number', category: 'academic', sample: '101' },
  { tag: '{{class_name}}', label: 'Class / Grade', category: 'academic', sample: 'Class 10' },
  { tag: '{{section_name}}', label: 'Section', category: 'academic', sample: 'Science-A' },
  { tag: '{{session_name}}', label: 'Academic Session', category: 'academic', sample: '2026-2027' },
  { tag: '{{blood_group}}', label: 'Blood Group', category: 'personal', sample: 'O+' },
  { tag: '{{member_photo}}', label: 'Member Photo', category: 'personal', sample: '/default-avatar.png' },
  { tag: '{{phone}}', label: 'Member Phone', category: 'contact', sample: '+880 1700-112233' },
  { tag: '{{emergency_contact}}', label: 'Emergency Contact', category: 'contact', sample: '+880 1700-000000' },
  { tag: '{{club_logo}}', label: 'Club Logo', category: 'institution', sample: '/school-logo.png' },
  { tag: '{{institution_name}}', label: 'Institution Name', category: 'institution', sample: 'Alpha International Academy' },
  { tag: '{{institution_logo}}', label: 'Institution Logo', category: 'institution', sample: '/school-logo.png' },
  { tag: '{{institution_address}}', label: 'Campus Address', category: 'institution', sample: 'Plot 18, Block B, Main Campus' },
  { tag: '{{signatory_title}}', label: 'Signatory Authority', category: 'institution', sample: 'Club Moderator / Principal' },
  { tag: '{{barcode}}', label: 'Barcode Data', category: 'academic', sample: '*CLB20260109*' },
  { tag: '{{qr_code}}', label: 'QR Code Data', category: 'academic', sample: 'https://alpha.edu/verify/CLB-2026-0109' },
];

export const COMPREHENSIVE_CERTIFICATE_TAGS: TemplateMergeTag[] = [
  { tag: '{{certificate_no}}', label: 'Certificate Serial No', category: 'certificate', sample: 'CERT-2026-0842' },
  { tag: '{{cert_no}}', label: 'Certificate ID Alias', category: 'certificate', sample: 'CERT-2026-0842' },
  { tag: '{{award_title}}', label: 'Award / Distinction Title', category: 'certificate', sample: 'Certificate of Academic Excellence' },
  { tag: '{{certificate_type}}', label: 'Certificate Type', category: 'certificate', sample: 'Academic Excellence' },
  { tag: '{{achievement_description}}', label: 'Achievement Citation', category: 'certificate', sample: 'For securing First Rank with Outstanding Performance and exemplary dedication.' },
  { tag: '{{recipient_name}}', label: 'Recipient Full Name', category: 'certificate', sample: 'Tanvir Hossain' },
  { tag: '{{recipient_designation}}', label: 'Class / Role / Designation', category: 'certificate', sample: 'Class 10 • Science-A' },
  { tag: '{{event_date}}', label: 'Event / Convocation Date', category: 'certificate', sample: '07 Dec 2026' },
  { tag: '{{issue_date}}', label: 'Date of Issue', category: 'certificate', sample: '07 Dec 2026' },
  { tag: '{{school_name}}', label: 'Institution / School Name', category: 'institution', sample: 'Alpha International Academy' },
  { tag: '{{school_address}}', label: 'Campus Address', category: 'institution', sample: 'Plot 18, Block B, Main Campus' },
  ...COMPREHENSIVE_STUDENT_TAGS,
];

export const COMPREHENSIVE_ADMIT_CARD_TAGS: TemplateMergeTag[] = [
  { tag: '{{exam_title}}', label: 'Examination Name', category: 'certificate', sample: 'Annual Term Examination 2026' },
  { tag: '{{circular_title}}', label: 'Admission Circular Title', category: 'certificate', sample: 'Fall 2026 Intake Exam' },
  { tag: '{{exam_roll}}', label: 'Exam / Seat Roll', category: 'certificate', sample: 'EXM-260418' },
  { tag: '{{application_no}}', label: 'Application Serial', category: 'certificate', sample: 'ADM-2026-9921' },
  { tag: '{{applicant_name}}', label: 'Candidate / Applicant Name', category: 'certificate', sample: 'Tanvir Hossain' },
  { tag: '{{exam_date}}', label: 'Exam Date', category: 'certificate', sample: '18 Dec 2026' },
  { tag: '{{exam_time}}', label: 'Exam Time / Shift', category: 'certificate', sample: '10:00 AM - 01:00 PM' },
  { tag: '{{exam_venue}}', label: 'Exam Hall / Venue', category: 'certificate', sample: 'Main Campus Auditorium, Hall B' },
  { tag: '{{candidate_photo}}', label: 'Candidate Photo URL', category: 'personal', sample: '/default-avatar.png' },
  { tag: '{{school_name}}', label: 'Institution Name', category: 'institution', sample: 'Alpha International Academy' },
  { tag: '{{school_address}}', label: 'Campus Address', category: 'institution', sample: 'Plot 18, Block B, Main Campus' },
  ...COMPREHENSIVE_STUDENT_TAGS,
];

export const COMPREHENSIVE_PAYMENT_RECEIPT_TAGS: TemplateMergeTag[] = [
  { tag: '{{receipt_no}}', label: 'Receipt Number', category: 'certificate', sample: 'REC-2026-4109' },
  { tag: '{{payment_date}}', label: 'Payment Date', category: 'certificate', sample: '07 Dec 2026' },
  { tag: '{{fee_month}}', label: 'Fee Cycle / Month', category: 'certificate', sample: 'December 2026' },
  { tag: '{{fee_title}}', label: 'Fee Description', category: 'certificate', sample: 'Monthly Tuition & Lab Fee' },
  { tag: '{{total_amount}}', label: 'Total Assessed Amount', category: 'certificate', sample: '৳ 12,500' },
  { tag: '{{discount}}', label: 'Discount Applied', category: 'certificate', sample: '৳ 1,500' },
  { tag: '{{paid_amount}}', label: 'Net Paid Amount', category: 'certificate', sample: '৳ 11,000' },
  { tag: '{{due_balance}}', label: 'Remaining Due', category: 'certificate', sample: '৳ 0' },
  { tag: '{{payment_method}}', label: 'Payment Method / Gateway', category: 'certificate', sample: 'PayStation / Counter' },
  { tag: '{{transaction_id}}', label: 'Transaction Reference', category: 'certificate', sample: 'PS-2026-99812' },
  { tag: '{{school_name}}', label: 'Institution Name', category: 'institution', sample: 'Alpha International Academy' },
  { tag: '{{school_address}}', label: 'Campus Address', category: 'institution', sample: 'Plot 18, Block B, Main Campus' },
  ...COMPREHENSIVE_STUDENT_TAGS,
];

export const COMPREHENSIVE_LEARNER_TAGS: TemplateMergeTag[] = [
  { tag: '{{learner_name}}', label: 'Learner Full Name', category: 'academic', sample: 'Aarav Rahman' },
  { tag: '{{enrollment_uid}}', label: 'Learner ID / UID', category: 'academic', sample: 'LRN-2026-0041' },
  { tag: '{{enrollment_code}}', label: 'Enrollment Code', category: 'academic', sample: 'ENR-88412' },
  { tag: '{{course_title}}', label: 'Enrolled Course', category: 'academic', sample: 'Full-Stack Web Engineering' },
  { tag: '{{course_level}}', label: 'Course Level', category: 'academic', sample: 'Intermediate' },
  { tag: '{{card_number}}', label: 'Learner Card Serial', category: 'academic', sample: 'LC-2026-0041' },
  { tag: '{{issue_date}}', label: 'Date of Issue', category: 'academic', sample: '01 Jan 2026' },
  { tag: '{{valid_upto}}', label: 'Valid Upto Date', category: 'academic', sample: '31 Dec 2027' },
  { tag: '{{learner_photo}}', label: 'Learner Portrait Photo', category: 'personal', sample: '/default-avatar.png' },
  { tag: '{{email}}', label: 'Learner Email', category: 'contact', sample: 'learner@alpha.edu' },
  { tag: '{{phone}}', label: 'Learner Phone', category: 'contact', sample: '+880 1700-112233' },
  { tag: '{{barcode}}', label: 'Barcode Data', category: 'academic', sample: '*LRN20260041*' },
  { tag: '{{qr_code}}', label: 'Verification QR Code', category: 'academic', sample: 'https://alpha.edu/verify/LC-2026-0041' },
  { tag: '{{institution_name}}', label: 'Institution Name', category: 'institution', sample: 'Alpha International Academy' },
  { tag: '{{institution_logo}}', label: 'Institution Logo', category: 'institution', sample: '/school-logo.png' },
  { tag: '{{institution_address}}', label: 'Campus Address', category: 'institution', sample: 'Plot 18, Block B, Main Campus' },
  { tag: '{{website_url}}', label: 'Portal Website URL', category: 'institution', sample: 'https://alpha.edu' },
  { tag: '{{signatory_title}}', label: 'Signatory Authority', category: 'institution', sample: 'Course Director' },
];

export function getDefaultMergeTagsForTask(taskKey?: string | null): TemplateMergeTag[] {
  const k = String(taskKey || '').toLowerCase();
  if (k.includes('developer')) return COMPREHENSIVE_DEVELOPER_TAGS;
  if (k.includes('teacher')) return COMPREHENSIVE_TEACHER_TAGS;
  if (k.includes('officer')) return COMPREHENSIVE_OFFICER_TAGS;
  if (k.includes('learner')) return COMPREHENSIVE_LEARNER_TAGS;
  if (k.includes('club')) return COMPREHENSIVE_CLUB_MEMBER_TAGS;
  if (k.includes('tc')) return COMPREHENSIVE_TC_TAGS;
  if (k.includes('testimonial')) return COMPREHENSIVE_TESTIMONIAL_TAGS;
  if (k.includes('certificate')) return COMPREHENSIVE_CERTIFICATE_TAGS;
  if (k.includes('admit')) return COMPREHENSIVE_ADMIT_CARD_TAGS;
  if (k.includes('receipt')) return COMPREHENSIVE_PAYMENT_RECEIPT_TAGS;
  return COMPREHENSIVE_STUDENT_TAGS;
}

export const COMPREHENSIVE_TC_TAGS: TemplateMergeTag[] = [
  { tag: '{{tc_number}}', label: 'TC Serial Number', category: 'certificate', sample: 'TC-2026-0089' },
  { tag: '{{issue_date}}', label: 'Date of Issue', category: 'certificate', sample: '18 Oct 2026' },
  { tag: '{{leaving_date}}', label: 'Leaving Date', category: 'certificate', sample: '18 Oct 2026' },
  { tag: '{{last_class_passed}}', label: 'Last Class Passed', category: 'certificate', sample: 'Class 9 (GPA 5.00)' },
  { tag: '{{promoted_class}}', label: 'Promoted To Class', category: 'certificate', sample: 'Class 10' },
  { tag: '{{reason_for_leaving}}', label: 'Reason for Leaving', category: 'certificate', sample: 'Parents Relocation' },
  { tag: '{{destination_school}}', label: 'Destination School', category: 'certificate', sample: 'Metropolitan High' },
  { tag: '{{dues_status}}', label: 'Tuition Dues Status', category: 'certificate', sample: 'All Dues Cleared' },
  { tag: '{{conduct}}', label: 'General Conduct', category: 'certificate', sample: 'Exemplary' },

  ...COMPREHENSIVE_STUDENT_TAGS,
];

export const COMPREHENSIVE_TESTIMONIAL_TAGS: TemplateMergeTag[] = [
  { tag: '{{testimonial_no}}', label: 'Testimonial Number', category: 'certificate', sample: 'TM-2026-1044' },
  { tag: '{{issue_date}}', label: 'Date of Issue', category: 'certificate', sample: '18 Oct 2026' },
  { tag: '{{examination_name}}', label: 'Examination Name', category: 'certificate', sample: 'Secondary School Certificate (SSC)' },
  { tag: '{{passing_year}}', label: 'Passing Year', category: 'certificate', sample: '2026' },
  { tag: '{{gpa}}', label: 'GPA Score Obtained', category: 'certificate', sample: '5.00' },
  { tag: '{{academic_character}}', label: 'Moral Character', category: 'certificate', sample: 'Excellent' },
  { tag: '{{conduct}}', label: 'Conduct & Behavior', category: 'certificate', sample: 'Satisfactory' },

  ...COMPREHENSIVE_STUDENT_TAGS,
];

export const DATA_CATEGORIES: DataCategory[] = [
  { id: 'all', label: 'All Fields' },
  { id: 'certificate', label: 'Certificate Data' },
  { id: 'academic', label: 'Academic & ID' },
  { id: 'personal', label: 'Personal' },
  { id: 'guardian', label: 'Parents & Guardians' },
  { id: 'contact', label: 'Contact' },
  { id: 'address', label: 'Address' },
  { id: 'institution', label: 'Institution' },
];
