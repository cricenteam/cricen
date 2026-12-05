'use client';
import React, { createContext, useContext } from 'react';
import { useParams } from 'next/navigation';

const TenantRouteParamsContext = createContext<Record<string, string>>({});

export function TenantRouteParamsProvider({
    params,
    children,
}: {
    params?: Record<string, string>;
    children: React.ReactNode;
}) {
    return (
        <TenantRouteParamsContext.Provider value={params || {}}>
            {children}
        </TenantRouteParamsContext.Provider>
    );
}

/**
 * Resolves route parameters (slug, id, username, domain) whether the page is rendered
 * inside a parameterized catch-all route ([...customSlug]) OR a direct static route.
 */
export function useSafeHomeRouteParams(): Record<string, any> {
    const injected = useContext(TenantRouteParamsContext) || {};
    const nextParams: any = useParams() || {};
    const customSlug = Array.isArray(nextParams?.customSlug) ? nextParams.customSlug : [];
    const lastSegment = customSlug.length > 0 ? String(customSlug[customSlug.length - 1]) : undefined;

    return {
        ...nextParams,
        ...injected,
        domain: injected.domain || nextParams.domain || '',
        slug: injected.slug || nextParams.slug || (customSlug.length >= 2 ? lastSegment : undefined),
        id: injected.id || nextParams.id || (customSlug.length >= 2 ? lastSegment : undefined),
        username: injected.username || nextParams.username || (customSlug.length >= 2 ? lastSegment : undefined),
    };
}
