import { normalizePuckData, PuckDataShape } from '../themes/types';

export const ID_CARD_COMPONENT_TYPES = [
    'IdSectionBox',
    'IdColumnsBlock',
    'IdShapeBox',
    'IdText',
    'IdKeyValueRow',
    'IdFieldBadge',
    'IdPhoto',
    'IdLogo',
    'IdQrCode',
    'IdBarcode',
    'IdKeyValueTable',
    'IdDividerLine',
    'IdSignature',
] as const;

export function isIdCardTaskKey(taskKey?: string | null): boolean {
    const k = String(taskKey || '').toLowerCase();
    return (
        k.includes('student_id') ||
        k.includes('student-id') ||
        k.includes('teacher_id') ||
        k.includes('teacher-id') ||
        k.includes('officer_id') ||
        k.includes('officer-id') ||
        k.includes('learner') ||
        k.includes('club_member') ||
        k.includes('club-member') ||
        k.includes('club_id') ||
        k.includes('developer_id') ||
        k.includes('developer-id')
    );
}

export function isIdCardPuckLayout(raw: any): boolean {
    if (!raw) return false;
    const parsed = normalizePuckData(raw);
    if (!Array.isArray(parsed.content) || parsed.content.length === 0) return false;
    return parsed.content.some(
        (item: any) => ID_CARD_COMPONENT_TYPES.includes(item?.type) || String(item?.type || '').startsWith('Id')
    );
}

export function toCardPixels(width: number, height: number, unit: string = 'mm'): { pxW: number; pxH: number } {
    const w = Number(width) > 0 ? Number(width) : 86;
    const h = Number(height) > 0 ? Number(height) : 54;
    if (unit === 'px') {
        return { pxW: Math.round(w), pxH: Math.round(h) };
    }
    if (unit === 'in') {
        return { pxW: Math.round(w * 96), pxH: Math.round(h * 96) };
    }
    const MM_TO_PX = 96 / 25.4;
    return {
        pxW: Math.round(w * MM_TO_PX),
        pxH: Math.round(h * MM_TO_PX),
    };
}

function makeKvRows(
    rows: Array<{ label: string; fieldTag: string }>,
    prefix: string,
    fontSize: number,
    labelWidth = '54px'
) {
    return rows.map((row, idx) => ({
        type: 'IdKeyValueRow',
        props: {
            id: `${prefix}-kv-${idx + 1}`,
            label: row.label,
            fieldTag: row.fieldTag,
            value: row.fieldTag,
            fontSize,
            labelColor: '#64748b',
            valueColor: '#0f172a',
            labelWidth,
            showDivider: true,
        },
    }));
}

