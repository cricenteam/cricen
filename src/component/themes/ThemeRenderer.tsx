'use client';
import React, { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { Render } from '@puckeditor/core';
import { FULL_THEME_PUCK_CONFIG, getPuckConfigForSurface } from './puckConfig';
import { PuckDataShape } from 'src/lib/themes/types';
import { DEFAULT_STARTER_SIDEBAR_DATA } from 'src/lib/themes/presets';
import { migrateLegacyZonesToSlots } from 'src/lib/themes/puckMigrate';
import { seedTenantPublicApiCache } from 'src/lib/themes/liveApiFetchCache';
import { TenantRouteParamsProvider } from './TenantRouteParamsContext';
import { CardRecordContext } from './CardRecordContext';
import { registerStoredCardRenderer } from './cardBridge';

export function PuckPageRenderer({
    data,
    routeParams,
    initialDataMap,
}: {
    data: PuckDataShape | any;
    routeParams?: Record<string, string>;
    initialDataMap?: Record<string, any>;
}) {
    if (initialDataMap) {
        seedTenantPublicApiCache(initialDataMap);
    }
    const normalized = migrateLegacyZonesToSlots(data);
    return (
        <TenantRouteParamsProvider params={routeParams}>
            <div className="w-full flex-1 flex flex-col">
                <Render config={FULL_THEME_PUCK_CONFIG} data={normalized} />
            </div>
        </TenantRouteParamsProvider>
    );
}

export function ThemedNavbarRenderer({ data }: { data: PuckDataShape | any }) {
    const normalized = migrateLegacyZonesToSlots(data);
    return <Render config={getPuckConfigForSurface('navbar')} data={normalized} />;
}

export function ThemedFooterRenderer({ data }: { data: PuckDataShape | any }) {
    const normalized = migrateLegacyZonesToSlots(data);
    return <Render config={getPuckConfigForSurface('footer')} data={normalized} />;
}

export function ThemedSidebarRenderer({
    data,
    isOpen,
    onClose,
}: {
    data: PuckDataShape | any;
    isOpen: boolean;
    onClose: () => void;
}) {
    const pathname = usePathname();

    useEffect(() => {
        if (isOpen) onClose();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pathname]);

    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.body.style.overflow = prevOverflow;
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [isOpen, onClose]);

    if (!isOpen) return null;
    const rawNormalized = migrateLegacyZonesToSlots(data);
    const hasConfiguredContent = Array.isArray(rawNormalized?.content) && rawNormalized.content.length > 0;
    const normalized = hasConfiguredContent
        ? rawNormalized
        : migrateLegacyZonesToSlots(DEFAULT_STARTER_SIDEBAR_DATA);
    const hasDrawerBlock = (normalized.content || []).some((b: any) => b?.type === 'SidebarDrawerBlock');
    const drawerBlock = (normalized.content || []).find(
        (b: any) => b?.type === 'SidebarDrawerBlock' || b?.props?.position
    ) || normalized.content?.[0];
    const position = drawerBlock?.props?.position === 'left' ? 'left' : 'right';

    const injectedData: PuckDataShape = {
        ...normalized,
        content: (normalized.content || []).map((item) => ({
            ...item,
            props: {
                ...(item.props || {}),
                onCloseDrawer: onClose,
            },
        })),
    };

    const handleDrawerClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
        const target = e.target as HTMLElement | null;
        if (!target) return;
        const anchor = target.closest('a[href]');
        if (anchor && !target.closest('[data-keep-sidebar]')) {
            onClose();
        }
    };

    return (
        <div className={`fixed inset-0 z-50 flex ${position === 'left' ? 'justify-start' : 'justify-end'}`}>
            <div
                className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
                onClick={onClose}
                aria-hidden="true"
            />
            <div
                onClickCapture={handleDrawerClickCapture}
                className={`relative z-10 h-dvh max-h-dvh w-80 max-w-[88vw] shadow-2xl flex flex-col overflow-hidden bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 ${position === 'left'
                    ? 'border-r border-slate-200 dark:border-slate-800'
                    : 'border-l border-slate-200 dark:border-slate-800'
                }`}
            >
                {hasDrawerBlock ? (
                    <Render config={getPuckConfigForSurface('sidebar')} data={injectedData} />
                ) : (
                    <aside className="w-full h-full min-h-0 flex flex-col justify-between overflow-y-auto overscroll-contain">
                        <Render config={getPuckConfigForSurface('sidebar')} data={injectedData} />
                    </aside>
                )}
            </div>
        </div>
    );
}

export function ThemedCardRenderer({
    cardKey,
    data,
    record,
    linkHref,
    isSamplePreview = false,
    className = '',
}: {
    cardKey: string;
    data: PuckDataShape | any;
    record: Record<string, any> | null;
    linkHref?: string;
    isSamplePreview?: boolean;
    className?: string;
}) {
    const normalized = migrateLegacyZonesToSlots(data);
    return (
        <CardRecordContext.Provider value={{ cardKey, record, linkHref, isSamplePreview }}>
            <div className={`w-full h-full ${className}`}>
                <Render config={getPuckConfigForSurface('cards')} data={normalized} />
            </div>
        </CardRecordContext.Provider>
    );
}

registerStoredCardRenderer(({ cardKey, card, record, linkHref, className }) => (
    <ThemedCardRenderer
        cardKey={cardKey}
        data={card.puck_data}
        record={record}
        linkHref={linkHref}
        className={className}
    />
));
