'use client';
import React, { createContext, useContext } from 'react';
import { getCardSchemaSpec } from 'src/lib/themes/cardSchemas';

export interface CardRecordContextValue {
    cardKey: string;
    record: Record<string, any> | null;
    linkHref?: string;
    isSamplePreview?: boolean;
}

const DEFAULT_VALUE: CardRecordContextValue = {
    cardKey: '',
    record: null,
    linkHref: '',
    isSamplePreview: false,
};

export const CardRecordContext = createContext<CardRecordContextValue>(DEFAULT_VALUE);

export function useCardRecord(): CardRecordContextValue {
    return useContext(CardRecordContext) || DEFAULT_VALUE;
}

export function resolveCardFieldValue(record: Record<string, any> | null, keyOrTemplate: string): any {
    if (!record || !keyOrTemplate) return '';
    const raw = String(keyOrTemplate).trim();
    if (!raw) return '';

    if (raw.includes('{{')) {
        return raw.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, k) => {
            const val = lookupSingleField(record, k);
            return val === null || val === undefined ? '' : String(val);
        });
    }

    return lookupSingleField(record, raw);
}

function lookupSingleField(record: Record<string, any>, fieldKey: string): any {
    if (fieldKey in record && record[fieldKey] !== undefined && record[fieldKey] !== null) {
        return record[fieldKey];
    }
    if (fieldKey === 'image' || fieldKey === 'image_url' || fieldKey === 'photo_url' || fieldKey === 'thumbnail_url' || fieldKey === 'logo_url') {
        return record.image || record.image_url || record.photo_url || record.thumbnail_url || record.logo_url || '';
    }
    if (fieldKey === 'end_date' || fieldKey === 'finish_date') {
        return record.end_date || record.finish_date || '';
    }
    if (fieldKey === 'designation') {
        return record.designation || record.designation_title || record.role || '';
    }
    if (fieldKey === 'issuer') {
        return record.issuer || record.awarded_by || record.given_by || '';
    }
    if (fieldKey === 'description' || fieldKey === 'summary' || fieldKey === 'content') {
        return record[fieldKey] || record.description || record.summary || record.content || '';
    }
    return '';
}

export function buildCardRecordHref(cardKey: string, record: Record<string, any> | null, customHref?: string): string {
    if (customHref) return customHref;
    const spec = getCardSchemaSpec(cardKey);
    if (!record) return spec?.detailPrefix || '/';
    if (!spec) return record.slug ? `/${record.slug}` : '/';

    if (cardKey === 'admission') {
        return `/apply?admission_id=${record.id || 1}`;
    }
    if (cardKey === 'hostel') {
        return `/facilities/hostels/${record.slug || record.id || 1}`;
    }
    const param = record[spec.slugField] || record.slug || record.username || record.id || 1;
    return `${spec.detailPrefix}/${param}`;
}
