import { normalizePuckData, PuckDataShape } from '../themes/types';
import { generateStarterIdCardPuckData, isIdCardTaskKey } from './idCardPuckStarter';
import { isLayeredCanvasData } from './layeredCanvas';

const REMOVED_LEGACY_BLOCK_TYPES = new Set([
    'IdShapeBox',
    'IdFlexRowBlock',
    'IdGridRowBlock',
    'DocHeaderBlock',
    'DocIdentityProfileBlock',
    'DocCertificateBodyBlock',
    'DocSignatureRowBlock',
    'DocTermsAndBackBlock',
    'DocPosterHeroBlock',
    'DocFlexContainer',
    'DocGridContainer',
    'DocBoxCardBlock',
    'DocSectionContainer',
    'DocTwoColumnRow',
]);

export function hasValidPuckContent(raw: any): boolean {
    if (isLayeredCanvasData(raw)) return true;
    const parsed = normalizePuckData(raw);
    if (!Array.isArray(parsed.content) || parsed.content.length === 0) return false;
    return !parsed.content.some((item: any) => REMOVED_LEGACY_BLOCK_TYPES.has(String(item?.type || '')));
}

export function generateStarterDocumentPuckData(taskKey: string, side: 'front' | 'back' = 'front'): PuckDataShape {
    const cleanKey = String(taskKey || '').toLowerCase();

    if (isIdCardTaskKey(cleanKey)) {
        return generateStarterIdCardPuckData(cleanKey, side);
    }

    if (side === 'back' || cleanKey.includes('back')) {
        return {
            root: { props: { bgColor: '#ffffff', borderColor: '#cbd5e1', borderWidth: 1, borderRadius: 12 } },
            content: [
                {
                    type: 'DocSectionBox',
                    props: {
                        id: 'doc-back-hdr',
                        layoutDirection: 'flex flex-col',
                        justifyContent: 'justify-center',
                        alignItems: 'items-center',
                        paddingClass: 'p-6',
                        bgColor: '#1e40af',
                        textColor: '#ffffff',
                        content: [
                            {
                                type: 'DocHeadingBlock',
                                props: {
                                    id: 'doc-back-title',
                                    fieldTag: '_custom',
                                    text: 'Terms & Identity Information',
                                    fontSize: '20px',
                                    fontWeight: '800',
                                    fontFamily: 'Inter, system-ui, sans-serif',
                                    color: '#ffffff',
                                    align: 'center',
                                    underlineColor: '',
                                },
                            },
                        ],
                    },
                },
                {
                    type: 'DocSectionBox',
                    props: {
                        id: 'doc-back-body',
                        layoutDirection: 'flex flex-col',
                        justifyContent: 'justify-start',
                        alignItems: 'items-stretch',
                        gapCss: '14px',
                        paddingClass: 'p-8',
                        flexGrowPage: true,
                        content: [
                            {
                                type: 'DocTextBlock',
                                props: {
                                    id: 'doc-back-rules',
                                    fieldTag: '_custom',
                                    text: 'This document/card is non-transferable and remains institutional property.\nIf found, please return to the campus administrative office immediately.\nScan QR or visit the verification portal to authenticate identity.',
                                    fontSize: '13px',
                                    fontWeight: '500',
                                    color: '#334155',
                                    align: 'left',
                                    lineHeight: '1.7',
                                },
                            },
                            {
                                type: 'DocDetailsTableBlock',
                                props: {
                                    id: 'doc-back-tbl',
                                    title: 'Holder Details',
                                    rowsText: 'Phone|{{phone}}\nEmergency|{{emergency_contact}}\nAddress|{{present_address}}\nIssue Date|{{issue_date}}\nValid Upto|{{valid_upto}}',
                                    paddingCss: '8px 0px',
                                },
                            },
                        ],
                    },
                },
                {
                    type: 'DocColumnsBlock',
                    props: {
                        id: 'doc-back-ftr',
                        columns: 2,
                        templateColumns: '1fr 1fr',
                        gapCss: '20px',
                        rowAlignItems: 'end',
                        paddingClass: 'p-8',
                        col_0: [
                            {
                                type: 'DocQrVerifyBlock',
                                props: {
                                    id: 'doc-back-qr',
                                    value: '{{qr_code}}',
                                    caption: 'Verify',
                                    sizePx: 68,
                                    fgColor: '#1e40af',
                                    align: 'left',
                                },
                            },
                        ],
                        col_1: [
                            {
                                type: 'DocSignatureBlock',
                                props: {
                                    id: 'doc-back-sig',
                                    title: '{{signatory_title}}',
                                    lineWidth: '170px',
                                    align: 'right',
                                },
                            },
                        ],
                    },
                },
            ],
            zones: {},
        };
    }

    if (cleanKey.includes('tc')) {
        return {
            root: { props: { bgColor: '#ffffff', borderColor: '#1e3a8a', borderWidth: 6, borderRadius: 4 } },
            content: [
                {
                    type: 'DocSectionBox',
                    props: {
                        id: 'tc-hdr',
                        layoutDirection: 'flex flex-col',
                        justifyContent: 'justify-center',
                        alignItems: 'items-center',
                        gapCss: '6px',
                        paddingClass: 'p-6',
                        bgColor: '#1e3a8a',
                        textColor: '#ffffff',
                        content: [
                            {
                                type: 'DocImageBlock',
                                props: {
                                    id: 'tc-logo',
                                    imageUrl: '{{institution_logo}}',
                                    widthPx: '60px',
                                    heightPx: '60px',
                                    borderRadius: '10px',
                                    borderColor: '#d97706',
                                    borderWidth: 2,
                                    align: 'center',
                                },
                            },
                            {
                                type: 'DocHeadingBlock',
                                props: {
                                    id: 'tc-school',
                                    fieldTag: '{{school_name}}',
                                    text: '{{school_name}}',
                                    fontSize: '23px',
                                    fontWeight: '800',
                                    fontFamily: 'Georgia, serif',
                                    color: '#ffffff',
                                    align: 'center',
                                    underlineColor: '',
                                },
                            },
                            {
                                type: 'DocTextBlock',
                                props: {
                                    id: 'tc-addr',
                                    fieldTag: '{{school_address}}',
                                    text: '{{school_address}}',
                                    fontSize: '11.5px',
                                    color: '#dbeafe',
                                    align: 'center',
                                },
                            },
                            {
                                type: 'DocBadgeTagBlock',
                                props: {
                                    id: 'tc-badge',
                                    label: 'Transfer Certificate (TC)',
                                    bgColor: '#d97706',
                                    textColor: '#0f172a',
                                    fontSize: '11px',
                                    align: 'center',
                                },
                            },
                        ],
                    },
                },
                {
                    type: 'DocColumnsBlock',
                    props: {
                        id: 'tc-meta',
                        columns: 2,
                        templateColumns: '1fr 1fr',
                        paddingClass: 'py-4 px-8',
                        col_0: [
                            {
                                type: 'DocKeyValueRowBlock',
                                props: {
                                    id: 'tc-serial',
                                    label: 'TC Serial No',
                                    fieldTag: '{{tc_serial}}',
                                    value: '{{tc_serial}}',
                                    align: 'left',
                                },
                            },
                        ],
                        col_1: [
                            {
                                type: 'DocKeyValueRowBlock',
                                props: {
                                    id: 'tc-date',
                                    label: 'Issued Date',
                                    fieldTag: '{{issue_date}}',
                                    value: '{{issue_date}}',
                                    align: 'right',
                                },
                            },
                        ],
                    },
                },
                {
                    type: 'DocCardFrameBlock',
                    props: {
                        id: 'tc-body-card',
                        bgColor: '#f8fafc',
                        borderColor: '#cbd5e1',
                        borderWidthClass: 'border',
                        borderRadiusClass: 'rounded-xl',
                        paddingClass: 'p-6',
                        marginClass: 'mx-8 my-2',
                        gapCss: '10px',
                        flexGrowPage: true,
                        content: [
                            {
                                type: 'DocTextBlock',
                                props: {
                                    id: 'tc-intro',
                                    fieldTag: '_custom',
                                    text: 'THIS IS TO CERTIFY THAT',
                                    fontSize: '11px',
                                    fontWeight: '700',
                                    color: '#64748b',
                                    align: 'center',
                                },
                            },
                            {
                                type: 'DocHeadingBlock',
                                props: {
                                    id: 'tc-student',
                                    fieldTag: '{{student_name}}',
                                    text: '{{student_name}}',
                                    fontSize: '26px',
                                    fontWeight: '800',
                                    fontFamily: 'Georgia, serif',
                                    color: '#1e3a8a',
                                    align: 'center',
                                    underlineColor: '#1e3a8a',
                                },
                            },
                            {
                                type: 'DocTextBlock',
                                props: {
                                    id: 'tc-para',
                                    fieldTag: '_custom',
                                    text: 'Son/Daughter of {{father_name}} and {{mother_name}}, bearing Registration No. {{registration_no}}, was a bonafide student admitted on {{admission_date}}. The student left on {{leaving_date}} after passing {{last_class_passed}} ({{promoted_class}}). Conduct and moral character were {{conduct}}. Dues status: {{dues_cleared}}.',
                                    fontSize: '13.5px',
                                    color: '#1e293b',
                                    align: 'justify',
                                    lineHeight: '1.75',
                                },
                            },
                            {
                                type: 'DocDetailsTableBlock',
                                props: {
                                    id: 'tc-tbl-1',
                                    title: 'Academic Departure Particulars',
                                    rowsText:
                                        'Destination Institution|{{destination_school}}\nReason for Leaving|{{reason_for_leaving}}\nAdmission Date|{{admission_date}}\nLeaving Date|{{leaving_date}}',
                                    paddingCss: '10px 0px 0px',
                                },
                            },
                        ],
                    },
                },
                {
                    type: 'DocColumnsBlock',
                    props: {
                        id: 'tc-sigs',
                        columns: 4,
                        templateColumns: 'auto auto 1fr 1fr',
                        gapCss: '16px',
                        rowAlignItems: 'end',
                        paddingClass: 'p-8',
                        col_0: [
                            {
                                type: 'DocQrVerifyBlock',
                                props: { id: 'tc-qr', value: '{{tc_serial}}', caption: 'Ref: {{tc_serial}}', sizePx: 56, fgColor: '#1e3a8a', align: 'left' },
                            },
                        ],
                        col_1: [
                            {
                                type: 'DocSealStampBlock',
                                props: { id: 'tc-seal', topText: 'OFFICIAL', bottomText: 'SEAL', sizePx: 74, color: '#1e3a8a', align: 'center' },
                            },
                        ],
                        col_2: [
                            {
                                type: 'DocSignatureBlock',
                                props: { id: 'tc-sig-reg', title: 'Office Registrar', lineWidth: '140px', align: 'center' },
                            },
                        ],
                        col_3: [
                            {
                                type: 'DocSignatureBlock',
                                props: { id: 'tc-sig-prin', title: 'Principal / Headmaster', lineWidth: '155px', align: 'right' },
                            },
                        ],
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
                    type: 'DocSectionBox',
                    props: {
                        id: 'tm-hdr',
                        layoutDirection: 'flex flex-col',
                        justifyContent: 'justify-center',
                        alignItems: 'items-center',
                        gapCss: '6px',
                        paddingClass: 'p-6',
                        bgColor: '#78350f',
                        textColor: '#ffffff',
                        content: [
                            {
                                type: 'DocImageBlock',
                                props: { id: 'tm-logo', imageUrl: '{{institution_logo}}', widthPx: '60px', heightPx: '60px', borderRadius: '10px', borderColor: '#f59e0b', borderWidth: 2, align: 'center' },
                            },
                            {
                                type: 'DocHeadingBlock',
                                props: { id: 'tm-school', fieldTag: '{{school_name}}', text: '{{school_name}}', fontSize: '23px', fontWeight: '800', fontFamily: 'Georgia, serif', color: '#ffffff', align: 'center', underlineColor: '' },
                            },
                            {
                                type: 'DocTextBlock',
                                props: { id: 'tm-addr', fieldTag: '{{school_address}}', text: '{{school_address}}', fontSize: '11.5px', color: '#fef3c7', align: 'center' },
                            },
                            {
                                type: 'DocBadgeTagBlock',
                                props: { id: 'tm-badge', label: 'Official Character & Academic Testimonial', bgColor: '#f59e0b', textColor: '#0f172a', fontSize: '11px', align: 'center' },
                            },
                        ],
                    },
                },
                {
                    type: 'DocColumnsBlock',
                    props: {
                        id: 'tm-meta',
                        columns: 2,
                        templateColumns: '1fr 1fr',
                        paddingClass: 'py-4 px-8',
                        col_0: [
                            { type: 'DocKeyValueRowBlock', props: { id: 'tm-ref', label: 'Ref No', fieldTag: '{{testimonial_no}}', value: '{{testimonial_no}}', align: 'left' } },
                        ],
                        col_1: [
                            { type: 'DocKeyValueRowBlock', props: { id: 'tm-date', label: 'Issue Date', fieldTag: '{{issue_date}}', value: '{{issue_date}}', align: 'right' } },
                        ],
                    },
                },
                {
                    type: 'DocCardFrameBlock',
                    props: {
                        id: 'tm-body-card',
                        bgColor: '#fffbeb',
                        borderColor: '#f59e0b',
                        borderWidthClass: 'border',
                        borderRadiusClass: 'rounded-xl',
                        paddingClass: 'p-8',
                        marginClass: 'mx-8 my-2',
                        gapCss: '14px',
                        flexGrowPage: true,
                        content: [
                            { type: 'DocTextBlock', props: { id: 'tm-intro', fieldTag: '_custom', text: 'TO WHOM IT MAY CONCERN', fontSize: '11.5px', fontWeight: '700', color: '#92400e', align: 'center' } },
                            { type: 'DocHeadingBlock', props: { id: 'tm-student', fieldTag: '{{student_name}}', text: '{{student_name}}', fontSize: '28px', fontWeight: '800', fontFamily: 'Georgia, serif', color: '#92400e', align: 'center', underlineColor: '#b45309' } },
                            {
                                type: 'DocTextBlock',
                                props: {
                                    id: 'tm-para',
                                    fieldTag: '_custom',
                                    text: 'Son/Daughter of {{father_name}} and {{mother_name}}, Registration No. {{registration_no}}, Session {{session_name}}, successfully appeared in the {{examination_name}} ({{passing_year}}) and secured GPA {{gpa}}. During tenure at this institution, conduct was {{conduct}}.',
                                    fontSize: '14px',
                                    fontFamily: 'Georgia, serif',
                                    color: '#1e293b',
                                    align: 'center',
                                    lineHeight: '1.85',
                                },
                            },
                        ],
                    },
                },
                {
                    type: 'DocColumnsBlock',
                    props: {
                        id: 'tm-sigs',
                        columns: 4,
                        templateColumns: 'auto auto 1fr 1fr',
                        gapCss: '16px',
                        rowAlignItems: 'end',
                        paddingClass: 'p-8',
                        col_0: [{ type: 'DocQrVerifyBlock', props: { id: 'tm-qr', value: '{{testimonial_no}}', caption: 'Ref: {{testimonial_no}}', sizePx: 56, fgColor: '#78350f', align: 'left' } }],
                        col_1: [{ type: 'DocSealStampBlock', props: { id: 'tm-seal', topText: 'OFFICIAL', bottomText: 'SEAL', sizePx: 76, color: '#b45309', align: 'center' } }],
                        col_2: [{ type: 'DocSignatureBlock', props: { id: 'tm-sig-prep', title: 'Prepared By', lineWidth: '135px', align: 'center' } }],
                        col_3: [{ type: 'DocSignatureBlock', props: { id: 'tm-sig-prin', title: 'Principal / Headmaster', lineWidth: '165px', align: 'right' } }],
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
                    type: 'DocSectionBox',
                    props: {
                        id: 'cert-hdr',
                        layoutDirection: 'flex flex-col',
                        justifyContent: 'justify-center',
                        alignItems: 'items-center',
                        gapCss: '8px',
                        paddingClass: 'p-6',
                        bgColor: '#0f172a',
                        textColor: '#ffffff',
                        content: [
                            {
                                type: 'DocImageBlock',
                                props: {
                                    id: 'cert-logo',
                                    imageUrl: '{{institution_logo}}',
                                    widthPx: '64px',
                                    heightPx: '64px',
                                    borderRadius: '12px',
                                    borderColor: '#f59e0b',
                                    borderWidth: 2,
                                    align: 'center',
                                },
                            },
                            {
                                type: 'DocHeadingBlock',
                                props: {
                                    id: 'cert-school',
                                    fieldTag: '{{school_name}}',
                                    text: '{{school_name}}',
                                    fontSize: '24px',
                                    fontWeight: '800',
                                    fontFamily: 'Georgia, serif',
                                    color: '#ffffff',
                                    align: 'center',
                                    underlineColor: '',
                                },
                            },
                            {
                                type: 'DocTextBlock',
                                props: {
                                    id: 'cert-sub',
                                    fieldTag: '_custom',
                                    text: 'Academic Honors & Achievement Recognition',
                                    fontSize: '12px',
                                    color: '#cbd5e1',
                                    align: 'center',
                                },
                            },
                            {
                                type: 'DocBadgeTagBlock',
                                props: {
                                    id: 'cert-badge',
                                    label: '{{award_title}}',
                                    bgColor: '#f59e0b',
                                    textColor: '#0f172a',
                                    fontSize: '11.5px',
                                    align: 'center',
                                },
                            },
                        ],
                    },
                },
                {
                    type: 'DocColumnsBlock',
                    props: {
                        id: 'cert-meta',
                        columns: 2,
                        templateColumns: '1fr 1fr',
                        paddingClass: 'py-3 px-8',
                        col_0: [
                            {
                                type: 'DocKeyValueRowBlock',
                                props: {
                                    id: 'cert-serial',
                                    label: 'Certificate ID',
                                    fieldTag: '{{certificate_no}}',
                                    value: '{{certificate_no}}',
                                    align: 'left',
                                },
                            },
                        ],
                        col_1: [
                            {
                                type: 'DocKeyValueRowBlock',
                                props: {
                                    id: 'cert-date',
                                    label: 'Date',
                                    fieldTag: '{{event_date}}',
                                    value: '{{event_date}}',
                                    align: 'right',
                                },
                            },
                        ],
                    },
                },
                {
                    type: 'DocCardFrameBlock',
                    props: {
                        id: 'cert-body-card',
                        bgColor: '#fffef5',
                        borderColor: '#f59e0b',
                        borderWidthClass: 'border',
                        borderRadiusClass: 'rounded-xl',
                        paddingClass: 'p-8',
                        marginClass: 'mx-8 my-2',
                        gapCss: '12px',
                        flexGrowPage: true,
                        content: [
                            {
                                type: 'DocTextBlock',
                                props: {
                                    id: 'cert-intro',
                                    fieldTag: '_custom',
                                    text: 'THIS CERTIFICATE IS PROUDLY PRESENTED TO',
                                    fontSize: '11px',
                                    fontWeight: '700',
                                    color: '#64748b',
                                    align: 'center',
                                },
                            },
                            {
                                type: 'DocHeadingBlock',
                                props: {
                                    id: 'cert-recipient',
                                    fieldTag: '{{recipient_name}}',
                                    text: '{{recipient_name}}',
                                    fontSize: '32px',
                                    fontWeight: '800',
                                    fontFamily: 'Georgia, serif',
                                    color: '#b45309',
                                    align: 'center',
                                    underlineColor: '#d97706',
                                },
                            },
                            {
                                type: 'DocTextBlock',
                                props: {
                                    id: 'cert-desc',
                                    fieldTag: '{{achievement_description}}',
                                    text: '{{achievement_description}}',
                                    fontSize: '14.5px',
                                    fontFamily: 'Georgia, serif',
                                    color: '#1e293b',
                                    align: 'center',
                                    lineHeight: '1.8',
                                },
                            },
                        ],
                    },
                },
                {
                    type: 'DocColumnsBlock',
                    props: {
                        id: 'cert-sigs',
                        columns: 4,
                        templateColumns: 'auto 1fr auto 1fr',
                        gapCss: '20px',
                        rowAlignItems: 'end',
                        paddingClass: 'p-8',
                        col_0: [
                            {
                                type: 'DocQrVerifyBlock',
                                props: {
                                    id: 'cert-qr',
                                    value: '{{certificate_no}}',
                                    caption: '{{certificate_no}}',
                                    sizePx: 56,
                                    fgColor: '#0f172a',
                                    align: 'left',
                                },
                            },
                        ],
                        col_1: [
                            {
                                type: 'DocSignatureBlock',
                                props: {
                                    id: 'cert-sig-left',
                                    title: 'Academic Coordinator',
                                    lineWidth: '175px',
                                    align: 'center',
                                },
                            },
                        ],
                        col_2: [
                            {
                                type: 'DocSealStampBlock',
                                props: {
                                    id: 'cert-seal',
                                    topText: 'OFFICIAL',
                                    bottomText: 'SEAL',
                                    sizePx: 78,
                                    color: '#b45309',
                                    align: 'center',
                                },
                            },
                        ],
                        col_3: [
                            {
                                type: 'DocSignatureBlock',
                                props: {
                                    id: 'cert-sig-right',
                                    title: 'Principal / Director',
                                    lineWidth: '180px',
                                    align: 'right',
                                },
                            },
                        ],
                    },
                },
            ],
            zones: {},
        };
    }

    if (cleanKey.includes('receipt')) {
        return {
            root: { props: { bgColor: '#ffffff', borderColor: '#cbd5e1', borderWidth: 2, borderRadius: 8 } },
            content: [
                {
                    type: 'DocColumnsBlock',
                    props: {
                        id: 'rec-hdr',
                        columns: 3,
                        templateColumns: 'auto 1fr auto',
                        gapCss: '16px',
                        rowAlignItems: 'center',
                        paddingClass: 'p-6',
                        bgColor: '#047857',
                        textColor: '#ffffff',
                        col_0: [
                            { type: 'DocImageBlock', props: { id: 'rec-logo', imageUrl: '{{institution_logo}}', widthPx: '54px', heightPx: '54px', borderRadius: '10px', borderColor: '#6ee7b7', borderWidth: 1, align: 'left' } },
                        ],
                        col_1: [
                            { type: 'DocHeadingBlock', props: { id: 'rec-school', fieldTag: '{{school_name}}', text: '{{school_name}}', fontSize: '20px', fontWeight: '800', fontFamily: 'Inter, system-ui, sans-serif', color: '#ffffff', align: 'left', underlineColor: '' } },
                            { type: 'DocTextBlock', props: { id: 'rec-sub', fieldTag: '_custom', text: 'Official Tuition & Fee Payment Voucher', fontSize: '12px', color: '#d1fae5', align: 'left' } },
                        ],
                        col_2: [
                            { type: 'DocBadgeTagBlock', props: { id: 'rec-badge', label: 'Receipt • {{receipt_no}}', bgColor: '#10b981', textColor: '#052e16', fontSize: '11px', align: 'right' } },
                        ],
                    },
                },
                {
                    type: 'DocSectionBox',
                    props: {
                        id: 'rec-body',
                        layoutDirection: 'flex flex-col',
                        justifyContent: 'justify-start',
                        alignItems: 'items-stretch',
                        paddingClass: 'p-6',
                        flexGrowPage: true,
                        content: [
                            {
                                type: 'DocDetailsTableBlock',
                                props: {
                                    id: 'rec-tbl-1',
                                    title: 'Student & Payment Ledger',
                                    rowsText:
                                        'Receipt No|{{receipt_no}}\nPayment Date|{{payment_date}}\nStudent Name|{{student_name}}\nRegistration No|{{registration_no}}\nClass / Section|{{class_name}}\nFee Period|{{fee_month}}\nTotal Billed|{{total_amount}}\nDiscount / Waiver|{{discount}}\nAmount Paid|{{paid_amount}}\nDue Balance|{{due_balance}}\nPayment Method|{{payment_method}}',
                                    paddingCss: '0px',
                                },
                            },
                        ],
                    },
                },
                {
                    type: 'DocColumnsBlock',
                    props: {
                        id: 'rec-sigs',
                        columns: 3,
                        templateColumns: 'auto 1fr 1fr',
                        gapCss: '16px',
                        rowAlignItems: 'end',
                        paddingClass: 'p-8',
                        col_0: [{ type: 'DocQrVerifyBlock', props: { id: 'rec-qr', value: '{{receipt_no}}', caption: 'Ref: {{receipt_no}}', sizePx: 54, fgColor: '#047857', align: 'left' } }],
                        col_1: [{ type: 'DocSignatureBlock', props: { id: 'rec-sig-acc', title: 'Accounts Officer', lineWidth: '150px', align: 'center' } }],
                        col_2: [{ type: 'DocSignatureBlock', props: { id: 'rec-sig-auth', title: 'Authorized Signature', lineWidth: '160px', align: 'right' } }],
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
                    type: 'DocSectionBox',
                    props: {
                        id: 'adm-hdr',
                        layoutDirection: 'flex flex-col',
                        justifyContent: 'justify-center',
                        alignItems: 'items-center',
                        gapCss: '6px',
                        paddingClass: 'p-6',
                        bgColor: '#1e3a8a',
                        textColor: '#ffffff',
                        content: [
                            { type: 'DocImageBlock', props: { id: 'adm-logo', imageUrl: '{{institution_logo}}', widthPx: '56px', heightPx: '56px', borderRadius: '10px', borderColor: '#0ea5e9', borderWidth: 2, align: 'center' } },
                            { type: 'DocHeadingBlock', props: { id: 'adm-school', fieldTag: '{{school_name}}', text: '{{school_name}}', fontSize: '21px', fontWeight: '800', fontFamily: 'Inter, system-ui, sans-serif', color: '#ffffff', align: 'center', underlineColor: '' } },
                            { type: 'DocTextBlock', props: { id: 'adm-circ', fieldTag: '{{circular_title}}', text: '{{circular_title}}', fontSize: '12px', color: '#bae6fd', align: 'center' } },
                            { type: 'DocBadgeTagBlock', props: { id: 'adm-badge', label: 'Official Admit Card / Hall Ticket', bgColor: '#0ea5e9', textColor: '#082f49', fontSize: '11px', align: 'center' } },
                        ],
                    },
                },
                {
                    type: 'DocColumnsBlock',
                    props: {
                        id: 'adm-profile',
                        columns: 2,
                        templateColumns: '120px 1fr',
                        gapCss: '20px',
                        rowAlignItems: 'center',
                        paddingClass: 'p-6',
                        col_0: [
                            { type: 'DocImageBlock', props: { id: 'adm-photo', imageUrl: '{{candidate_photo}}', widthPx: '108px', heightPx: '126px', borderRadius: '10px', borderColor: '#1e3a8a', borderWidth: 2, align: 'center' } },
                        ],
                        col_1: [
                            { type: 'DocHeadingBlock', props: { id: 'adm-name', fieldTag: '{{applicant_name}}', text: '{{applicant_name}}', fontSize: '23px', fontWeight: '800', fontFamily: 'Inter, system-ui, sans-serif', color: '#0f172a', align: 'left', underlineColor: '#0ea5e9' } },
                            { type: 'DocTextBlock', props: { id: 'adm-class', fieldTag: '_custom', text: '{{class_name}} • {{session_name}}', fontSize: '13.5px', fontWeight: '700', color: '#1e3a8a', align: 'left' } },
                        ],
                    },
                },
                {
                    type: 'DocSectionBox',
                    props: {
                        id: 'adm-body',
                        layoutDirection: 'flex flex-col',
                        paddingClass: 'px-6 py-2',
                        flexGrowPage: true,
                        content: [
                            {
                                type: 'DocDetailsTableBlock',
                                props: {
                                    id: 'adm-tbl-1',
                                    title: 'Examination Schedule & Candidate Particulars',
                                    rowsText:
                                        'Exam Roll|{{exam_roll}}\nApplication No|{{application_no}}\nFather|{{father_name}}\nMother|{{mother_name}}\nExam Date|{{exam_date}}\nExam Time|{{exam_time}}\nVenue|{{exam_venue}}',
                                    paddingCss: '0px',
                                },
                            },
                        ],
                    },
                },
                {
                    type: 'DocColumnsBlock',
                    props: {
                        id: 'adm-sigs',
                        columns: 3,
                        templateColumns: 'auto 1fr 1fr',
                        gapCss: '16px',
                        rowAlignItems: 'end',
                        paddingClass: 'p-8',
                        col_0: [{ type: 'DocQrVerifyBlock', props: { id: 'adm-qr', value: '{{application_no}}', caption: 'Ref: {{application_no}}', sizePx: 54, fgColor: '#1e3a8a', align: 'left' } }],
                        col_1: [{ type: 'DocSignatureBlock', props: { id: 'adm-sig-cand', title: 'Candidate Signature', lineWidth: '150px', align: 'center' } }],
                        col_2: [{ type: 'DocSignatureBlock', props: { id: 'adm-sig-ctrl', title: 'Controller of Examinations', lineWidth: '175px', align: 'right' } }],
                    },
                },
            ],
            zones: {},
        };
    }

    // Poster starter — Pure Theme Builder Slots
    return {
        root: { props: { bgColor: '#0f172a', bgGradient: 'linear-gradient(145deg, #0f172a 0%, #1e40af 100%)', borderColor: '#334155', borderWidth: 0, borderRadius: 16 } },
        content: [
            {
                type: 'DocSectionBox',
                props: {
                    id: 'poster-hero',
                    layoutDirection: 'flex flex-col',
                    justifyContent: 'justify-center',
                    alignItems: 'items-center',
                    gapCss: '18px',
                    paddingClass: 'p-12',
                    flexGrowPage: true,
                    content: [
                        { type: 'DocImageBlock', props: { id: 'poster-logo', imageUrl: '{{institution_logo}}', widthPx: '84px', heightPx: '84px', borderRadius: '14px', borderColor: '#f59e0b', borderWidth: 2, align: 'center' } },
                        { type: 'DocTextBlock', props: { id: 'poster-inst', fieldTag: '{{school_name}}', text: '{{school_name}}', fontSize: '16px', fontWeight: '700', color: '#cbd5e1', align: 'center' } },
                        { type: 'DocBadgeTagBlock', props: { id: 'poster-badge', label: 'Official Campus Announcement', bgColor: '#f59e0b', textColor: '#0f172a', fontSize: '13px', align: 'center' } },
                        { type: 'DocHeadingBlock', props: { id: 'poster-headline', fieldTag: '{{headline}}', text: '{{headline}}', fontSize: '46px', fontWeight: '900', fontFamily: 'Inter, system-ui, sans-serif', color: '#ffffff', align: 'center', underlineColor: '' } },
                        { type: 'DocTextBlock', props: { id: 'poster-sub', fieldTag: '{{subheadline}}', text: '{{subheadline}}', fontSize: '18px', color: '#e2e8f0', align: 'center', lineHeight: '1.65' } },
                        { type: 'DocBadgeTagBlock', props: { id: 'poster-cta', label: '{{call_to_action}}', bgColor: '#ffffff', textColor: '#0f172a', fontSize: '16px', align: 'center' } },
                    ],
                },
            },
            {
                type: 'DocColumnsBlock',
                props: {
                    id: 'poster-footer',
                    columns: 3,
                    templateColumns: '1fr 1fr 1fr',
                    gapCss: '16px',
                    rowAlignItems: 'center',
                    paddingClass: 'p-8',
                    bgColor: '#020617',
                    col_0: [{ type: 'DocTextBlock', props: { id: 'poster-date', fieldTag: '_custom', text: 'DATE\n{{event_date}}', fontSize: '15px', fontWeight: '700', color: '#e2e8f0', align: 'center' } }],
                    col_1: [{ type: 'DocTextBlock', props: { id: 'poster-venue', fieldTag: '_custom', text: 'VENUE\n{{venue}}', fontSize: '15px', fontWeight: '700', color: '#e2e8f0', align: 'center' } }],
                    col_2: [{ type: 'DocTextBlock', props: { id: 'poster-contact', fieldTag: '_custom', text: '{{contact_info}}\n{{website_url}}', fontSize: '14px', color: '#94a3b8', align: 'center' } }],
                },
            },
        ],
        zones: {},
    };
}
