'use client';
import React, { useEffect, useRef, useState } from 'react';
import { useGetPuck } from '@puckeditor/core';

interface LocatedNode {
    zone: string;
    index: number;
    item: any;
}

export function findNodeLocationById(data: any, targetId: string): LocatedNode | null {
    if (!data || !targetId) return null;

    const searchArray = (arr: any[], zoneKey: string): LocatedNode | null => {
        if (!Array.isArray(arr)) return null;
        for (let i = 0; i < arr.length; i++) {
            const node = arr[i];
            if (!node || typeof node !== 'object') continue;
            const nodeId = node.props?.id;
            if (nodeId === targetId) {
                return { zone: zoneKey, index: i, item: node };
            }
            for (const [k, v] of Object.entries(node.props || {})) {
                if (Array.isArray(v) && nodeId) {
                    const nested = searchArray(v, `${nodeId}:${k}`);
                    if (nested) return nested;
                }
            }
        }
        return null;
    };

    const inRoot = searchArray(data.content || [], 'default-zone');
    if (inRoot) return inRoot;

    for (const [zoneKey, zoneArr] of Object.entries(data.zones || {})) {
        if (Array.isArray(zoneArr)) {
            const found = searchArray(zoneArr, zoneKey);
            if (found) return found;
        }
    }
    return null;
}

interface InlinePuckTextProps {
    nodeId?: string;
    propKey: string;
    rawValue: string;
    renderedValue?: string;
    isEditing?: boolean;
    multiline?: boolean;
    placeholder?: string;
    className?: string;
}

function InlinePuckTextEditor({
    nodeId,
    propKey,
    rawValue,
    renderedValue,
    multiline = false,
    placeholder = 'Double-click to edit',
    className = '',
}: Omit<InlinePuckTextProps, 'isEditing'>) {
    const getPuck = useGetPuck();
    const [active, setActive] = useState(false);
    const [draft, setDraft] = useState(rawValue || '');
    const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);

    useEffect(() => {
        if (!active) setDraft(rawValue || '');
    }, [rawValue, active]);

    useEffect(() => {
        if (active && inputRef.current) {
            inputRef.current.focus();
            if ('select' in inputRef.current) {
                inputRef.current.select();
            }
        }
    }, [active]);

    const commit = () => {
        setActive(false);
        if (!nodeId || draft === (rawValue || '')) return;
        try {
            const store = getPuck();
            const loc = findNodeLocationById(store.appState.data, nodeId);
            if (!loc) return;
            store.dispatch({
                type: 'replace',
                destinationIndex: loc.index,
                destinationZone: loc.zone,
                data: {
                    ...loc.item,
                    props: {
                        ...(loc.item.props || {}),
                        [propKey]: draft,
                        id: loc.item.props?.id || nodeId,
                    },
                },
            });
        } catch {
            // ignore outside store
        }
    };

    if (active) {
        if (multiline) {
            return (
                <textarea
                    ref={inputRef as any}
                    value={draft}
                    rows={3}
                    onChange={(e) => setDraft(e.target.value)}
                    onBlur={commit}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => e.stopPropagation()}
                    onKeyDown={(e) => {
                        e.stopPropagation();
                        if (e.key === 'Escape') {
                            setDraft(rawValue || '');
                            setActive(false);
                        }
                    }}
                    className={`w-full min-w-[160px] rounded border border-sky-400 bg-white/95 dark:bg-slate-900/95 text-slate-900 dark:text-white px-2 py-1 text-inherit font-inherit outline-none ring-2 ring-sky-400/40 ${className}`}
                />
            );
        }
        return (
            <input
                ref={inputRef as any}
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={commit}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => {
                    e.stopPropagation();
                    if (e.key === 'Enter') {
                        e.preventDefault();
                        commit();
                    } else if (e.key === 'Escape') {
                        setDraft(rawValue || '');
                        setActive(false);
                    }
                }}
                className={`w-full min-w-[110px] rounded border border-sky-400 bg-white/95 dark:bg-slate-900/95 text-slate-900 dark:text-white px-2 py-0.5 text-inherit font-inherit outline-none ring-2 ring-sky-400/40 ${className}`}
            />
        );
    }

    const display = renderedValue !== undefined ? renderedValue : rawValue;
    return (
        <span
            onDoubleClick={(e) => {
                if (!nodeId) return;
                e.preventDefault();
                e.stopPropagation();
                setActive(true);
            }}
            title={nodeId ? 'Double-click to edit directly on canvas' : undefined}
            className={`cursor-text ${className}`}
        >
            {display || placeholder}
        </span>
    );
}

export function InlinePuckText(props: InlinePuckTextProps) {
    if (!props.isEditing || !props.nodeId) {
        return <>{props.renderedValue !== undefined ? props.renderedValue : props.rawValue}</>;
    }
    return (
        <InlinePuckTextEditor
            nodeId={props.nodeId}
            propKey={props.propKey}
            rawValue={props.rawValue}
            renderedValue={props.renderedValue}
            multiline={props.multiline}
            placeholder={props.placeholder}
            className={props.className}
        />
    );
}
