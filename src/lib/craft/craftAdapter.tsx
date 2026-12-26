'use client';
import React, { createContext, useContext, useMemo } from 'react';
import { Editor, Element, Frame, useEditor, useNode } from '@craftjs/core';
import { ComponentConfig, Config, CraftContextBridgeValue } from './types';
import { ensureCraftSerializedJson } from './converter';

const CraftMetaContext = createContext<{
  isEditing: boolean;
  metadata: Record<string, any>;
  config: Config | null;
}>({
  isEditing: false,
  metadata: {},
  config: null,
});

export function useCraftMeta() {
  return useContext(CraftMetaContext);
}

/**
 * Bridge hook used by custom fields (`puckFields.tsx`), inline text editors (`InlinePuckText.tsx`),
 * and action controls to inspect/update the currently selected or current Craft.js node safely.
 */
export function useCraftNodeBridge(): CraftContextBridgeValue {
  const { isEditing, metadata } = useCraftMeta();
  try {
    const editorHook = useEditor((state) => {
      const selectedId = Array.from(state.events.selected || [])[0] || null;
      return {
        selectedId,
        selectedProps: selectedId ? state.nodes[selectedId]?.data?.props || null : null,
      };
    });

    return {
      isEditing,
      metadata,
      selectedNodeId: editorHook.selectedId,
      getSelectedNodeProps: () => editorHook.selectedProps,
      updateNodeProp: (nodeId: string, propKey: string, value: any) => {
        if (!nodeId) return;
        editorHook.actions.setProp(nodeId, (props: Record<string, any>) => {
          props[propKey] = value;
        });
      },
      updateSelectedNodeProps: (patch: Record<string, any>) => {
        const sid = editorHook.selectedId;
        if (!sid) return;
        editorHook.actions.setProp(sid, (props: Record<string, any>) => {
          Object.assign(props, patch);
        });
      },
    };
  } catch {
    return {
      isEditing: false,
      metadata,
      selectedNodeId: null,
      getSelectedNodeProps: () => null,
      updateNodeProp: () => {},
      updateSelectedNodeProps: () => {},
    };
  }
}

/**
 * Craft.js canvas container representing a named slot inside a component
 * (equivalent to a Puck DropZone / slot field).
 */
export const CraftSlotContainer: React.FC<{
  slotName?: string;
  className?: string;
  children?: React.ReactNode;
}> = ({ slotName = 'content', className = '', children }) => {
  const {
    connectors: { connect },
    isOver,
  } = useNode((node) => ({
    isOver: node.events.hovered,
  }));
  const { isEditing } = useCraftMeta();
  const isEmpty = React.Children.count(children) === 0;

  if (!isEditing) {
    return <div className={className || undefined}>{children}</div>;
  }

  return (
    <div
      ref={(ref) => {
        if (ref) connect(ref);
      }}
      data-craft-slot={slotName}
      className={`${className} transition-colors ${
        isEmpty
          ? 'min-h-[42px] w-full flex items-center justify-center border border-dashed border-border/80 rounded-lg bg-bg-subtle/40 text-[11px] text-fg-subtle'
          : ''
      } ${isOver ? 'outline-1 outline-dashed outline-primary/60' : ''}`.trim()}
    >
      {isEmpty ? <span>Drop blocks into {slotName}</span> : children}
    </div>
  );
};

(CraftSlotContainer as any).craft = {
  displayName: 'Slot',
  rules: {
    canDrag: () => false,
    canDrop: () => true,
  },
};

/**
 * Craft.js root container wrapping `config.root.render`.
 */
export const CraftRootContainer: React.FC<Record<string, any> & { children?: React.ReactNode }> = ({
  children,
  ...props
}) => {
  const {
    connectors: { connect },
  } = useNode();
  const { isEditing, config } = useCraftMeta();
  const rootRender = config?.root?.render;

  const content = rootRender
    ? rootRender({ ...props, children, puck: { isEditing }, craft: { isEditing } })
    : children;

  if (!isEditing) {
    return <>{content}</>;
  }

  return (
    <div
      ref={(ref) => {
        if (ref) connect(ref);
      }}
      className="min-h-[260px] w-full"
    >
      {content}
    </div>
  );
};

(CraftRootContainer as any).craft = {
  displayName: 'Page Root',
  props: {},
  rules: {
    canDrag: () => false,
    canDrop: () => true,
  },
};

const resolverCache = new WeakMap<Config, Record<string, React.ComponentType<any>>>();

