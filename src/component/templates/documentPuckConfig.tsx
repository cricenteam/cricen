'use client';
import React from 'react';
import { Config, DropZone, Viewports } from '@puckeditor/core';
import { normalizePuckData, PuckDataShape } from 'src/lib/themes/types';
import { resolveTailwindBoxStyle, TAILWIND_BOX_FIELDS, TAILWIND_TEXT_FIELDS } from 'src/lib/puck/tailwindStyleHelpers';

export const DOCUMENT_PUCK_VIEWPORTS: Viewports = [
    { width: 375, height: 'auto', label: 'Mobile (375px)' },
    { width: 768, height: 'auto', label: 'Card / Tablet (768px)' },
    { width: 1024, height: 'auto', label: 'A4 / Desktop (1024px)' },
];

export function interpolateDocumentText(text: any, replacements: Record<string, any>): string {
    if (text === null || text === undefined) return '';
    let str = String(text);
    for (const [rawKey, rawVal] of Object.entries(replacements || {})) {
        const cleanVal = rawVal === null || rawVal === undefined ? '' : String(rawVal);
        const keyWithBraces = rawKey.startsWith('{{') ? rawKey : `{{${rawKey}}}`;
        const escaped = keyWithBraces.replace(/([{}])/g, '\\$1');
        str = str.replace(new RegExp(escaped, 'g'), cleanVal);
    }
    return str;
}

function interpolateValueDeep(val: any, replacements: Record<string, any>): any {
    if (typeof val === 'string') return interpolateDocumentText(val, replacements);
    if (Array.isArray(val)) return val.map((item) => interpolateValueDeep(item, replacements));
    if (val && typeof val === 'object') {
        const out: Record<string, any> = {};
        for (const [k, v] of Object.entries(val)) {
            out[k] = interpolateValueDeep(v, replacements);
        }
        return out;
    }
    return val;
}

export function interpolatePuckData(raw: any, replacements: Record<string, any>): PuckDataShape {
    const normalized = normalizePuckData(raw);
    return {
        root: { props: interpolateValueDeep(normalized.root?.props || {}, replacements) },
        content: (normalized.content || []).map((item) => ({
            ...item,
            props: interpolateValueDeep(item.props || {}, replacements),
        })),
        zones: interpolateValueDeep(normalized.zones || {}, replacements),
    };
}

function parsePipeRows(text: string): Array<{ label: string; value: string }> {
    if (!text) return [];
    return text
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
            const idx = line.indexOf('|');
            if (idx === -1) return { label: line, value: '' };
            return {
                label: line.slice(0, idx).trim(),
                value: line.slice(idx + 1).trim(),
            };
        });
}

function isRenderableImageUrl(src?: string): boolean {
    if (!src) return false;
    const clean = String(src).trim();
    if (!clean || clean.includes('{{')) return false;
    return clean.startsWith('http://') || clean.startsWith('https://') || clean.startsWith('/') || clean.startsWith('data:image/');
}

