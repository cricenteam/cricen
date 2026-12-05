import { queryDb } from '../database/db';
import { normalizePuckData, PuckDataShape } from '../themes/types';
import { TaskTemplateConfig } from './templateTables';

export function hasValidPuckContent(raw: any): boolean {
    const parsed = normalizePuckData(raw);
    return Array.isArray(parsed.content) && parsed.content.length > 0;
}

export function generateStarterDocumentPuckData(taskKey: string, side: 'front' | 'back' = 'front'): PuckDataShape {
    const cleanKey = String(taskKey || '').toLowerCase();

    if (side === 'back' || cleanKey.includes('back')) {
        return {
            root: { props: { bgColor: '#ffffff', borderColor: '#cbd5e1', borderWidth: 1, borderRadius: 12 } },
            content: [
                {
                    type: 'DocTermsAndBackBlock',
                    props: {
                        id: 'doc-back-1',
                        headerTitle: 'Terms & Identity Information',
                        headerBg: '#1e40af',
                        headerTextColor: '#ffffff',
                        rulesText: 'This card is non-transferable and remains institutional property.\nIf found, please return to the campus administrative office immediately.\nScan QR or visit the verification portal to authenticate identity.',
                        fieldsText: 'Phone|{{phone}}\nEmergency|{{emergency_contact}}\nAddress|{{present_address}}\nIssue Date|{{issue_date}}\nValid Upto|{{valid_upto}}',
                        showQrBox: true,
                        qrValue: '{{qr_code}}',
                        signatureLabel: '{{signatory_title}}',
                    },
                },
            ],
            zones: {},
        };
    }

    if (cleanKey.includes('student_id') || cleanKey.includes('student-id')) {
        return {
            root: { props: { bgColor: '#ffffff', borderColor: '#cbd5e1', borderWidth: 1, borderRadius: 14 } },
            content: [
                {
                    type: 'DocHeaderBlock',
                    props: {
                        id: 'id-hdr-1',
                        title: '{{school_name}}',
                        subtitle: '{{institution_address}}',
                        badgeText: 'Student Identity Card',
                        bgColor: '#1e40af',
                        accentColor: '#0ea5e9',
                        textColor: '#ffffff',
                        logoUrl: '{{institution_logo}}',
                        alignment: 'center',
                        showCurvedWave: true,
                    },
                },
                {
                    type: 'DocIdentityProfileBlock',
                    props: {
                        id: 'id-prof-1',
                        photoUrl: '{{student_photo}}',
                        fullName: '{{student_name}}',
                        roleOrClass: '{{class_name}} ({{section_name}})',
                        accentColor: '#1e40af',
                        fieldsText: 'Reg No|{{registration_no}}\nRoll No|{{roll_no}}\nFather|{{father_name}}\nMother|{{mother_name}}\nBlood Group|{{blood_group}}\nCard ID|{{card_number}}',
                    },
                },
            ],
            zones: {},
        };
    }

    if (cleanKey.includes('teacher_id') || cleanKey.includes('teacher-id')) {
        return {
            root: { props: { bgColor: '#ffffff', borderColor: '#cbd5e1', borderWidth: 1, borderRadius: 14 } },
            content: [
                {
                    type: 'DocHeaderBlock',
                    props: {
                        id: 'tid-hdr-1',
                        title: '{{school_name}}',
                        subtitle: '{{institution_address}}',
                        badgeText: 'Faculty Identity Card',
                        bgColor: '#0f172a',
                        accentColor: '#0284c7',
                        textColor: '#ffffff',
                        logoUrl: '{{institution_logo}}',
                        alignment: 'center',
                        showCurvedWave: true,
                    },
                },
                {
                    type: 'DocIdentityProfileBlock',
                    props: {
                        id: 'tid-prof-1',
                        photoUrl: '{{teacher_photo}}',
                        fullName: '{{teacher_name}}',
                        roleOrClass: '{{designation}}',
                        accentColor: '#0f172a',
                        fieldsText: 'Department|{{department}}\nFaculty ID|{{employee_id}}\nPhone|{{phone}}\nBlood Group|{{blood_group}}\nJoined|{{joining_date}}',
                    },
                },
            ],
            zones: {},
        };
    }

    if (cleanKey.includes('officer_id') || cleanKey.includes('officer-id')) {
        return {
            root: { props: { bgColor: '#ffffff', borderColor: '#cbd5e1', borderWidth: 1, borderRadius: 14 } },
            content: [
                {
                    type: 'DocHeaderBlock',
                    props: {
                        id: 'oid-hdr-1',
                        title: '{{school_name}}',
                        subtitle: '{{institution_address}}',
                        badgeText: 'Administrative Officer ID',
                        bgColor: '#065f46',
                        accentColor: '#10b981',
                        textColor: '#ffffff',
                        logoUrl: '{{institution_logo}}',
                        alignment: 'center',
                        showCurvedWave: true,
                    },
                },
                {
                    type: 'DocIdentityProfileBlock',
                    props: {
                        id: 'oid-prof-1',
                        photoUrl: '{{officer_photo}}',
                        fullName: '{{officer_name}}',
                        roleOrClass: '{{designation}}',
                        accentColor: '#065f46',
                        fieldsText: 'Department|{{department}}\nOfficer ID|{{employee_id}}\nEmail|{{email}}\nPhone|{{phone}}\nBlood Group|{{blood_group}}',
                    },
                },
            ],
            zones: {},
        };
    }

    if (cleanKey.includes('tc')) {
        return {
            root: { props: { bgColor: '#ffffff', borderColor: '#1e3a8a', borderWidth: 4, borderRadius: 4 } },
            content: [
                {
                    type: 'DocHeaderBlock',
                    props: {
                        id: 'tc-hdr-1',
                        title: '{{school_name}}',
                        subtitle: '{{school_address}}',
                        badgeText: 'Transfer Certificate (TC)',
                        bgColor: '#1e3a8a',
                        accentColor: '#d97706',
                        textColor: '#ffffff',
                        logoUrl: '{{institution_logo}}',
                        alignment: 'center',
                        showCurvedWave: false,
                    },
                },
                {
                    type: 'DocCertificateBodyBlock',
                    props: {
                        id: 'tc-body-1',
                        serialLabel: 'TC Serial No',
                        serialValue: '{{tc_serial}}',
                        issueDateValue: '{{issue_date}}',
                        recipientIntro: 'This is to certify that',
                        recipientName: '{{student_name}}',
                        bodyParagraph:
                            'Son/Daughter of {{father_name}} and {{mother_name}}, bearing Registration No. {{registration_no}}, was a bonafide student admitted on {{admission_date}}. The student left on {{leaving_date}} after passing {{last_class_passed}} ({{promoted_class}}). Conduct and moral character were {{conduct}}. Dues status: {{dues_cleared}}.',
                        highlightColor: '#1e3a8a',
                    },
                },
                {
                    type: 'DocDetailsTableBlock',
                    props: {
                        id: 'tc-tbl-1',
                        title: 'Academic Departure Particulars',
                        rowsText: 'Destination Institution|{{destination_school}}\nReason for Leaving|{{reason_for_leaving}}\nAdmission Date|{{admission_date}}\nLeaving Date|{{leaving_date}}',
                    },
                },
                {
                    type: 'DocSignatureRowBlock',
                    props: {
                        id: 'tc-sig-1',
                        leftLabel: 'Office Registrar',
                        rightLabel: 'Principal / Headmaster',
                        showStamp: true,
                        showQr: true,
                        qrValue: '{{tc_serial}}',
                    },
                },
            ],
            zones: {},
        };
    }

    if (cleanKey.includes('testimonial')) {
        return {
            root: { props: { bgColor: '#fffdf7', borderColor: '#b45309', borderWidth: 6, borderRadius: 4 } },
            content: [
                {
                    type: 'DocHeaderBlock',
                    props: {
                        id: 'tm-hdr-1',
                        title: '{{school_name}}',
                        subtitle: '{{school_address}}',
                        badgeText: 'Official Character & Academic Testimonial',
                        bgColor: '#78350f',
                        accentColor: '#f59e0b',
                        textColor: '#ffffff',
                        logoUrl: '{{institution_logo}}',
                        alignment: 'center',
                        showCurvedWave: false,
                    },
                },
                {
                    type: 'DocCertificateBodyBlock',
                    props: {
                        id: 'tm-body-1',
                        serialLabel: 'Ref No',
                        serialValue: '{{testimonial_no}}',
                        issueDateValue: '{{issue_date}}',
                        recipientIntro: 'To Whom It May Concern',
                        recipientName: '{{student_name}}',
                        bodyParagraph:
                            'Son/Daughter of {{father_name}} and {{mother_name}}, Registration No. {{registration_no}}, Session {{session_name}}, successfully appeared in the {{examination_name}} ({{passing_year}}) and secured GPA {{gpa}}. During tenure at this institution, conduct was {{conduct}}.',
                        highlightColor: '#92400e',
                    },
                },
                {
                    type: 'DocSignatureRowBlock',
                    props: {
                        id: 'tm-sig-1',
                        leftLabel: 'Prepared By',
                        rightLabel: 'Principal / Head of Institution',
                        showStamp: true,
                        showQr: true,
                        qrValue: '{{testimonial_no}}',
                    },
                },
            ],
            zones: {},
        };
    }

    if (cleanKey.includes('certificate')) {
        return {
            root: { props: { bgColor: '#fffef9', borderColor: '#d97706', borderWidth: 8, borderRadius: 6 } },
            content: [
                {
                    type: 'DocHeaderBlock',
                    props: {
                        id: 'cert-hdr-1',
                        title: '{{school_name}}',
                        subtitle: 'Academic Honors & Achievement Recognition',
                        badgeText: '{{award_title}}',
                        bgColor: '#0f172a',
                        accentColor: '#f59e0b',
                        textColor: '#ffffff',
                        logoUrl: '{{institution_logo}}',
                        alignment: 'center',
                        showCurvedWave: false,
                    },
                },
                {
                    type: 'DocCertificateBodyBlock',
                    props: {
                        id: 'cert-body-1',
                        serialLabel: 'Certificate ID',
                        serialValue: '{{certificate_no}}',
                        issueDateValue: '{{event_date}}',
                        recipientIntro: 'This Certificate is Proudly Presented To',
                        recipientName: '{{recipient_name}}',
                        bodyParagraph: '{{achievement_description}}',
                        highlightColor: '#b45309',
                    },
                },
                {
                    type: 'DocSignatureRowBlock',
                    props: {
                        id: 'cert-sig-1',
                        leftLabel: 'Academic Coordinator',
                        rightLabel: 'Principal / Director',
                        showStamp: true,
                        showQr: false,
                        qrValue: '{{certificate_no}}',
                    },
                },
            ],
            zones: {},
        };
    }

    if (cleanKey.includes('receipt')) {
        return {
            root: { props: { bgColor: '#ffffff', borderColor: '#cbd5e1', borderWidth: 1, borderRadius: 8 } },
            content: [
                {
                    type: 'DocHeaderBlock',
                    props: {
                        id: 'rec-hdr-1',
                        title: '{{school_name}}',
                        subtitle: 'Official Tuition & Fee Payment Voucher',
                        badgeText: 'Payment Receipt • {{receipt_no}}',
                        bgColor: '#047857',
                        accentColor: '#10b981',
                        textColor: '#ffffff',
                        logoUrl: '{{institution_logo}}',
                        alignment: 'left',
                        showCurvedWave: false,
                    },
                },
                {
                    type: 'DocDetailsTableBlock',
                    props: {
                        id: 'rec-tbl-1',
                        title: 'Student & Payment Ledger',
                        rowsText:
                            'Receipt No|{{receipt_no}}\nPayment Date|{{payment_date}}\nStudent Name|{{student_name}}\nRegistration No|{{registration_no}}\nClass / Section|{{class_name}}\nFee Period|{{fee_month}}\nTotal Billed|{{total_amount}}\nDiscount / Waiver|{{discount}}\nAmount Paid|{{paid_amount}}\nDue Balance|{{due_balance}}\nPayment Method|{{payment_method}}',
                    },
                },
                {
                    type: 'DocSignatureRowBlock',
                    props: {
                        id: 'rec-sig-1',
                        leftLabel: 'Accounts Officer',
                        rightLabel: 'Authorized Signature',
                        showStamp: false,
                        showQr: true,
                        qrValue: '{{receipt_no}}',
                    },
                },
            ],
            zones: {},
        };
    }

    if (cleanKey.includes('admit')) {
        return {
            root: { props: { bgColor: '#ffffff', borderColor: '#cbd5e1', borderWidth: 2, borderRadius: 8 } },
            content: [
                {
                    type: 'DocHeaderBlock',
                    props: {
                        id: 'adm-hdr-1',
                        title: '{{school_name}}',
                        subtitle: '{{circular_title}}',
                        badgeText: 'Official Admit Card / Hall Ticket',
                        bgColor: '#1e3a8a',
                        accentColor: '#0ea5e9',
                        textColor: '#ffffff',
                        logoUrl: '{{institution_logo}}',
                        alignment: 'center',
                        showCurvedWave: false,
                    },
                },
                {
                    type: 'DocIdentityProfileBlock',
                    props: {
                        id: 'adm-prof-1',
                        photoUrl: '{{candidate_photo}}',
                        fullName: '{{applicant_name}}',
                        roleOrClass: '{{class_name}} • {{session_name}}',
                        accentColor: '#1e3a8a',
                        fieldsText: 'Exam Roll|{{exam_roll}}\nApplication No|{{application_no}}\nFather|{{father_name}}\nMother|{{mother_name}}\nExam Date|{{exam_date}}\nExam Time|{{exam_time}}\nVenue|{{exam_venue}}',
                    },
                },
                {
                    type: 'DocSignatureRowBlock',
                    props: {
                        id: 'adm-sig-1',
                        leftLabel: 'Candidate Signature',
                        rightLabel: 'Controller of Examinations',
                        showStamp: true,
                        showQr: true,
                        qrValue: '{{application_no}}',
                    },
                },
            ],
            zones: {},
        };
    }

    // Poster starter
    return {
        root: { props: { bgColor: '#0f172a', borderColor: '#334155', borderWidth: 0, borderRadius: 16 } },
        content: [
            {
                type: 'DocPosterHeroBlock',
                props: {
                    id: 'poster-1',
                    institutionName: '{{school_name}}',
                    badge: 'Official Campus Announcement',
                    headline: '{{headline}}',
                    subheadline: '{{subheadline}}',
                    eventDate: '{{event_date}}',
                    venue: '{{venue}}',
                    contactInfo: '{{contact_info}}',
                    ctaText: '{{call_to_action}}',
                    websiteUrl: '{{website_url}}',
                    bgGradientStart: '#0f172a',
                    bgGradientEnd: '#1e40af',
                    accentColor: '#f59e0b',
                    textColor: '#ffffff',
                    alignment: 'center',
                },
            },
        ],
        zones: {},
    };
}

