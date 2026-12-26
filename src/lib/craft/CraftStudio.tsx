'use client';
import React, { useMemo, useRef, useState } from 'react';
import { Editor, Frame, useEditor } from '@craftjs/core';
import {
  FiGrid,
  FiLayers,
  FiMonitor,
  FiPlus,
  FiRotateCcw,
  FiRotateCw,
  FiSave,
  FiSearch,
  FiSmartphone,
  FiTablet,
} from 'react-icons/fi';
import { Config, CraftSerializedNodes, Viewports } from './types';
import { ensureCraftSerializedJson, parseCraftSerializedOutput } from './converter';
import { CraftMetaProvider, getCraftResolverForConfig } from './craftAdapter';
import { CraftInspector } from './CraftInspector';
import { CraftLayerTree } from './CraftLayerTree';

function CraftPalette({
  config,
  resolver,
  readOnly,
}: {
  config: Config;
  resolver: Record<string, React.ComponentType<any>>;
  readOnly?: boolean;
}) {
  const { connectors, actions, query } = useEditor();
  const [search, setSearch] = useState('');

  const grouped = useMemo(() => {
    const q = search.trim().toLowerCase();
    const used = new Set<string>();
    const sections: Array<{ key: string; title: string; items: string[] }> = [];

    for (const [catKey, cat] of Object.entries(config.categories || {})) {
      if (cat?.visible === false) continue;
      const items = (cat.components || []).filter((name) => {
        if (!(name in config.components)) return false;
        used.add(name);
        if (!q) return true;
        const label = String(config.components[name]?.label || name).toLowerCase();
        return label.includes(q) || name.toLowerCase().includes(q);
      });
      if (items.length > 0) {
        sections.push({ key: catKey, title: cat.title || catKey, items });
      }
    }

    const leftovers = Object.keys(config.components || {}).filter((name) => {
      if (used.has(name)) return false;
      if (!q) return true;
      const label = String(config.components[name]?.label || name).toLowerCase();
      return label.includes(q) || name.toLowerCase().includes(q);
    });
    if (leftovers.length > 0) {
      sections.push({ key: '_other', title: 'Components', items: leftovers });
    }
    return sections;
  }, [config, search]);

  const handleClickAdd = (compName: string) => {
    if (readOnly) return;
    const Comp = resolver[compName];
    if (!Comp) return;
    const defaultProps = { ...(config.components[compName]?.defaultProps || {}) };
    try {
      const tree = query.parseReactElement(React.createElement(Comp, defaultProps)).toNodeTree();
      actions.addNodeTree(tree, 'ROOT');
    } catch {
      // ignore invalid element creation
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="p-2.5 border-b border-border shrink-0">
        <div className="relative">
          <FiSearch className="w-3.5 h-3.5 text-fg-subtle absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search blocks..."
            className="w-full pl-8 pr-2.5 py-1.5 rounded-md border border-border bg-surface text-fg text-xs focus:outline-none focus:border-primary"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-3">
        {grouped.map((section) => (
          <div key={section.key} className="space-y-1.5">
            <h4 className="text-[10px] font-bold uppercase tracking-wider text-fg-subtle px-1">
              {section.title}
            </h4>
            <div className="space-y-1">
              {section.items.map((compName) => {
                const Comp = resolver[compName];
                const label = config.components[compName]?.label || compName;
                const defaultProps = { ...(config.components[compName]?.defaultProps || {}) };
                return (
                  <div
                    key={compName}
                    ref={(ref) => {
                      if (ref && Comp && !readOnly) {
                        connectors.create(ref, React.createElement(Comp, defaultProps));
                      }
                    }}
                    onClick={() => handleClickAdd(compName)}
                    className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border border-border bg-surface text-xs text-fg transition-colors ${
                      readOnly
                        ? 'opacity-60 cursor-not-allowed'
                        : 'hover:border-primary-border hover:bg-primary-soft/40 cursor-grab active:cursor-grabbing'
                    }`}
                    title={`Drag or click to add ${label}`}
                  >
                    <span className="truncate font-medium">{label}</span>
                    {!readOnly && <FiPlus className="w-3.5 h-3.5 text-primary shrink-0" />}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
        {grouped.length === 0 && (
          <p className="text-[11px] text-fg-subtle text-center py-4">No matching blocks</p>
        )}
      </div>
    </div>
  );
}

function CraftStudioToolbar({
  viewports,
  activeViewportIdx,
  setActiveViewportIdx,
  onSave,
  saving,
  saveLabel,
  readOnly,
  headerActions,
  headerTitle,
}: {
  viewports?: Viewports;
  activeViewportIdx: number;
  setActiveViewportIdx: (idx: number) => void;
  onSave?: (data: CraftSerializedNodes) => void | Promise<void>;
  saving?: boolean;
  saveLabel?: string;
  readOnly?: boolean;
  headerActions?: React.ReactNode;
  headerTitle?: React.ReactNode;
}) {
  const { canUndo, canRedo, actions, query } = useEditor((state, q) => ({
    canUndo: q.history.canUndo(),
    canRedo: q.history.canRedo(),
  }));

  const handleSave = () => {
    if (!onSave) return;
    const serialized = parseCraftSerializedOutput(query.serialize());
    onSave(serialized);
  };

  return (
    <div className="px-3 py-2 border-b border-border bg-surface flex flex-wrap items-center justify-between gap-2 shrink-0">
      <div className="flex items-center gap-2 min-w-0">
        {headerTitle}
        {!readOnly && (
          <div className="flex items-center gap-1 border border-border rounded-md bg-bg-subtle p-0.5">
            <button
              type="button"
              disabled={!canUndo}
              onClick={() => actions.history.undo()}
              className="p-1 rounded text-fg-muted hover:text-fg disabled:opacity-30 cursor-pointer"
              title="Undo"
            >
              <FiRotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={!canRedo}
              onClick={() => actions.history.redo()}
              className="p-1 rounded text-fg-muted hover:text-fg disabled:opacity-30 cursor-pointer"
              title="Redo"
            >
              <FiRotateCw className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {viewports && viewports.length > 0 && (
        <div className="flex items-center gap-0.5 bg-bg-subtle border border-border rounded-md p-0.5 overflow-x-auto">
          {viewports.map((vp, idx) => {
            const active = idx === activeViewportIdx;
            const wNum = typeof vp.width === 'number' ? vp.width : 9999;
            return (
              <button
                key={`${vp.label || vp.width}-${idx}`}
                type="button"
                onClick={() => setActiveViewportIdx(idx)}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-primary text-light'
                    : 'text-fg-muted hover:text-fg'
                }`}
                title={vp.label || String(vp.width)}
              >
                {wNum <= 480 ? (
                  <FiSmartphone className="w-3 h-3" />
                ) : wNum <= 900 ? (
                  <FiTablet className="w-3 h-3" />
                ) : (
                  <FiMonitor className="w-3 h-3" />
                )}
                <span className="hidden sm:inline">{vp.label || `${vp.width}px`}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="flex items-center gap-2 shrink-0">
        {headerActions}
        {onSave && !readOnly && (
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="magic-btn-primary px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            <FiSave className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : saveLabel || 'Save Changes'}</span>
          </button>
        )}
      </div>
    </div>
  );
}

export interface CraftStudioProps {
  config: Config;
  data: any;
  onChange?: (data: CraftSerializedNodes) => void;
  onSave?: (data: CraftSerializedNodes) => void | Promise<void>;
  saving?: boolean;
  saveLabel?: string;
  readOnly?: boolean;
  viewports?: Viewports;
  defaultViewportIndex?: number;
  metadata?: Record<string, any>;
  headerTitle?: React.ReactNode;
  headerActions?: React.ReactNode;
  canvasStyle?: React.CSSProperties;
  canvasClassName?: string;
  extraRightPanel?: React.ReactNode;
  extraLeftTab?: { label: string; content: React.ReactNode };
}

export function CraftStudio({
  config,
  data,
  onChange,
  onSave,
  saving = false,
  saveLabel,
  readOnly = false,
  viewports,
  defaultViewportIndex = 0,
  metadata = {},
  headerTitle,
  headerActions,
  canvasStyle,
  canvasClassName = '',
  extraRightPanel,
  extraLeftTab,
}: CraftStudioProps) {
  const resolver = useMemo(() => getCraftResolverForConfig(config), [config]);
  const initialJson = useMemo(() => ensureCraftSerializedJson(data, config), [data, config]);
  const [leftTab, setLeftTab] = useState<'blocks' | 'layers' | 'extra'>('blocks');
  const [activeViewportIdx, setActiveViewportIdx] = useState(defaultViewportIndex);
  const changeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const activeVp = viewports?.[activeViewportIdx];
  const frameWidthStyle = activeVp
    ? typeof activeVp.width === 'number'
      ? `${activeVp.width}px`
      : activeVp.width
    : '100%';

  return (
    <CraftMetaProvider isEditing={!readOnly} metadata={metadata} config={config}>
      <Editor
        enabled={!readOnly}
        resolver={resolver}
        onNodesChange={(query) => {
          if (!onChange) return;
          if (changeTimerRef.current) clearTimeout(changeTimerRef.current);
          changeTimerRef.current = setTimeout(() => {
            try {
              onChange(parseCraftSerializedOutput(query.serialize()));
            } catch {
              // ignore transient intermediate serialization errors
            }
          }, 120);
        }}
      >
        <div className="flex flex-col w-full h-full min-h-[600px] bg-bg text-fg">
          <CraftStudioToolbar
            viewports={viewports}
            activeViewportIdx={activeViewportIdx}
            setActiveViewportIdx={setActiveViewportIdx}
            onSave={onSave}
            saving={saving}
            saveLabel={saveLabel}
            readOnly={readOnly}
            headerTitle={headerTitle}
            headerActions={headerActions}
          />

          <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
            {/* LEFT: Blocks Palette / Layers */}
            <aside className="lg:col-span-2 border-r border-border bg-bg-subtle flex flex-col min-h-[240px] max-h-[calc(100vh-8rem)] overflow-hidden">
              <div className="flex border-b border-border bg-surface shrink-0">
                <button
                  type="button"
                  onClick={() => setLeftTab('blocks')}
                  className={`flex-1 py-2 text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer border-b-2 transition-colors ${
                    leftTab === 'blocks'
                      ? 'border-primary text-primary'
                      : 'border-transparent text-fg-muted hover:text-fg'
                  }`}
                >
                  <FiGrid className="w-3 h-3" />
                  Blocks
                </button>
                <button
                  type="button"
                  onClick={() => setLeftTab('layers')}
                  className={`flex-1 py-2 text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer border-b-2 transition-colors ${
                    leftTab === 'layers'
                      ? 'border-primary text-primary'
                      : 'border-transparent text-fg-muted hover:text-fg'
                  }`}
                >
                  <FiLayers className="w-3 h-3" />
                  Layers
                </button>
                {extraLeftTab && (
                  <button
                    type="button"
                    onClick={() => setLeftTab('extra')}
                    className={`flex-1 py-2 text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer border-b-2 transition-colors ${
                      leftTab === 'extra'
                        ? 'border-primary text-primary'
                        : 'border-transparent text-fg-muted hover:text-fg'
                    }`}
                  >
                    {extraLeftTab.label}
                  </button>
                )}
              </div>
              <div className="flex-1 min-h-0 overflow-hidden">
                {leftTab === 'blocks' && (
                  <CraftPalette config={config} resolver={resolver} readOnly={readOnly} />
                )}
                {leftTab === 'layers' && <CraftLayerTree readOnly={readOnly} />}
                {leftTab === 'extra' && extraLeftTab?.content}
              </div>
            </aside>

            {/* CENTER: Interactive Canvas */}
            <main className="lg:col-span-7 bg-bg-subtle magic-dot-bg overflow-auto p-4 flex justify-center items-start min-h-[460px] max-h-[calc(100vh-8rem)]">
              <div
                style={{ width: frameWidthStyle, maxWidth: '100%', ...canvasStyle }}
                className={`bg-surface text-fg border border-border rounded-lg shadow-sm min-h-[360px] transition-all duration-150 ${canvasClassName}`}
              >
                <Frame data={initialJson} />
              </div>
            </main>

            {/* RIGHT: Inspector */}
            <aside className="lg:col-span-3 border-l border-border bg-surface flex flex-col min-h-[260px] max-h-[calc(100vh-8rem)] overflow-hidden">
              {extraRightPanel}
              <div className="flex-1 min-h-0 overflow-hidden">
                <CraftInspector config={config} readOnly={readOnly} />
              </div>
            </aside>
          </div>
        </div>
      </Editor>
    </CraftMetaProvider>
  );
}