export const DocHeaderBlock = {
    label: 'Document Header & Emblem',
    fields: {
        title: { type: 'text' as const, label: 'Institution Title ({{school_name}})' },
        subtitle: { type: 'text' as const, label: 'Subtitle / Address' },
        badgeText: { type: 'text' as const, label: 'Document Type Badge' },
        logoUrl: { type: 'text' as const, label: 'Logo URL ({{institution_logo}})' },
        bgColor: { type: 'text' as const, label: 'Header Background (hex)' },
        accentColor: { type: 'text' as const, label: 'Accent Color (hex)' },
        textColor: { type: 'text' as const, label: 'Text Color (hex)' },
        tailwindClasses: { type: 'text' as const, label: 'Custom Tailwind Classes' },
        alignment: {
            type: 'radio' as const,
            label: 'Alignment',
            options: [
                { label: 'Center', value: 'center' },
                { label: 'Left', value: 'left' },
            ],
        },
        showCurvedWave: {
            type: 'radio' as const,
            label: 'ID Card Curved Wave',
            options: [
                { label: 'Yes', value: true },
                { label: 'No', value: false },
            ],
        },
    },
    defaultProps: {
        title: '{{school_name}}',
        subtitle: '{{institution_address}}',
        badgeText: 'Official Document',
        logoUrl: '{{institution_logo}}',
        bgColor: '#1e40af',
        accentColor: '#0ea5e9',
        textColor: '#ffffff',
        alignment: 'center',
        showCurvedWave: false,
    },
    render: ({ title, subtitle, badgeText, logoUrl, bgColor = '#1e40af', accentColor = '#0ea5e9', textColor = '#ffffff', alignment = 'center', showCurvedWave = false, tailwindClasses = '' }: any) => {
        const hasLogo = isRenderableImageUrl(logoUrl);
        return (
            <div
                className={tailwindClasses}
                style={{
                    background: `linear-gradient(135deg, ${bgColor} 0%, ${accentColor} 100%)`,
                    color: textColor,
                    padding: showCurvedWave ? '14px 12px 26px 12px' : '18px 24px',
                    position: 'relative',
                    textAlign: alignment,
                }}
            >
                <div style={{ display: 'flex', flexDirection: alignment === 'center' ? 'column' : 'row', alignItems: 'center', justifyContent: alignment === 'center' ? 'center' : 'flex-start', gap: '10px' }}>
                    {hasLogo && (
                        <img src={logoUrl} alt="Logo" style={{ width: '40px', height: '40px', objectFit: 'contain', borderRadius: '8px', background: 'rgba(255,255,255,0.15)', padding: '2px' }} />
                    )}
                    <div>
                        <div style={{ fontSize: '15px', fontWeight: 800, letterSpacing: '0.4px', textTransform: 'uppercase', lineHeight: 1.2 }}>
                            {title}
                        </div>
                        {subtitle && (
                            <div style={{ fontSize: '10.5px', opacity: 0.9, marginTop: '2px' }}>{subtitle}</div>
                        )}
                        {badgeText && (
                            <div style={{ display: 'inline-block', marginTop: '6px', padding: '2px 10px', borderRadius: '999px', fontSize: '9.5px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px', background: 'rgba(255,255,255,0.2)' }}>
                                {badgeText}
                            </div>
                        )}
                    </div>
                </div>
                {showCurvedWave && (
                    <svg viewBox="0 0 500 90" preserveAspectRatio="none" style={{ position: 'absolute', bottom: '-1px', left: 0, width: '100%', height: '20px' }}>
                        <path d="M0,10 C150,80 350,-20 500,30 L500,90 L0,90 Z" fill="#ffffff" />
                    </svg>
                )}
            </div>
        );
    },
};

