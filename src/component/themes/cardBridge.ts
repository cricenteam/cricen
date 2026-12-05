'use client';
import React from 'react';
import { ThemeCardRecord } from 'src/lib/themes/types';
import { useTenantTheme } from './TenantThemeContext';

export type StoredCardRenderCallback = (opts: {
    cardKey: string;
    card: ThemeCardRecord;
    record: Record<string, any> | null;
    linkHref?: string;
    className?: string;
}) => React.ReactNode;

let activeRenderer: StoredCardRenderCallback | null = null;

export function registerStoredCardRenderer(fn: StoredCardRenderCallback) {
    activeRenderer = fn;
}

export function renderStoredThemeCard(opts: {
    cardKey: string;
    card: ThemeCardRecord | null | undefined;
    record: Record<string, any> | null;
    linkHref?: string;
    className?: string;
}): React.ReactNode | null {
    if (!activeRenderer || !opts.card?.puck_data?.content?.length) return null;
    return activeRenderer({
        cardKey: opts.cardKey,
        card: opts.card,
        record: opts.record,
        linkHref: opts.linkHref,
        className: opts.className,
    });
}

export function useStoredThemeCard(
    cardKey: string,
    record: Record<string, any> | null | undefined,
    linkHref?: string,
    className?: string
): React.ReactNode | null {
    const { findCardByKey } = useTenantTheme();
    if (!record) return null;
    const card = findCardByKey(cardKey);
    if (!card) return null;
    return renderStoredThemeCard({ cardKey, card, record, linkHref, className });
}
