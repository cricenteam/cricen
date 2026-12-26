'use client';
import React, { useState } from 'react';
import { useEditor } from '@craftjs/core';
import {
  FiArrowDown,
  FiArrowUp,
  FiChevronDown,
  FiChevronRight,
  FiLayers,
  FiTrash2,
} from 'react-icons/fi';

function LayerNodeRow({
  nodeId,
  depth = 0,
  readOnly = false,
}: {
  nodeId: string;
  depth?: number;
  readOnly?: boolean;
}) {
  const [expanded, setExpanded] = useState(true);
  const { node, selectedId, actions } = useEditor((state) => ({
    node: state.nodes[nodeId],
    selectedId: Array.from(state.events.selected || [])[0] || null,
  }));

  if (!node) return null;

  const isSelected = selectedId === nodeId;
  const childIds = [
    ...(node.data.nodes || []),
    ...Object.values(node.data.linkedNodes || {}),
  ];
  const hasChildren = childIds.length > 0;
  const isSlot = Boolean(node.data.custom?.isSlot);
  const parentId = node.data.parent;
  const label = isSlot
    ? `slot: ${node.data.props?.slotName || node.data.displayName}`
    : node.data.displayName || node.data.custom?.label || node.data.name || nodeId;

  const handleMove = (delta: -1 | 1, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!parentId || isSlot) return;
    actions.move(nodeId, parentId, Math.max(0, delta > 0 ? 999 : 0));
  };

  return (
    <div>
      <div
        onClick={() => actions.selectNode(nodeId)}
        style={{ paddingLeft: `${8 + depth * 12}px` }}
        className={`group flex items-center justify-between gap-1 pr-2 py-1 text-[11px] rounded cursor-pointer transition-colors ${
          isSelected
            ? 'bg-primary-soft text-primary font-semibold'
            : isSlot
              ? 'text-fg-subtle hover:bg-surface-hover italic'
              : 'text-fg hover:bg-surface-hover'
        }`}
      >
        <div className="flex items-center gap-1 min-w-0">
          {hasChildren ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setExpanded((v) => !v);
              }}
              className="p-0.5 text-fg-subtle hover:text-fg cursor-pointer"
            >
              {expanded ? <FiChevronDown className="w-3 h-3" /> : <FiChevronRight className="w-3 h-3" />}
            </button>
          ) : (
            <span className="w-4 inline-block" />
          )}
          <FiLayers className={`w-3 h-3 shrink-0 ${isSlot ? 'opacity-40' : 'text-secondary'}`} />
          <span className="truncate">{label}</span>
        </div>

        {!readOnly && nodeId !== 'ROOT' && !isSlot && (
          <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={(e) => handleMove(-1, e)}
              className="p-0.5 text-fg-muted hover:text-fg cursor-pointer"
              title="Move to top"
            >
              <FiArrowUp className="w-2.5 h-2.5" />
            </button>
            <button
              type="button"
              onClick={(e) => handleMove(1, e)}
              className="p-0.5 text-fg-muted hover:text-fg cursor-pointer"
              title="Move to bottom"
            >
              <FiArrowDown className="w-2.5 h-2.5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                actions.delete(nodeId);
              }}
              className="p-0.5 text-fg-muted hover:text-primary cursor-pointer"
              title="Delete"
            >
              <FiTrash2 className="w-2.5 h-2.5" />
            </button>
          </div>
        )}
      </div>

      {hasChildren && expanded && (
        <div>
          {childIds.map((cid) => (
            <LayerNodeRow key={cid} nodeId={cid} depth={depth + 1} readOnly={readOnly} />
          ))}
        </div>
      )}
    </div>
  );
}

export function CraftLayerTree({ readOnly = false }: { readOnly?: boolean }) {
  return (
    <div className="p-2 overflow-y-auto h-full">
      <LayerNodeRow nodeId="ROOT" depth={0} readOnly={readOnly} />
    </div>
  );
}
