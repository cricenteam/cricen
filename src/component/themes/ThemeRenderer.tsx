'use client';
import React, { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { Render } from '@puckeditor/core';
import { FULL_THEME_PUCK_CONFIG, getPuckConfigForSurface } from './puckConfig';
import { PuckDataShape } from 'src/lib/themes/types';
import { migrateLegacyZonesToSlots } from 'src/lib/themes/puckMigrate';
import { TenantRouteParamsProvider } from './TenantRouteParamsContext';
import { CardRecordContext } from './CardRecordContext';
import { registerStoredCardRenderer } from './cardBridge';

export function PuckPageRenderer({
    data,
    routeParams,
}: {
    data: PuckDataShape | any;
    routeParams?: Record<string, string>;
}) {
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
    const normalized = migrateLegacyZonesToSlots(data);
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

    return (
        <div className={`fixed inset-0 z-50 flex ${position === 'left' ? 'justify-start' : 'justify-end'}`}>
            <div
                className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
                onClick={onClose}
                aria-hidden="true"
            />
            <div className="relative z-10 h-full max-w-[85vw] w-76 shadow-2xl">
                <Render config={getPuckConfigForSurface('sidebar')} data={injectedData} />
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