function wrapComponentAsCraft(compName: string, compConfig: ComponentConfig<any>): React.ComponentType<any> {
  const slotFieldKeys = Object.entries(compConfig.fields || {})
    .filter(([, fv]) => fv && typeof fv === 'object' && (fv as any).type === 'slot')
    .map(([fk]) => fk);

  const CraftWrappedBlock: React.FC<Record<string, any>> = (incomingProps) => {
    const {
      id: nodeId,
      connectors: { connect, drag },
      isSelected,
      isHovered,
    } = useNode((node) => ({
      isSelected: node.events.selected,
      isHovered: node.events.hovered,
    }));
    const { isEditing, metadata } = useCraftMeta();

    const mergedProps: Record<string, any> = {
      ...(compConfig.defaultProps || {}),
      ...incomingProps,
      id: nodeId,
    };

    // Provide slot renderer functions compatible with existing block components
    for (const slotKey of slotFieldKeys) {
      mergedProps[slotKey] = (slotRenderProps?: { className?: string; style?: React.CSSProperties }) => (
        <Element
          id={slotKey}
          is={CraftSlotContainer}
          slotName={slotKey}
          className={slotRenderProps?.className || ''}
          canvas
        />
      );
    }

    const renderContext = {
      isEditing,
      metadata,
      renderDropZone: ({ zone, className }: { zone: string; className?: string }) => (
        <Element id={zone} is={CraftSlotContainer} slotName={zone} className={className || ''} canvas />
      ),
    };

    mergedProps.puck = renderContext;
    mergedProps.craft = renderContext;

    const rendered = compConfig.render(mergedProps);

    if (!isEditing) {
      return rendered;
    }

    return (
      <div
        ref={(ref) => {
          if (ref) connect(drag(ref));
        }}
        data-craft-node={compName}
        data-craft-id={nodeId}
        className={`relative group/craftnode transition-shadow ${
          isSelected
            ? 'outline-2 outline-primary outline-offset-[-1px] z-10'
            : isHovered
              ? 'outline-1 outline-dashed outline-primary/60 outline-offset-[-1px]'
              : ''
        }`}
      >
        {(isSelected || isHovered) && (
          <div
            className={`pointer-events-none absolute -top-5 left-0 z-30 px-1.5 py-0.5 rounded-t text-[10px] font-semibold tracking-wide leading-none whitespace-nowrap ${
              isSelected
                ? 'bg-primary text-light'
                : 'bg-primary/80 text-light'
            }`}
          >
            {compConfig.label || compName}
          </div>
        )}
        {rendered}
      </div>
    );
  };

  CraftWrappedBlock.displayName = `Craft(${compName})`;

  (CraftWrappedBlock as any).craft = {
    displayName: compConfig.label || compName,
    props: { ...(compConfig.defaultProps || {}) },
    custom: {
      componentName: compName,
      label: compConfig.label || compName,
      fields: compConfig.fields || {},
      resolveFields: compConfig.resolveFields,
      inline: Boolean(compConfig.inline),
      slotFieldKeys,
    },
    rules: {
      canDrag: () => true,
      canDrop: () => true,
    },
  };

  return CraftWrappedBlock;
}

/**
 * Converts a `Config` (`{ root, categories, components }`) into a Craft.js `resolver` map.
 * Cached by config object reference so Craft.js never remounts nodes unnecessarily.
 */
export function getCraftResolverForConfig(config: Config): Record<string, React.ComponentType<any>> {
  const cached = resolverCache.get(config);
  if (cached) return cached;

  const resolver: Record<string, React.ComponentType<any>> = {
    CraftRootContainer,
    CraftSlotContainer,
  };

  for (const [compName, compConfig] of Object.entries(config.components || {})) {
    resolver[compName] = wrapComponentAsCraft(compName, compConfig);
  }

  resolverCache.set(config, resolver);
  return resolver;
}

/**
 * Read-only Craft.js renderer (`<Editor enabled={false}>`).
 * Automatically converts legacy Puck JSONB trees OR renders native Craft.js serialized JSON.
 */
export function CraftRender({
  config,
  data,
  metadata = {},
}: {
  config: Config;
  data: any;
  metadata?: Record<string, any>;
}) {
  const resolver = useMemo(() => getCraftResolverForConfig(config), [config]);
  const serializedJson = useMemo(() => ensureCraftSerializedJson(data, config), [data, config]);

  // Frame uses `data` only on mount; key ensures updates re-hydrate cleanly when serialized data changes.
  const frameKey = useMemo(() => {
    let hash = 0;
    for (let i = 0; i < serializedJson.length; i++) {
      hash = (hash * 31 + serializedJson.charCodeAt(i)) | 0;
    }
    return `cf-${serializedJson.length}-${hash}`;
  }, [serializedJson]);

  return (
    <CraftMetaContext.Provider value={{ isEditing: false, metadata, config }}>
      <Editor enabled={false} resolver={resolver}>
        <Frame key={frameKey} data={serializedJson} />
      </Editor>
    </CraftMetaContext.Provider>
  );
}

/**
 * Provides Craft.js metadata context inside editing studios.
 */
export function CraftMetaProvider({
  isEditing,
  metadata = {},
  config,
  children,
}: {
  isEditing: boolean;
  metadata?: Record<string, any>;
  config: Config;
  children: React.ReactNode;
}) {
  const value = useMemo(() => ({ isEditing, metadata, config }), [isEditing, metadata, config]);
  return <CraftMetaContext.Provider value={value}>{children}</CraftMetaContext.Provider>;
}
