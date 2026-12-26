'use client';
import React, { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { CraftRender } from 'src/lib/craft/craftAdapter';
import { isCraftSerializedNodes } from 'src/lib/craft/converter';
import { FULL_THEME_PUCK_CONFIG, getPuckConfigForSurface } from './puckConfig';
import { PuckDataShape } from 'src/lib/themes/types';
import { DEFAULT_STARTER_SIDEBAR_DATA } from 'src/lib/themes/presets';
import { migrateLegacyZonesToSlots } from 'src/lib/themes/puckMigrate';
import { seedTenantPublicApiCache } from 'src/lib/themes/liveApiFetchCache';
import { TenantRouteParamsProvider } from './TenantRouteParamsContext';
import { CardRecordContext } from './CardRecordContext';
import { registerStoredCardRenderer } from './cardBridge';

function prepareRenderableData(raw: any) {
  if (isCraftSerializedNodes(raw)) return raw;
  return migrateLegacyZonesToSlots(raw);
}

export function CraftPageRenderer({
  data,
  routeParams,
  initialDataMap,
}: {
  data: PuckDataShape | Record<string, any> | any;
  routeParams?: Record<string, string>;
  initialDataMap?: Record<string, any>;
}) {
  if (initialDataMap) {
    seedTenantPublicApiCache(initialDataMap);
  }
  const normalized = prepareRenderableData(data);
  return (
    <TenantRouteParamsProvider params={routeParams}>
      <div className="w-full flex-1 flex flex-col">
        <CraftRender config={FULL_THEME_PUCK_CONFIG} data={normalized} />
      </div>
    </TenantRouteParamsProvider>
  );
}

// Keep alias export during transition so existing callers stay compatible
export const PuckPageRenderer = CraftPageRenderer;

export function ThemedNavbarRenderer({ data }: { data: PuckDataShape | any }) {
  const normalized = prepareRenderableData(data);
  return <CraftRender config={getPuckConfigForSurface('navbar')} data={normalized} />;
}

export function ThemedFooterRenderer({ data }: { data: PuckDataShape | any }) {
  const normalized = prepareRenderableData(data);
  return <CraftRender config={getPuckConfigForSurface('footer')} data={normalized} />;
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

  let renderData: any;
  let position: 'left' | 'right' = 'right';

  if (isCraftSerializedNodes(data)) {
    const cloned = JSON.parse(JSON.stringify(data));
    const rootChildren = cloned.ROOT?.nodes || [];
    if (rootChildren.length > 0) {
      for (const nid of rootChildren) {
        const node = cloned[nid];
        if (node?.props?.position === 'left') position = 'left';
        if (node && typeof node === 'object') {
          node.props = { ...(node.props || {}), onCloseDrawer: onClose };
        }
      }
      renderData = cloned;
    } else {
      const starter = migrateLegacyZonesToSlots(DEFAULT_STARTER_SIDEBAR_DATA);
      renderData = {
        ...starter,
        content: (starter.content || []).map((item) => ({
          ...item,
          props: { ...(item.props || {}), onCloseDrawer: onClose },
        })),
      };
    }
  } else {
    const rawNormalized = migrateLegacyZonesToSlots(data);
    const hasConfiguredContent = Array.isArray(rawNormalized?.content) && rawNormalized.content.length > 0;
    const normalized = hasConfiguredContent
      ? rawNormalized
      : migrateLegacyZonesToSlots(DEFAULT_STARTER_SIDEBAR_DATA);
    const drawerBlock =
      (normalized.content || []).find(
        (b: any) => b?.type === 'SidebarDrawerBlock' || b?.props?.position
      ) || normalized.content?.[0];
    position = drawerBlock?.props?.position === 'left' ? 'left' : 'right';

    renderData = {
      ...normalized,
      content: (normalized.content || []).map((item) => ({
        ...item,
        props: {
          ...(item.props || {}),
          onCloseDrawer: onClose,
        },
      })),
    };
  }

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
        className="fixed inset-0 bg-dark/60 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        onClickCapture={handleDrawerClickCapture}
        className={`relative z-10 h-dvh max-h-dvh w-80 max-w-[88vw] shadow-2xl flex flex-col overflow-hidden bg-surface text-fg ${
          position === 'left' ? 'border-r border-border' : 'border-l border-border'
        }`}
      >
        <div className="w-full flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col [&>*]:min-h-full [&>*]:flex [&>*]:flex-col">
          <CraftRender config={getPuckConfigForSurface('sidebar')} data={renderData} />
        </div>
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
  const normalized = prepareRenderableData(data);
  return (
    <CardRecordContext.Provider value={{ cardKey, record, linkHref, isSamplePreview }}>
      <div className={`w-full h-full ${className}`}>
        <CraftRender config={getPuckConfigForSurface('cards')} data={normalized} />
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