export const DocIdentityProfileBlock = {
    label: 'Identity Card Profile & Photo',
    fields: {
        photoUrl: { type: 'text' as const, label: 'Photo URL ({{student_photo}})' },
        fullName: { type: 'text' as const, label: 'Full Name ({{student_name}})' },
        roleOrClass: { type: 'text' as const, label: 'Class / Role / Session' },
        accentColor: { type: 'text' as const, label: 'Accent Color (hex)' },
        fieldsText: { type: 'textarea' as const, label: 'Rows (one per line: Label|Value)' },
        bgColor: { type: 'text' as const, label: 'Box Background Color (hex)' },
        textColor: { type: 'text' as const, label: 'Text Color (hex)' },
        tailwindClasses: { type: 'text' as const, label: 'Custom Tailwind Classes' },
    },
    defaultProps: {
        photoUrl: '{{student_photo}}',
        fullName: '{{student_name}}',
        roleOrClass: '{{class_name}} ({{section_name}})',
        accentColor: '#1e40af',
        fieldsText: 'Reg No|{{registration_no}}\nRoll No|{{roll_no}}\nFather|{{father_name}}\nMother|{{mother_name}}\nBlood Group|{{blood_group}}',
        bgColor: '',
        textColor: '#0f172a',
        tailwindClasses: '',
    },
    render: ({ photoUrl, fullName, roleOrClass, accentColor = '#1e40af', fieldsText = '', bgColor = '', textColor = '#0f172a', tailwindClasses = '' }: any) => {
        const hasPhoto = isRenderableImageUrl(photoUrl);
        const rows = parsePipeRows(fieldsText);
        const initial = String(fullName || 'S').replace(/\{|\}/g, '').charAt(0).toUpperCase() || 'S';

        return (
            <div className={tailwindClasses} style={{ padding: '12px 16px', color: textColor, backgroundColor: bgColor || undefined, fontFamily: 'Inter, system-ui, sans-serif' }}>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', marginBottom: '10px' }}>
                    {hasPhoto ? (
                        <img src={photoUrl} alt={fullName} style={{ width: '72px', height: '72px', borderRadius: '9999px', objectFit: 'cover', border: `3px solid ${accentColor}`, background: '#ffffff' }} />
                    ) : (
                        <div style={{ width: '72px', height: '72px', borderRadius: '9999px', border: `3px solid ${accentColor}`, background: '#e0f2fe', color: accentColor, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '26px' }}>
                            {initial}
                        </div>
                    )}
                    <div style={{ fontSize: '14px', fontWeight: 800, marginTop: '6px', color: '#0f172a' }}>{fullName}</div>
                    {roleOrClass && (
                        <div style={{ fontSize: '10.5px', fontWeight: 700, color: accentColor, marginTop: '2px' }}>{roleOrClass}</div>
                    )}
                </div>

                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '10.5px', lineHeight: 1.5 }}>
                    <tbody>
                        {rows.map((r, i) => (
                            <tr key={i} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                <td style={{ color: '#64748b', fontWeight: 600, padding: '2.5px 4px', width: '42%' }}>{r.label}</td>
                                <td style={{ color: '#94a3b8', width: '10px', padding: '2.5px 2px' }}>:</td>
                                <td style={{ color: '#0f172a', fontWeight: 700, padding: '2.5px 4px' }}>{r.value || '—'}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        );
    },
};

export const DocCertificateBodyBlock = {
    label: 'Certificate / TC / Testimonial Body',
    fields: {
        serialLabel: { type: 'text' as const, label: 'Serial Label' },
        serialValue: { type: 'text' as const, label: 'Serial Value' },
        issueDateValue: { type: 'text' as const, label: 'Issue Date' },
        recipientIntro: { type: 'text' as const, label: 'Introductory Line' },
        recipientName: { type: 'text' as const, label: 'Recipient Name' },
        bodyParagraph: { type: 'textarea' as const, label: 'Main Certificate Statement' },
        highlightColor: { type: 'text' as const, label: 'Accent Color (hex)' },
    },
    defaultProps: {
        serialLabel: 'Ref No',
        serialValue: '{{certificate_no}}',
        issueDateValue: '{{issue_date}}',
        recipientIntro: 'This is to certify that',
        recipientName: '{{student_name}}',
        bodyParagraph: 'Achieved outstanding performance and distinction with exemplary conduct.',
        highlightColor: '#1e3a8a',
    },
    render: ({ serialLabel, serialValue, issueDateValue, recipientIntro, recipientName, bodyParagraph, highlightColor = '#1e3a8a' }: any) => (
        <div style={{ padding: '20px 28px', color: '#1e293b', fontFamily: 'Georgia, serif' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px', fontFamily: 'monospace', color: '#475569', borderBottom: '1px solid #e2e8f0', paddingBottom: '8px', marginBottom: '18px' }}>
                <span><strong>{serialLabel}:</strong> {serialValue}</span>
                <span><strong>Date:</strong> {issueDateValue}</span>
            </div>
            <div style={{ textAlign: 'center', space: '12px' } as any}>
                <div style={{ fontSize: '12px', textTransform: 'uppercase', letterSpacing: '2px', color: '#64748b', marginBottom: '6px' }}>
                    {recipientIntro}
                </div>
                <div style={{ fontSize: '24px', fontWeight: 700, color: highlightColor, borderBottom: `2px solid ${highlightColor}`, display: 'inline-block', padding: '0 18px 4px', marginBottom: '16px' }}>
                    {recipientName}
                </div>
                <p style={{ fontSize: '13.5px', lineHeight: 1.85, color: '#334155', textAlign: 'justify', maxWidth: '640px', margin: '0 auto' }}>
                    {bodyParagraph}
                </p>
            </div>
        </div>
    ),
};

export const DocDetailsTableBlock = {
    label: 'Particulars / Receipt Table',
    fields: {
        title: { type: 'text' as const, label: 'Section Title' },
        rowsText: { type: 'textarea' as const, label: 'Rows (one per line: Label|Value)' },
    },
    defaultProps: {
        title: 'Document Particulars',
        rowsText: 'Student Name|{{student_name}}\nRegistration No|{{registration_no}}\nTotal Amount|{{total_amount}}\nPaid Amount|{{paid_amount}}',
    },
    render: ({ title, rowsText = '' }: any) => {
        const rows = parsePipeRows(rowsText);
        return (
            <div style={{ padding: '12px 24px', fontFamily: 'Inter, system-ui, sans-serif' }}>
                {title && (
                    <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px', color: '#475569', marginBottom: '8px' }}>
                        {title}
                    </div>
                )}
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', border: '1px solid #e2e8f0' }}>
                    <tbody>
                        {rows.map((r, idx) => (
                            <tr key={idx} style={{ background: idx % 2 === 0 ? '#f8fafc' : '#ffffff', borderBottom: '1px solid #e2e8f0' }}>
                                <td style={{ padding: '7px 12px', fontWeight: 600, color: '#475569', width: '40%', borderRight: '1px solid #e2e8f0' }}>{r.label}</td>
                                <td style={{ padding: '7px 12px', fontWeight: 700, color: '#0f172a' }}>{r.value || '—'}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        );
    },
};

export const DocTermsAndBackBlock = {
    label: 'ID Back Side / Rules & Validity',
    fields: {
        headerTitle: { type: 'text' as const, label: 'Header Banner Title' },
        headerBg: { type: 'text' as const, label: 'Banner Color (hex)' },
        headerTextColor: { type: 'text' as const, label: 'Banner Text Color' },
        rulesText: { type: 'textarea' as const, label: 'Bullet Rules (one per line)' },
        fieldsText: { type: 'textarea' as const, label: 'Metadata Rows (Label|Value)' },
        showQrBox: {
            type: 'radio' as const,
            label: 'Show Verification Code Box',
            options: [
                { label: 'Show', value: true },
                { label: 'Hide', value: false },
            ],
        },
        qrValue: { type: 'text' as const, label: 'QR / Barcode Value' },
        signatureLabel: { type: 'text' as const, label: 'Authority Title' },
    },
    defaultProps: {
        headerTitle: 'Terms & Identity Information',
        headerBg: '#1e40af',
        headerTextColor: '#ffffff',
        rulesText: 'This card is non-transferable and remains property of the institution.\nIf found, kindly return to the campus administrative office.',
        fieldsText: 'Contact|{{phone}}\nEmergency|{{emergency_contact}}\nIssue Date|{{issue_date}}\nValid Upto|{{valid_upto}}',
        showQrBox: true,
        qrValue: '{{qr_code}}',
        signatureLabel: 'Principal / Registrar',
    },
    render: ({ headerTitle, headerBg = '#1e40af', headerTextColor = '#ffffff', rulesText = '', fieldsText = '', showQrBox = true, qrValue, signatureLabel }: any) => {
        const rules = rulesText.split(/\r?\n/).map((s: string) => s.trim()).filter(Boolean);
        const rows = parsePipeRows(fieldsText);
        return (
            <div style={{ padding: '14px', color: '#1e293b', fontFamily: 'Inter, system-ui, sans-serif', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', height: '100%' }}>
                <div>
                    <div style={{ background: headerBg, color: headerTextColor, padding: '6px 10px', borderRadius: '6px', textAlign: 'center', fontSize: '10.5px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '10px' }}>
                        {headerTitle}
                    </div>
                    <ul style={{ fontSize: '9.5px', lineHeight: 1.5, color: '#475569', paddingLeft: '16px', marginBottom: '10px' }}>
                        {rules.map((rule: string, i: number) => (
                            <li key={i} style={{ marginBottom: '4px' }}>{rule}</li>
                        ))}
                    </ul>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '10px' }}>
                        <tbody>
                            {rows.map((r, i) => (
                                <tr key={i}>
                                    <td style={{ color: '#64748b', fontWeight: 600, padding: '2px 0', width: '44%' }}>{r.label}</td>
                                    <td style={{ width: '8px' }}>:</td>
                                    <td style={{ color: '#0f172a', fontWeight: 700 }}>{r.value || '—'}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                <div style={{ marginTop: '14px', paddingTop: '10px', borderTop: '1px dashed #cbd5e1', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '8px' }}>
                    {showQrBox && (
                        <div style={{ padding: '4px 8px', border: '1px solid #cbd5e1', borderRadius: '4px', fontSize: '9px', fontFamily: 'monospace', color: '#475569', maxWidth: '58%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            VERIFY: {qrValue || 'ID'}
                        </div>
                    )}
                    <div style={{ textAlign: 'center', marginLeft: 'auto' }}>
                        <div style={{ width: '90px', borderTop: '1px solid #475569', paddingTop: '3px', fontSize: '9.5px', fontWeight: 700, color: '#0f172a' }}>
                            {signatureLabel}
                        </div>
                    </div>
                </div>
            </div>
        );
    },
};

export const DocSignatureRowBlock = {
    label: 'Signatures & Official Seal Row',
    fields: {
        leftLabel: { type: 'text' as const, label: 'Left Signatory Title' },
        rightLabel: { type: 'text' as const, label: 'Right Signatory Title' },
        showStamp: {
            type: 'radio' as const,
            label: 'Official Seal Circle',
            options: [
                { label: 'Show', value: true },
                { label: 'Hide', value: false },
            ],
        },
        showQr: {
            type: 'radio' as const,
            label: 'Verification Reference',
            options: [
                { label: 'Show', value: true },
                { label: 'Hide', value: false },
            ],
        },
        qrValue: { type: 'text' as const, label: 'Verification Code' },
    },
    defaultProps: {
        leftLabel: 'Office Registrar',
        rightLabel: 'Principal / Headmaster',
        showStamp: true,
        showQr: true,
        qrValue: '{{tc_serial}}',
    },
    render: ({ leftLabel, rightLabel, showStamp = true, showQr = true, qrValue }: any) => (
        <div style={{ padding: '24px 28px 18px 28px', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '16px', fontFamily: 'Inter, system-ui, sans-serif' }}>
            <div style={{ textAlign: 'center', minWidth: '140px' }}>
                <div style={{ borderTop: '1.5px solid #334155', paddingTop: '6px', fontSize: '11.5px', fontWeight: 700, color: '#0f172a' }}>
                    {leftLabel}
                </div>
            </div>

            {showStamp && (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
                    <div style={{ width: '64px', height: '64px', borderRadius: '9999px', border: '1.5px dashed #94a3b8', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '9px', fontWeight: 700, textTransform: 'uppercase', color: '#64748b', textAlign: 'center' }}>
                        Official<br />Seal
                    </div>
                    {showQr && qrValue && (
                        <span style={{ fontSize: '9px', fontFamily: 'monospace', color: '#64748b' }}>Ref: {qrValue}</span>
                    )}
                </div>
            )}

            <div style={{ textAlign: 'center', minWidth: '140px' }}>
                <div style={{ borderTop: '1.5px solid #334155', paddingTop: '6px', fontSize: '11.5px', fontWeight: 700, color: '#0f172a' }}>
                    {rightLabel}
                </div>
            </div>
        </div>
    ),
};

export const DocPosterHeroBlock = {
    label: 'Poster / Event Flyer Showcase',
    fields: {
        institutionName: { type: 'text' as const, label: 'Institution Name' },
        badge: { type: 'text' as const, label: 'Top Badge' },
        headline: { type: 'text' as const, label: 'Main Headline' },
        subheadline: { type: 'textarea' as const, label: 'Subheadline / Description' },
        eventDate: { type: 'text' as const, label: 'Event / Deadline Date' },
        venue: { type: 'text' as const, label: 'Venue / Location' },
        contactInfo: { type: 'text' as const, label: 'Contact Line' },
        ctaText: { type: 'text' as const, label: 'Call To Action Banner' },
        websiteUrl: { type: 'text' as const, label: 'Website URL' },
        bgGradientStart: { type: 'text' as const, label: 'Gradient Start (hex)' },
        bgGradientEnd: { type: 'text' as const, label: 'Gradient End (hex)' },
        accentColor: { type: 'text' as const, label: 'Accent Color (hex)' },
        textColor: { type: 'text' as const, label: 'Text Color (hex)' },
        alignment: {
            type: 'radio' as const,
            label: 'Alignment',
            options: [
                { label: 'Center', value: 'center' },
                { label: 'Left', value: 'left' },
            ],
        },
    },
    defaultProps: {
        institutionName: '{{school_name}}',
        badge: 'Official Campus Announcement',
        headline: 'Admissions Open 2026–2027',
        subheadline: 'Empowering future leaders with progressive STEM, humanities, and digital mentorship.',
        eventDate: '{{event_date}}',
        venue: '{{venue}}',
        contactInfo: '{{contact_info}}',
        ctaText: '{{call_to_action}}',
        websiteUrl: '{{website_url}}',
        bgGradientStart: '#0f172a',
        bgGradientEnd: '#1e3a8a',
        accentColor: '#f59e0b',
        textColor: '#ffffff',
        alignment: 'center',
    },
    render: ({ institutionName, badge, headline, subheadline, eventDate, venue, contactInfo, ctaText, websiteUrl, bgGradientStart = '#0f172a', bgGradientEnd = '#1e3a8a', accentColor = '#f59e0b', textColor = '#ffffff', alignment = 'center' }: any) => (
        <div
            style={{
                background: `linear-gradient(145deg, ${bgGradientStart} 0%, ${bgGradientEnd} 100%)`,
                color: textColor,
                padding: '36px 28px',
                minHeight: '420px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                textAlign: alignment,
                fontFamily: 'Inter, system-ui, sans-serif',
            }}
        >
            <div style={{ space: '12px' } as any}>
                <div style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '2px', opacity: 0.9, marginBottom: '12px' }}>
                    {institutionName}
                </div>
                {badge && (
                    <div style={{ display: 'inline-block', background: accentColor, color: '#0f172a', padding: '5px 14px', borderRadius: '9999px', fontSize: '11px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '16px' }}>
                        {badge}
                    </div>
                )}
                <h1 style={{ fontSize: '30px', fontWeight: 900, lineHeight: 1.15, marginBottom: '12px' }}>{headline}</h1>
                {subheadline && <p style={{ fontSize: '14px', opacity: 0.9, lineHeight: 1.6, maxWidth: '520px', margin: alignment === 'center' ? '0 auto' : '0' }}>{subheadline}</p>}
            </div>

            <div style={{ marginTop: '28px', paddingTop: '20px', borderTop: '1px solid rgba(255,255,255,0.2)', display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '12.5px' }}>
                {eventDate && <div><strong>Date:</strong> {eventDate}</div>}
                {venue && <div><strong>Venue:</strong> {venue}</div>}
                {contactInfo && <div><strong>Contact:</strong> {contactInfo}</div>}
                {ctaText && (
                    <div style={{ marginTop: '8px', display: 'inline-block', background: '#ffffff', color: '#0f172a', padding: '10px 20px', borderRadius: '10px', fontWeight: 800, fontSize: '13px', alignSelf: alignment === 'center' ? 'center' : 'flex-start' }}>
                        {ctaText}
                    </div>
                )}
                {websiteUrl && <div style={{ fontSize: '11px', opacity: 0.75, fontFamily: 'monospace', marginTop: '4px' }}>{websiteUrl}</div>}
            </div>
        </div>
    ),
};

export const DocSectionContainer = {
    label: 'Tailwind Box / Section Container',
    fields: {
        padding: { type: 'text' as const, label: 'Custom Padding (e.g. 16px)' },
        backgroundColor: { type: 'text' as const, label: 'Legacy Background Color (hex)' },
        ...TAILWIND_BOX_FIELDS,
    },
    defaultProps: { padding: '16px', backgroundColor: '#ffffff', tailwindClasses: '' },
    render: (props: any) => {
        const resolved = resolveTailwindBoxStyle({
            ...props,
            bgColor: props.bgColor || props.backgroundColor || '#ffffff',
        });
        return (
            <div className={resolved.className} style={{ padding: props.paddingClass ? undefined : (props.padding || '16px'), ...resolved.style }}>
                <DropZone zone="doc-section" />
            </div>
        );
    },
};

export const DocTwoColumnRow = {
    label: 'Multi-Column Layout Row',
    fields: {
        columns: {
            type: 'select' as const,
            label: 'Columns',
            options: [
                { label: '2 Equal Columns', value: 2 },
                { label: '3 Equal Columns', value: 3 },
            ],
        },
        gap: { type: 'text' as const, label: 'Gap (e.g. 16px)' },
        ...TAILWIND_BOX_FIELDS,
    },
    defaultProps: { columns: 2, gap: '16px', tailwindClasses: '' },
    render: (props: any) => {
        const cols = Number(props.columns) === 3 ? 3 : 2;
        const resolved = resolveTailwindBoxStyle(props, `grid grid-cols-1 ${cols === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} w-full`);
        return (
            <div className={resolved.className} style={{ gap: props.gap || '16px', ...resolved.style }}>
                <div><DropZone zone="left-col" /></div>
                <div><DropZone zone="right-col" /></div>
                {cols === 3 && <div><DropZone zone="third-col" /></div>}
            </div>
        );
    },
};

export const DocBoxCardBlock = {
    label: 'Editable Styled Box / Card',
    fields: {
        title: { type: 'text' as const, label: 'Box Title (optional, supports {{tags}})' },
        ...TAILWIND_BOX_FIELDS,
    },
    defaultProps: {
        title: '',
        bgColor: '#f8fafc',
        borderColor: '#cbd5e1',
        borderWidthClass: 'border',
        borderRadiusClass: 'rounded-xl',
        paddingClass: 'p-4',
        marginClass: 'm-2',
        tailwindClasses: '',
    },
    render: (props: any) => {
        const resolved = resolveTailwindBoxStyle(props);
        return (
            <div className={resolved.className} style={resolved.style}>
                {props.title && (
                    <div className="text-xs font-bold uppercase tracking-wider mb-2 opacity-80">
                        {props.title}
                    </div>
                )}
                <DropZone zone="box-content" />
            </div>
        );
    },
};

export const DocTextBlock = {
    label: 'Custom Text / Heading',
    fields: {
        text: { type: 'textarea' as const, label: 'Text Content (supports {{tags}})' },
        fontSize: { type: 'text' as const, label: 'Font Size (e.g. 14px)' },
        fontWeight: {
            type: 'select' as const,
            label: 'Weight',
            options: [
                { label: 'Normal', value: '400' },
                { label: 'Semi-Bold', value: '600' },
                { label: 'Bold', value: '700' },
                { label: 'Extra Bold', value: '800' },
            ],
        },
        color: { type: 'text' as const, label: 'Color (hex)' },
        align: {
            type: 'radio' as const,
            label: 'Align',
            options: [
                { label: 'Left', value: 'left' },
                { label: 'Center', value: 'center' },
                { label: 'Right', value: 'right' },
            ],
        },
        ...TAILWIND_TEXT_FIELDS,
    },
    defaultProps: {
        text: 'Custom document text or {{student_name}}',
        fontSize: '13px',
        fontWeight: '500',
        color: '#0f172a',
        align: 'left',
        tailwindClasses: '',
    },
    render: (props: any) => {
        const resolved = resolveTailwindBoxStyle({
            ...props,
            textColor: props.textColor || props.color || '#0f172a',
        });
        return (
            <div
                className={resolved.className}
                style={{
                    padding: props.paddingClass ? undefined : '6px 16px',
                    fontSize: props.fontSizeClass ? undefined : (props.fontSize || '13px'),
                    fontWeight: props.fontWeightClass ? undefined : (props.fontWeight || '500'),
                    textAlign: props.textAlignClass ? undefined : (props.align || 'left'),
                    whiteSpace: 'pre-line',
                    lineHeight: 1.5,
                    ...resolved.style,
                }}
            >
                {props.text}
            </div>
        );
    },
};

export const DocBadgeTagBlock = {
    label: 'Badge / Status Pill',
    fields: {
        label: { type: 'text' as const, label: 'Badge Text (supports {{tags}})' },
        bgColor: { type: 'text' as const, label: 'Badge Background (hex)' },
        textColor: { type: 'text' as const, label: 'Badge Text Color (hex)' },
        align: {
            type: 'radio' as const,
            label: 'Align',
            options: [
                { label: 'Left', value: 'left' },
                { label: 'Center', value: 'center' },
                { label: 'Right', value: 'right' },
            ],
        },
        tailwindClasses: { type: 'text' as const, label: 'Custom Tailwind Classes' },
    },
    defaultProps: {
        label: 'VERIFIED CREDENTIAL',
        bgColor: '#1e40af',
        textColor: '#ffffff',
        align: 'center',
        tailwindClasses: 'px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider',
    },
    render: ({ label, bgColor = '#1e40af', textColor = '#ffffff', align = 'center', tailwindClasses = '' }: any) => (
        <div style={{ textAlign: align, padding: '4px 12px' }}>
            <span className={`inline-block ${tailwindClasses}`} style={{ backgroundColor: bgColor, color: textColor }}>
                {label}
            </span>
        </div>
    ),
};

export const DocImageBlock = {
    label: 'Logo / Image Box',
    fields: {
        imageUrl: { type: 'text' as const, label: 'Image URL or {{tag}}' },
        width: { type: 'text' as const, label: 'Width (e.g. 96px)' },
        height: { type: 'text' as const, label: 'Height (e.g. 96px)' },
        borderRadius: { type: 'text' as const, label: 'Radius (e.g. 8px)' },
    },
    defaultProps: { imageUrl: '{{institution_logo}}', width: '72px', height: '72px', borderRadius: '8px' },
    render: ({ imageUrl, width = '72px', height = '72px', borderRadius = '8px' }: any) => {
        if (!isRenderableImageUrl(imageUrl)) {
            return (
                <div style={{ width, height, borderRadius, border: '1px dashed #cbd5e1', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', color: '#64748b', margin: '0 auto' }}>
                    Image
                </div>
            );
        }
        return <img src={imageUrl} alt="Asset" style={{ width, height, borderRadius, objectFit: 'cover', margin: '0 auto', display: 'block' }} />;
    },
};

export const DocDividerSpacer = {
    label: 'Divider / Spacer',
    fields: {
        height: { type: 'text' as const, label: 'Height (e.g. 12px)' },
        showLine: {
            type: 'radio' as const,
            label: 'Line',
            options: [
                { label: 'Yes', value: true },
                { label: 'No', value: false },
            ],
        },
    },
    defaultProps: { height: '12px', showLine: true },
    render: ({ height = '12px', showLine = true }: any) => (
        <div style={{ padding: `${height} 16px` }}>
            {showLine && <hr style={{ border: 'none', borderTop: '1px solid #e2e8f0' }} />}
        </div>
    ),
};

export const DOCUMENT_PUCK_CONFIG: Config<any> = {
    root: {
        fields: {
            bgColor: { type: 'text', label: 'Canvas Background (hex)' },
            bgGradient: { type: 'text', label: 'Canvas Gradient CSS (optional)' },
            bgImageUrl: { type: 'text', label: 'Watermark / Background Image URL' },
            borderColor: { type: 'text', label: 'Frame Border Color (hex)' },
            borderWidth: { type: 'number', label: 'Border Width (px)' },
            borderRadius: { type: 'number', label: 'Corner Radius (px)' },
            tailwindClasses: { type: 'text', label: 'Custom Canvas Tailwind Classes' },
        },
        defaultProps: {
            bgColor: '#ffffff',
            bgGradient: '',
            bgImageUrl: '',
            borderColor: '#cbd5e1',
            borderWidth: 1,
            borderRadius: 12,
            tailwindClasses: '',
        },
        render: ({ children, bgColor = '#ffffff', bgGradient = '', bgImageUrl = '', borderColor = '#cbd5e1', borderWidth = 1, borderRadius = 12, tailwindClasses = '' }: any) => (
            <div
                className={tailwindClasses}
                style={{
                    backgroundColor: bgColor,
                    backgroundImage: bgGradient?.trim()
                        ? bgGradient.trim()
                        : bgImageUrl?.trim()
                            ? `url("${bgImageUrl.trim()}")`
                            : undefined,
                    backgroundSize: bgImageUrl?.trim() ? 'cover' : undefined,
                    backgroundPosition: bgImageUrl?.trim() ? 'center' : undefined,
                    border: `${Number(borderWidth) || 0}px solid ${borderColor}`,
                    borderRadius: `${Number(borderRadius) || 0}px`,
                    overflow: 'hidden',
                    width: '100%',
                    minHeight: '100%',
                    boxSizing: 'border-box',
                }}
            >
                {children}
            </div>
        ),
    },
    categories: {
        identity: {
            title: 'ID Card & Header Blocks',
            components: ['DocHeaderBlock', 'DocIdentityProfileBlock', 'DocTermsAndBackBlock'],
        },
        certificates: {
            title: 'Certificates, TC & Receipts',
            components: ['DocCertificateBodyBlock', 'DocDetailsTableBlock', 'DocSignatureRowBlock'],
        },
        postersAndLayout: {
            title: 'Posters, Tailwind Boxes & Typography',
            components: ['DocPosterHeroBlock', 'DocSectionContainer', 'DocTwoColumnRow', 'DocBoxCardBlock', 'DocTextBlock', 'DocBadgeTagBlock', 'DocImageBlock', 'DocDividerSpacer'],
        },
    },
    components: {
        DocHeaderBlock,
        DocIdentityProfileBlock,
        DocTermsAndBackBlock,
        DocCertificateBodyBlock,
        DocDetailsTableBlock,
        DocSignatureRowBlock,
        DocPosterHeroBlock,
        DocSectionContainer,
        DocTwoColumnRow,
        DocBoxCardBlock,
        DocTextBlock,
        DocBadgeTagBlock,
        DocImageBlock,
        DocDividerSpacer,
    },
};