export async function extractDocumentTemplateForWebsite(params: {
    websiteId: number;
    task: TaskTemplateConfig;
    systemTemplateId: number;
    staffId?: number | null;
    customName?: string;
    setDefault?: boolean;
}) {
    const sysRes = await queryDb(
        `SELECT * FROM ${params.task.systemTable} WHERE id = $1 LIMIT 1`,
        [params.systemTemplateId]
    );
    if (!sysRes.rows.length) {
        throw new Error('System document template not found');
    }
    const sys = sysRes.rows[0];
    let finalName = (params.customName || `${sys.name} (Custom)`).trim();

    const dup = await queryDb(
        `SELECT id FROM ${params.task.websiteTable} WHERE website_id = $1 AND name = $2 LIMIT 1`,
        [params.websiteId, finalName]
    );
    if (dup.rows.length > 0) {
        finalName = `${finalName} #${Date.now().toString(36).slice(-3)}`;
    }

    if (params.setDefault) {
        await queryDb(`UPDATE ${params.task.websiteTable} SET is_default = FALSE WHERE website_id = $1`, [params.websiteId]);
    }

    const puckFront = hasValidPuckContent(sys.puck_data)
        ? normalizePuckData(sys.puck_data)
        : generateStarterDocumentPuckData(params.task.key, 'front');
    const puckBack = params.task.supportsBackSide
        ? (hasValidPuckContent(sys.puck_back_data)
            ? normalizePuckData(sys.puck_back_data)
            : generateStarterDocumentPuckData(params.task.key, 'back'))
        : { root: { props: {} }, content: [], zones: {} };

    const ins = await queryDb(
        `INSERT INTO ${params.task.websiteTable} (
            website_id, system_template_id, name, description,
            is_active, is_default,
            dimension_width, dimension_height, dimension_unit,
            custom_puck_data, custom_puck_back_data,
            custom_fabric_data, custom_fabric_back_data,
            custom_html, custom_html_back, custom_css,
            created_by_staff_id
        ) VALUES ($1,$2,$3,$4,TRUE,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
        RETURNING *`,
        [
            params.websiteId,
            sys.id,
            finalName,
            sys.description || '',
            Boolean(params.setDefault),
            sys.dimension_width || params.task.defaultWidth,
            sys.dimension_height || params.task.defaultHeight,
            sys.dimension_unit || params.task.defaultUnit || 'mm',
            JSON.stringify(puckFront),
            JSON.stringify(puckBack),
            JSON.stringify(sys.fabric_data || {}),
            JSON.stringify(sys.fabric_back_data || {}),
            sys.html_content || '',
            sys.html_back_content || '',
            sys.css_content || '',
            params.staffId || null,
        ]
    );
    return ins.rows[0];
}