export function generateStarterIdCardPuckData(
    taskKey: string,
    side: 'front' | 'back' = 'front',
    dims: { width?: number; height?: number; unit?: string } = {}
): PuckDataShape {
    const cleanKey = String(taskKey || '').toLowerCase();
    const isPortrait = Number(dims.height || 54) > Number(dims.width || 86);

    const palette = cleanKey.includes('developer')
        ? {
              primary: '#0f172a',
              accent: '#6366f1',
              badge: 'DEVELOPER PASS',
              titleTag: '{{company_name}}',
              subTag: '{{website_url}}',
              logoTag: '{{company_logo}}',
              photoTag: '{{developer_photo}}',
              nameTag: '{{developer_name}}',
              roleTag: '{{role_name}}',
              frontRows: [
                  { label: 'Dev ID', fieldTag: '{{developer_id}}' },
                  { label: 'Card No', fieldTag: '{{card_number}}' },
                  { label: 'Team', fieldTag: '{{department}}' },
                  { label: 'Phone', fieldTag: '{{phone}}' },
              ],
              backRows: [
                  { label: 'Card No', fieldTag: '{{card_number}}' },
                  { label: 'Joined', fieldTag: '{{joining_date}}' },
                  { label: 'Email', fieldTag: '{{email}}' },
                  { label: 'Valid', fieldTag: '{{valid_upto}}' },
              ],
              signatory: '{{signatory_title}}',
              rules: '1. Official platform engineering access credential.\n2. Report lost cards to platform security desk.',
          }
        : cleanKey.includes('teacher')
            ? {
                  primary: '#0f172a',
                  accent: '#0284c7',
                  badge: 'FACULTY ID',
                  titleTag: '{{institution_name}}',
                  subTag: '{{institution_address}}',
                  logoTag: '{{institution_logo}}',
                  photoTag: '{{teacher_photo}}',
                  nameTag: '{{teacher_name}}',
                  roleTag: '{{designation}}',
                  frontRows: [
                      { label: 'Faculty ID', fieldTag: '{{employee_id}}' },
                      { label: 'Dept', fieldTag: '{{department}}' },
                      { label: 'Blood', fieldTag: '{{blood_group}}' },
                      { label: 'Phone', fieldTag: '{{phone}}' },
                  ],
                  backRows: [
                      { label: 'Employee ID', fieldTag: '{{employee_id}}' },
                      { label: 'Joined', fieldTag: '{{joining_date}}' },
                      { label: 'Email', fieldTag: '{{email}}' },
                      { label: 'Valid', fieldTag: '{{valid_upto}}' },
                  ],
                  signatory: 'Dean / Principal',
                  rules: '1. Property of {{institution_name}}.\n2. Carry at all times inside campus.',
              }
            : cleanKey.includes('learner')
                ? {
                      primary: '#0f766e',
                      accent: '#0ea5e9',
                      badge: 'LEARNER ID',
                      titleTag: '{{institution_name}}',
                      subTag: '{{course_title}}',
                      logoTag: '{{institution_logo}}',
                      photoTag: '{{learner_photo}}',
                      nameTag: '{{learner_name}}',
                      roleTag: '{{course_level}}',
                      frontRows: [
                          { label: 'Card No', fieldTag: '{{card_number}}' },
                          { label: 'UID', fieldTag: '{{enrollment_uid}}' },
                          { label: 'Enroll', fieldTag: '{{enrollment_code}}' },
                          { label: 'Phone', fieldTag: '{{phone}}' },
                      ],
                      backRows: [
                          { label: 'Course', fieldTag: '{{course_title}}' },
                          { label: 'Email', fieldTag: '{{email}}' },
                          { label: 'Issued', fieldTag: '{{issue_date}}' },
                          { label: 'Valid', fieldTag: '{{valid_upto}}' },
                      ],
                      signatory: 'Course Director',
                      rules: '1. Official course learner access credential.\n2. Non-transferable institutional pass.',
                  }
                : cleanKey.includes('club')
                ? {
                      primary: '#0f172a',
                      accent: '#0284c7',
                      badge: 'CLUB MEMBER',
                      titleTag: '{{club_name}}',
                      subTag: '{{institution_name}}',
                      logoTag: '{{institution_logo}}',
                      photoTag: '{{member_photo}}',
                      nameTag: '{{member_name}}',
                      roleTag: '{{club_role}}',
                      frontRows: [
                          { label: 'Card No', fieldTag: '{{card_number}}' },
                          { label: 'Class', fieldTag: '{{class_name}}' },
                          { label: 'Reg No', fieldTag: '{{registration_no}}' },
                          { label: 'Blood', fieldTag: '{{blood_group}}' },
                      ],
                      backRows: [
                          { label: 'Club', fieldTag: '{{club_name}}' },
                          { label: 'Joined', fieldTag: '{{joined_date}}' },
                          { label: 'Phone', fieldTag: '{{phone}}' },
                          { label: 'Valid', fieldTag: '{{valid_upto}}' },
                      ],
                      signatory: 'Club Moderator / Principal',
                      rules: '1. Official campus club membership credential.\n2. Present for club activities & events.',
                  }
                : cleanKey.includes('officer')
                ? {
                      primary: '#064e3b',
                      accent: '#10b981',
                      badge: 'OFFICER PASS',
                      titleTag: '{{institution_name}}',
                      subTag: '{{institution_address}}',
                      logoTag: '{{institution_logo}}',
                      photoTag: '{{officer_photo}}',
                      nameTag: '{{officer_name}}',
                      roleTag: '{{designation}}',
                      frontRows: [
                          { label: 'Officer ID', fieldTag: '{{employee_id}}' },
                          { label: 'Dept', fieldTag: '{{department}}' },
                          { label: 'Blood', fieldTag: '{{blood_group}}' },
                          { label: 'Phone', fieldTag: '{{phone}}' },
                      ],
                      backRows: [
                          { label: 'Officer ID', fieldTag: '{{employee_id}}' },
                          { label: 'Emergency', fieldTag: '{{emergency_contact}}' },
                          { label: 'Email', fieldTag: '{{email}}' },
                          { label: 'Valid', fieldTag: '{{valid_upto}}' },
                      ],
                      signatory: 'Director / Registrar',
                      rules: '1. Authorized administrative access pass.\n2. Non-transferable institutional property.',
                  }
                : {
                      primary: '#1e3a8a',
                      accent: '#0ea5e9',
                      badge: 'STUDENT ID',
                      titleTag: '{{institution_name}}',
                      subTag: '{{institution_address}}',
                      logoTag: '{{institution_logo}}',
                      photoTag: '{{student_photo}}',
                      nameTag: '{{student_name}}',
                      roleTag: '{{class_name}} • {{section_name}}',
                      frontRows: [
                          { label: 'Reg No', fieldTag: '{{registration_no}}' },
                          { label: 'Roll', fieldTag: '{{roll_no}}' },
                          { label: 'Blood', fieldTag: '{{blood_group}}' },
                          { label: 'Emergency', fieldTag: '{{emergency_contact}}' },
                      ],
                      backRows: [
                          { label: 'Student ID', fieldTag: '{{registration_no}}' },
                          { label: 'Phone', fieldTag: '{{emergency_contact}}' },
                          { label: 'Issue', fieldTag: '{{issue_date}}' },
                          { label: 'Valid', fieldTag: '{{valid_upto}}' },
                      ],
                      signatory: 'Principal',
                      rules: '1. This card is non-transferable.\n2. If found, return to campus office.',
                  };

    if (side === 'back') {
        if (isPortrait) {
            return {
                root: { props: { bgColor: '#ffffff', borderColor: '#cbd5e1', borderWidth: 1, borderRadius: 10 } },
                content: [
                    {
                        type: 'IdSectionBox',
                        props: {
                            id: 'back-hdr',
                            layoutDirection: 'flex flex-row',
                            justifyContent: 'justify-center',
                            alignItems: 'items-center',
                            gapPx: 6,
                            paddingCss: '8px 10px',
                            widthMode: 'w-full',
                            flexGrowCard: false,
                            bgGradient: `linear-gradient(135deg, ${palette.primary} 0%, ${palette.accent} 100%)`,
                            content: [
                                {
                                    type: 'IdText',
                                    props: {
                                        id: 'back-hdr-title',
                                        fieldTag: '_custom',
                                        text: 'TERMS & VERIFICATION',
                                        fontSize: 9.5,
                                        fontWeight: '800',
                                        color: '#ffffff',
                                        align: 'center',
                                        letterSpacing: 0.7,
                                    },
                                },
                            ],
                        },
                    },
                    {
                        type: 'IdSectionBox',
                        props: {
                            id: 'back-body',
                            layoutDirection: 'flex flex-col',
                            justifyContent: 'justify-start',
                            alignItems: 'items-stretch',
                            gapPx: 6,
                            paddingCss: '10px 12px',
                            widthMode: 'w-full',
                            flexGrowCard: true,
                            content: [
                                {
                                    type: 'IdText',
                                    props: {
                                        id: 'back-rules',
                                        fieldTag: '_custom',
                                        text: palette.rules,
                                        fontSize: 8,
                                        fontWeight: '500',
                                        color: '#475569',
                                        align: 'left',
                                        lineHeight: 1.4,
                                    },
                                },
                                {
                                    type: 'IdDividerLine',
                                    props: { id: 'back-div', thicknessPx: 1, marginY: 2, color: '#e2e8f0', showLine: true },
                                },
                                ...makeKvRows(palette.backRows, 'back-p', 8, '58px'),
                                {
                                    type: 'IdColumnsBlock',
                                    props: {
                                        id: 'back-sec-row',
                                        columns: 2,
                                        templateColumns: '72px 1fr',
                                        gapPx: 8,
                                        rowGapPx: 4,
                                        paddingCss: '8px 0px 0px',
                                        alignItems: 'end',
                                        flexGrowCard: false,
                                        col_0: [
                                            {
                                                type: 'IdQrCode',
                                                props: {
                                                    id: 'back-qr',
                                                    value: '{{qr_code}}',
                                                    sizePx: 58,
                                                    fgColor: '#0f172a',
                                                    bgColor: '#ffffff',
                                                    showCaption: true,
                                                    align: 'left',
                                                },
                                            },
                                        ],
                                        col_1: [
                                            {
                                                type: 'IdSignature',
                                                props: {
                                                    id: 'back-sig',
                                                    label: palette.signatory,
                                                    lineWidthPx: 96,
                                                    lineColor: '#334155',
                                                    textColor: '#0f172a',
                                                    fontSize: 7.5,
                                                    align: 'right',
                                                },
                                            },
                                        ],
                                    },
                                },
                            ],
                        },
                    },
                    {
                        type: 'IdSectionBox',
                        props: {
                            id: 'back-ftr',
                            layoutDirection: 'flex flex-col',
                            justifyContent: 'justify-center',
                            alignItems: 'items-center',
                            paddingCss: '4px 10px 8px',
                            widthMode: 'w-full',
                            flexGrowCard: false,
                            content: [
                                {
                                    type: 'IdBarcode',
                                    props: {
                                        id: 'back-barcode',
                                        value: '{{barcode}}',
                                        widthCss: '176px',
                                        heightPx: 30,
                                        barColor: '#0f172a',
                                        bgColor: '#ffffff',
                                        showText: true,
                                    },
                                },
                            ],
                        },
                    },
                ],
                zones: {},
            };
        }

        // Landscape Back (86 x 54 mm = 325 x 204 px)
        return {
            root: { props: { bgColor: '#ffffff', borderColor: '#cbd5e1', borderWidth: 1, borderRadius: 10 } },
            content: [
                {
                    type: 'IdSectionBox',
                    props: {
                        id: 'back-hdr',
                        layoutDirection: 'flex flex-row',
                        justifyContent: 'justify-center',
                        alignItems: 'items-center',
                        paddingCss: '6px 12px',
                        widthMode: 'w-full',
                        flexGrowCard: false,
                        bgGradient: `linear-gradient(135deg, ${palette.primary} 0%, ${palette.accent} 100%)`,
                        content: [
                            {
                                type: 'IdText',
                                props: {
                                    id: 'back-hdr-title',
                                    fieldTag: '_custom',
                                    text: 'TERMS, CONDITIONS & CREDENTIAL VERIFICATION',
                                    fontSize: 8.5,
                                    fontWeight: '800',
                                    color: '#ffffff',
                                    align: 'center',
                                    letterSpacing: 0.6,
                                },
                            },
                        ],
                    },
                },
                {
                    type: 'IdColumnsBlock',
                    props: {
                        id: 'back-body-cols',
                        columns: 2,
                        templateColumns: '1fr 78px',
                        gapPx: 10,
                        rowGapPx: 3,
                        paddingCss: '8px 12px',
                        alignItems: 'center',
                        flexGrowCard: true,
                        col_0: [
                            {
                                type: 'IdText',
                                props: {
                                    id: 'back-rules',
                                    fieldTag: '_custom',
                                    text: palette.rules,
                                    fontSize: 7.5,
                                    fontWeight: '500',
                                    color: '#475569',
                                    align: 'left',
                                    lineHeight: 1.35,
                                },
                            },
                            ...makeKvRows(palette.backRows, 'back-l', 7.5, '54px'),
                        ],
                        col_1: [
                            {
                                type: 'IdQrCode',
                                props: {
                                    id: 'back-qr',
                                    value: '{{qr_code}}',
                                    sizePx: 64,
                                    fgColor: '#0f172a',
                                    bgColor: '#ffffff',
                                    showCaption: true,
                                    align: 'center',
                                },
                            },
                        ],
                    },
                },
                {
                    type: 'IdColumnsBlock',
                    props: {
                        id: 'back-ftr',
                        columns: 2,
                        templateColumns: '1fr 120px',
                        gapPx: 10,
                        paddingCss: '4px 12px 7px',
                        alignItems: 'end',
                        flexGrowCard: false,
                        bgColor: '#f8fafc',
                        col_0: [
                            {
                                type: 'IdBarcode',
                                props: {
                                    id: 'back-barcode',
                                    value: '{{barcode}}',
                                    widthCss: '155px',
                                    heightPx: 28,
                                    barColor: '#0f172a',
                                    bgColor: '#ffffff',
                                    showText: true,
                                },
                            },
                        ],
                        col_1: [
                            {
                                type: 'IdSignature',
                                props: {
                                    id: 'back-sig',
                                    label: palette.signatory,
                                    lineWidthPx: 108,
                                    lineColor: '#334155',
                                    textColor: '#0f172a',
                                    fontSize: 7.5,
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

    // FRONT SIDE
    if (isPortrait) {
        // Portrait Front (54 x 86 mm = 204 x 325 px)
        return {
            root: { props: { bgColor: '#ffffff', borderColor: '#cbd5e1', borderWidth: 1, borderRadius: 10 } },
            content: [
                {
                    type: 'IdSectionBox',
                    props: {
                        id: 'front-p-hdr',
                        layoutDirection: 'flex flex-row',
                        justifyContent: 'justify-start',
                        alignItems: 'items-center',
                        gapPx: 8,
                        paddingCss: '8px 10px',
                        widthMode: 'w-full',
                        flexGrowCard: false,
                        bgGradient: `linear-gradient(135deg, ${palette.primary} 0%, ${palette.accent} 100%)`,
                        content: [
                            {
                                type: 'IdLogo',
                                props: {
                                    id: 'front-logo',
                                    logoUrl: palette.logoTag,
                                    widthPx: 26,
                                    heightPx: 26,
                                    bgColor: '#ffffff',
                                    borderRadius: 6,
                                    padding: 2,
                                },
                            },
                            {
                                type: 'IdSectionBox',
                                props: {
                                    id: 'front-p-hdr-txt',
                                    layoutDirection: 'flex flex-col',
                                    justifyContent: 'justify-center',
                                    alignItems: 'items-start',
                                    gapPx: 2,
                                    paddingCss: '0px',
                                    widthMode: 'flex-1 min-w-0',
                                    content: [
                                        {
                                            type: 'IdText',
                                            props: {
                                                id: 'front-org-name',
                                                fieldTag: '_custom',
                                                text: palette.titleTag,
                                                fontSize: 9.5,
                                                fontWeight: '800',
                                                color: '#ffffff',
                                                align: 'left',
                                            },
                                        },
                                        {
                                            type: 'IdFieldBadge',
                                            props: {
                                                id: 'front-badge',
                                                label: palette.badge,
                                                bgColor: 'rgba(255,255,255,0.2)',
                                                textColor: '#ffffff',
                                                borderColor: 'rgba(255,255,255,0.35)',
                                                fontSize: 7,
                                                paddingCss: '1px 6px',
                                                borderRadius: 999,
                                                align: 'left',
                                            },
                                        },
                                    ],
                                },
                            },
                        ],
                    },
                },
                {
                    type: 'IdSectionBox',
                    props: {
                        id: 'front-p-body',
                        layoutDirection: 'flex flex-col',
                        justifyContent: 'justify-start',
                        alignItems: 'items-center',
                        gapPx: 5,
                        paddingCss: '10px 12px',
                        widthMode: 'w-full',
                        flexGrowCard: true,
                        content: [
                            {
                                type: 'IdPhoto',
                                props: {
                                    id: 'front-photo',
                                    photoUrl: palette.photoTag,
                                    fallbackText: palette.nameTag,
                                    widthPx: 74,
                                    heightPx: 74,
                                    borderColor: palette.accent,
                                    borderWidth: 2,
                                    borderRadius: 999,
                                    objectFit: 'cover',
                                    align: 'center',
                                },
                            },
                            {
                                type: 'IdText',
                                props: {
                                    id: 'front-name',
                                    fieldTag: '_custom',
                                    text: palette.nameTag,
                                    fontSize: 12.5,
                                    fontWeight: '800',
                                    color: '#0f172a',
                                    align: 'center',
                                },
                            },
                            {
                                type: 'IdText',
                                props: {
                                    id: 'front-role',
                                    fieldTag: '_custom',
                                    text: palette.roleTag,
                                    fontSize: 8.5,
                                    fontWeight: '700',
                                    color: palette.accent,
                                    align: 'center',
                                },
                            },
                            {
                                type: 'IdDividerLine',
                                props: { id: 'front-div', thicknessPx: 1, marginY: 2, color: '#e2e8f0', showLine: true },
                            },
                            ...makeKvRows(palette.frontRows, 'front-p', 8, '56px'),
                        ],
                    },
                },
                {
                    type: 'IdSectionBox',
                    props: {
                        id: 'front-p-ftr',
                        layoutDirection: 'flex flex-row',
                        justifyContent: 'justify-center',
                        alignItems: 'items-center',
                        paddingCss: '6px 10px',
                        widthMode: 'w-full',
                        flexGrowCard: false,
                        bgColor: palette.primary,
                        content: [
                            {
                                type: 'IdText',
                                props: {
                                    id: 'front-ftr-url',
                                    fieldTag: '_custom',
                                    text: '{{card_number}} • Valid: {{valid_upto}}',
                                    fontSize: 7.5,
                                    fontWeight: '600',
                                    color: '#e2e8f0',
                                    align: 'center',
                                },
                            },
                        ],
                    },
                },
            ],
            zones: {},
        };
    }

    // Default Landscape Front (86 x 54 mm = 325 x 204 px)
    return {
        root: { props: { bgColor: '#ffffff', borderColor: '#cbd5e1', borderWidth: 1, borderRadius: 10 } },
        content: [
            {
                type: 'IdSectionBox',
                props: {
                    id: 'front-l-hdr',
                    layoutDirection: 'flex flex-row',
                    justifyContent: 'justify-between',
                    alignItems: 'items-center',
                    gapPx: 8,
                    paddingCss: '7px 10px',
                    widthMode: 'w-full',
                    flexGrowCard: false,
                    bgGradient: `linear-gradient(135deg, ${palette.primary} 0%, ${palette.accent} 100%)`,
                    content: [
                        {
                            type: 'IdLogo',
                            props: {
                                id: 'front-logo',
                                logoUrl: palette.logoTag,
                                widthPx: 26,
                                heightPx: 26,
                                bgColor: '#ffffff',
                                borderRadius: 6,
                                padding: 2,
                            },
                        },
                        {
                            type: 'IdSectionBox',
                            props: {
                                id: 'front-l-hdr-titles',
                                layoutDirection: 'flex flex-col',
                                justifyContent: 'justify-center',
                                alignItems: 'items-start',
                                gapPx: 1,
                                paddingCss: '0px',
                                widthMode: 'flex-1 min-w-0',
                                content: [
                                    {
                                        type: 'IdText',
                                        props: {
                                            id: 'front-org-name',
                                            fieldTag: '_custom',
                                            text: palette.titleTag,
                                            fontSize: 10,
                                            fontWeight: '800',
                                            color: '#ffffff',
                                            align: 'left',
                                        },
                                    },
                                    {
                                        type: 'IdText',
                                        props: {
                                            id: 'front-org-sub',
                                            fieldTag: '_custom',
                                            text: palette.subTag,
                                            fontSize: 7,
                                            fontWeight: '500',
                                            color: '#e2e8f0',
                                            align: 'left',
                                        },
                                    },
                                ],
                            },
                        },
                        {
                            type: 'IdFieldBadge',
                            props: {
                                id: 'front-badge',
                                label: palette.badge,
                                bgColor: 'rgba(255,255,255,0.2)',
                                textColor: '#ffffff',
                                borderColor: 'rgba(255,255,255,0.35)',
                                fontSize: 7,
                                paddingCss: '2px 7px',
                                borderRadius: 999,
                                align: 'right',
                            },
                        },
                    ],
                },
            },
            {
                type: 'IdColumnsBlock',
                props: {
                    id: 'front-l-body',
                    columns: 3,
                    templateColumns: '72px 1fr 50px',
                    gapPx: 8,
                    rowGapPx: 3,
                    paddingCss: '8px 10px',
                    alignItems: 'center',
                    flexGrowCard: true,
                    col_0: [
                        {
                            type: 'IdPhoto',
                            props: {
                                id: 'front-photo',
                                photoUrl: palette.photoTag,
                                fallbackText: palette.nameTag,
                                widthPx: 68,
                                heightPx: 80,
                                borderColor: palette.accent,
                                borderWidth: 2,
                                borderRadius: 8,
                                objectFit: 'cover',
                                align: 'center',
                            },
                        },
                        {
                            type: 'IdText',
                            props: {
                                id: 'front-blood',
                                fieldTag: '_custom',
                                text: 'Blood: {{blood_group}}',
                                fontSize: 7.5,
                                fontWeight: '700',
                                color: '#dc2626',
                                align: 'center',
                            },
                        },
                    ],
                    col_1: [
                        {
                            type: 'IdText',
                            props: {
                                id: 'front-name',
                                fieldTag: '_custom',
                                text: palette.nameTag,
                                fontSize: 12.5,
                                fontWeight: '800',
                                color: '#0f172a',
                                align: 'left',
                            },
                        },
                        {
                            type: 'IdText',
                            props: {
                                id: 'front-role',
                                fieldTag: '_custom',
                                text: palette.roleTag,
                                fontSize: 8.5,
                                fontWeight: '700',
                                color: palette.accent,
                                align: 'left',
                            },
                        },
                        ...makeKvRows(palette.frontRows, 'front-l', 7.5, '50px'),
                    ],
                    col_2: [
                        {
                            type: 'IdQrCode',
                            props: {
                                id: 'front-qr',
                                value: '{{qr_code}}',
                                sizePx: 46,
                                fgColor: '#0f172a',
                                bgColor: '#ffffff',
                                showCaption: false,
                                align: 'center',
                            },
                        },
                    ],
                },
            },
            {
                type: 'IdSectionBox',
                props: {
                    id: 'front-l-ftr',
                    layoutDirection: 'flex flex-row',
                    justifyContent: 'justify-between',
                    alignItems: 'items-center',
                    gapPx: 6,
                    paddingCss: '4px 10px',
                    widthMode: 'w-full',
                    flexGrowCard: false,
                    bgColor: '#f8fafc',
                    borderColor: '#e2e8f0',
                    borderWidth: 1,
                    content: [
                        {
                            type: 'IdText',
                            props: {
                                id: 'front-ftr-left',
                                fieldTag: '_custom',
                                text: 'ID: {{card_number}} • {{email}}',
                                fontSize: 7,
                                fontWeight: '600',
                                color: '#475569',
                                align: 'left',
                            },
                        },
                        {
                            type: 'IdText',
                            props: {
                                id: 'front-ftr-right',
                                fieldTag: '_custom',
                                text: 'Valid: {{valid_upto}}',
                                fontSize: 7,
                                fontWeight: '700',
                                color: palette.primary,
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
