'use client';
import React from 'react';
import { useEditor } from '@craftjs/core';
import {
  FiAlignCenter,
  FiAlignLeft,
  FiAlignRight,
  FiArrowDown,
  FiArrowUp,
  FiCopy,
  FiPlus,
  FiTrash2,
} from 'react-icons/fi';
import { BlockField, Config } from './types';

function renderFieldControl(opts: {
  name: string;
  field: BlockField;
  value: any;
  onChange: (nextVal: any) => void;
  readOnly?: boolean;
}): React.ReactNode {
  const { name, field, value, onChange, readOnly } = opts;
  if (!field || field.type === 'slot') return null;
  const label = field.label || name;

  if (field.type === 'text') {
    return (
      <label key={name} className="block space-y-1">
        <span className="text-[11px] font-medium text-fg-muted">{label}</span>
        <input
          type="text"
          disabled={readOnly}
          value={value ?? ''}
          placeholder={field.placeholder}
          onChange={(e) => onChange(e.target.value)}
          className="w-full px-2.5 py-1.5 rounded-md border border-border bg-surface text-fg text-xs focus:outline-none focus:border-primary"
        />
      </label>
    );
  }

  if (field.type === 'textarea') {
    return (
      <label key={name} className="block space-y-1">
        <span className="text-[11px] font-medium text-fg-muted">{label}</span>
        <textarea
          rows={3}
          disabled={readOnly}
          value={value ?? ''}
          placeholder={field.placeholder}
          onChange={(e) => onChange(e.target.value)}
          className="w-full px-2.5 py-1.5 rounded-md border border-border bg-surface text-fg text-xs focus:outline-none focus:border-primary resize-y"
        />
      </label>
    );
  }

  if (field.type === 'number') {
    return (
      <label key={name} className="block space-y-1">
        <span className="text-[11px] font-medium text-fg-muted">{label}</span>
        <input
          type="number"
          disabled={readOnly}
          value={value ?? ''}
          min={field.min}
          max={field.max}
          step={field.step ?? 'any'}
          onChange={(e) => {
            const raw = e.target.value;
            onChange(raw === '' ? undefined : Number(raw));
          }}
          className="w-full px-2.5 py-1.5 rounded-md border border-border bg-surface text-fg text-xs font-mono focus:outline-none focus:border-primary"
        />
      </label>
    );
  }

  if (field.type === 'select') {
    return (
      <label key={name} className="block space-y-1">
        <span className="text-[11px] font-medium text-fg-muted">{label}</span>
        <select
          disabled={readOnly}
          value={value === undefined || value === null ? '' : String(value)}
          onChange={(e) => {
            const matched = (field.options || []).find((o) => String(o.value) === e.target.value);
            onChange(matched ? matched.value : e.target.value);
          }}
          className="w-full px-2 py-1.5 rounded-md border border-border bg-surface text-fg text-xs focus:outline-none focus:border-primary"
        >
          {(field.options || []).map((opt, idx) => (
            <option key={`${String(opt.value)}-${idx}`} value={String(opt.value)}>
              {opt.label}
            </option>
          ))}
        </select>
      </label>
    );
  }

  if (field.type === 'radio') {
    return (
      <div key={name} className="space-y-1">
        <span className="block text-[11px] font-medium text-fg-muted">{label}</span>
        <div className="flex flex-wrap gap-1">
          {(field.options || []).map((opt, idx) => {
            const active = String(value) === String(opt.value);
            return (
              <button
                key={`${String(opt.value)}-${idx}`}
                type="button"
                disabled={readOnly}
                onClick={() => onChange(opt.value)}
                className={`px-2 py-1 rounded border text-[11px] font-medium cursor-pointer transition-colors ${
                  active
                    ? 'bg-primary text-light border-primary'
                    : 'bg-surface text-fg-muted border-border hover:bg-surface-hover hover:text-fg'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (field.type === 'custom' && typeof field.render === 'function') {
    return (
      <div key={name} className="space-y-1">
        {field.render({
          field,
          name,
          value,
          onChange,
          readOnly,
        })}
      </div>
    );
  }

  if (field.type === 'object' && field.objectFields) {
    const objVal = value && typeof value === 'object' ? value : {};
    return (
      <div key={name} className="rounded-lg border border-border bg-bg-subtle p-2.5 space-y-2">
        <span className="block text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
          {label}
        </span>
        {Object.entries(field.objectFields).map(([subKey, subField]) =>
          renderFieldControl({
            name: subKey,
            field: subField,
            value: objVal[subKey],
            readOnly,
            onChange: (nextSub) => onChange({ ...objVal, [subKey]: nextSub }),
          })
        )}
      </div>
    );
  }

  if (field.type === 'array' && field.arrayFields) {
    const items: any[] = Array.isArray(value) ? value : [];
    const buildDefaultItem = (idx: number) => {
      if (typeof field.defaultItemProps === 'function') return { ...field.defaultItemProps(idx) };
      if (field.defaultItemProps && typeof field.defaultItemProps === 'object') {
        return JSON.parse(JSON.stringify(field.defaultItemProps));
      }
      return {};
    };
    return (
      <div key={name} className="rounded-lg border border-border bg-bg-subtle p-2.5 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
            {label} ({items.length})
          </span>
          {!readOnly && (!field.max || items.length < field.max) && (
            <button
              type="button"
              onClick={() => onChange([...items, buildDefaultItem(items.length)])}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-primary text-light text-[10px] font-semibold cursor-pointer"
            >
              <FiPlus className="w-3 h-3" />
              Add
            </button>
          )}
        </div>

        <div className="space-y-2">
          {items.map((item, idx) => {
            const summary = field.getItemSummary
              ? field.getItemSummary(item, idx)
              : `Item #${idx + 1}`;
            return (
              <div
                key={idx}
                className="rounded-md border border-border bg-surface p-2 space-y-2"
              >
                <div className="flex items-center justify-between gap-2 pb-1 border-b border-border/60">
                  <span className="text-[11px] font-semibold text-fg truncate">
                    {summary}
                  </span>
                  {!readOnly && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => {
                          const next = [...items];
                          [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                          onChange(next);
                        }}
                        className="p-0.5 text-fg-muted hover:text-fg disabled:opacity-30 cursor-pointer"
                        title="Move up"
                      >
                        <FiArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === items.length - 1}
                        onClick={() => {
                          const next = [...items];
                          [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                          onChange(next);
                        }}
                        className="p-0.5 text-fg-muted hover:text-fg disabled:opacity-30 cursor-pointer"
                        title="Move down"
                      >
                        <FiArrowDown className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onChange(items.filter((_, i) => i !== idx))}
                        className="p-0.5 text-fg-muted hover:text-primary cursor-pointer"
                        title="Remove"
                      >
                        <FiTrash2 className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
                <div className="space-y-2">
                  {Object.entries(field.arrayFields).map(([fk, fv]) =>
                    renderFieldControl({
                      name: fk,
                      field: fv,
                      value: item?.[fk],
                      readOnly,
                      onChange: (nextVal) => {
                        const next = items.map((it, i) =>
                          i === idx ? { ...(it || {}), [fk]: nextVal } : it
                        );
                        onChange(next);
                      },
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return null;
}

export function CraftInspector({
  config,
  readOnly = false,
}: {
  config: Config;
  readOnly?: boolean;
}) {
  const { selected, actions, query } = useEditor((state, q) => {
    const [currentNodeId] = Array.from(state.events.selected || []);
    if (!currentNodeId || !state.nodes[currentNodeId]) return { selected: null };
    const node = state.nodes[currentNodeId];
    const parentId = node.data.parent;
    const parentNode = parentId ? state.nodes[parentId] : null;
    const siblingIds = parentNode ? parentNode.data.nodes || [] : [];
    const index = siblingIds.indexOf(currentNodeId);
    const isDeletable = currentNodeId !== 'ROOT' && q.node(currentNodeId).isDeletable();
    return {
      selected: {
        id: currentNodeId,
        displayName: node.data.displayName || node.data.custom?.label || node.data.name,
        componentName: node.data.custom?.componentName || node.data.name,
        props: node.data.props || {},
        fields: node.data.custom?.fields || (currentNodeId === 'ROOT' ? config.root?.fields || {} : {}),
        resolveFields: node.data.custom?.resolveFields,
        parentId,
        index,
        siblingCount: siblingIds.length,
        isDeletable,
      },
    };
  });

  if (!selected) {
    return (
      <div className="p-4 text-center text-xs text-fg-subtle space-y-2">
        <p className="font-medium text-fg-muted">No block selected</p>
        <p>Click any block on the canvas or in the Layers tab to edit its properties.</p>
      </div>
    );
  }

  let activeFields: Record<string, BlockField> = selected.fields || {};
  if (typeof selected.resolveFields === 'function') {
    try {
      activeFields = selected.resolveFields(
        { type: selected.componentName, props: selected.props },
        { fields: selected.fields, appState: { data: {} } }
      ) || activeFields;
    } catch {
      // Fallback to static fields if resolveFields expects unavailable store data
    }
  }

  const handleMoveSibling = (delta: -1 | 1) => {
    if (!selected.parentId) return;
    const targetIdx = selected.index + delta;
    if (targetIdx < 0 || targetIdx >= selected.siblingCount) return;
    const moveIdx = delta > 0 ? targetIdx + 1 : targetIdx;
    try {
      actions.move(selected.id, selected.parentId, moveIdx);
    } catch {
      // Ignore invalid drop target
    }
  };

  const handleDuplicate = () => {
    if (!selected.parentId || selected.id === 'ROOT') return;
    try {
      const nodeTree = query.node(selected.id).toNodeTree();
      const parsedComp = nodeTree.nodes[nodeTree.rootNodeId];
      if (!parsedComp) return;
      const compType = parsedComp.data.type;
      const clonedProps = JSON.parse(JSON.stringify(parsedComp.data.props || {}));
      const newElement = React.createElement(compType, clonedProps);
      const freshTree = query.parseReactElement(newElement).toNodeTree();
      actions.addNodeTree(freshTree, selected.parentId, selected.index + 1);
    } catch {
      // Silently ignore if node contains non-serializable props
    }
  };

  const handleQuickAlign = (align: 'left' | 'center' | 'right') => {
    const textCls = align === 'center' ? 'text-center' : align === 'right' ? 'text-right' : 'text-left';
    const selfCls =
      align === 'center'
        ? 'self-center mx-auto'
        : align === 'right'
          ? 'self-end ml-auto'
          : 'self-start mr-auto';
    const flexJustify =
      align === 'center' ? 'justify-center' : align === 'right' ? 'justify-end' : 'justify-start';
    actions.setProp(selected.id, (props: Record<string, any>) => {
      if ('align' in props || 'align' in activeFields) props.align = align;
      if ('textAlignClass' in props || 'textAlignClass' in activeFields) props.textAlignClass = textCls;
      if ('selfAlignClass' in props || 'selfAlignClass' in activeFields) props.selfAlignClass = selfCls;
      if ('justifyContent' in props || 'justifyContent' in activeFields) props.justifyContent = flexJustify;
    });
  };

  const fieldEntries = Object.entries(activeFields).filter(
    ([, fv]) => fv && typeof fv === 'object' && (fv as any).type !== 'slot'
  );

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="p-3 border-b border-border bg-bg-subtle space-y-2 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-fg truncate">{selected.displayName}</div>
            <div className="text-[10px] font-mono text-fg-subtle truncate">{selected.componentName}</div>
          </div>
          {!readOnly && selected.isDeletable && (
            <button
              type="button"
              onClick={() => actions.delete(selected.id)}
              className="p-1.5 rounded border border-border bg-surface text-fg-muted hover:text-primary hover:border-primary-border cursor-pointer"
              title="Delete block"
            >
              <FiTrash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {!readOnly && selected.id !== 'ROOT' && (
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={selected.index <= 0}
                onClick={() => handleMoveSibling(-1)}
                className="p-1 rounded border border-border bg-surface text-fg-muted hover:text-fg disabled:opacity-30 cursor-pointer"
                title="Move up"
              >
                <FiArrowUp className="w-3 h-3" />
              </button>
              <button
                type="button"
                disabled={selected.index >= selected.siblingCount - 1}
                onClick={() => handleMoveSibling(1)}
                className="p-1 rounded border border-border bg-surface text-fg-muted hover:text-fg disabled:opacity-30 cursor-pointer"
                title="Move down"
              >
                <FiArrowDown className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={handleDuplicate}
                className="p-1 rounded border border-border bg-surface text-fg-muted hover:text-fg cursor-pointer"
                title="Duplicate block"
              >
                <FiCopy className="w-3 h-3" />
              </button>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => handleQuickAlign('left')}
                className="p-1 rounded border border-border bg-surface text-fg-muted hover:text-fg cursor-pointer"
                title="Align left"
              >
                <FiAlignLeft className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => handleQuickAlign('center')}
                className="p-1 rounded border border-border bg-surface text-fg-muted hover:text-fg cursor-pointer"
                title="Align center"
              >
                <FiAlignCenter className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => handleQuickAlign('right')}
                className="p-1 rounded border border-border bg-surface text-fg-muted hover:text-fg cursor-pointer"
                title="Align right"
              >
                <FiAlignRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {fieldEntries.length === 0 ? (
          <p className="text-[11px] text-fg-subtle italic">No editable fields for this block.</p>
        ) : (
          fieldEntries.map(([key, field]) =>
            renderFieldControl({
              name: key,
              field,
              value: selected.props[key],
              readOnly,
              onChange: (nextVal) => {
                actions.setProp(selected.id, (props: Record<string, any>) => {
                  props[key] = nextVal;
                });
              },
            })
          )
        )}
      </div>
    </div>
  );
}
