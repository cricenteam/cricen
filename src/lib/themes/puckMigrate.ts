import { PuckDataShape, normalizePuckData } from './types';

const ZONE_TO_SLOT_MAP: Record<string, Record<string, string>> = {
    TailwindSectionBox: { 'section-content': 'content' },
    ResponsiveSection: { 'section-content': 'content' },
    TailwindCardBox: { 'card-extra': 'extra' },
    TailwindFlexGridBox: { 'col-0': 'col_0', 'col-1': 'col_1', 'col-2': 'col_2', 'col-3': 'col_3' },
    ResponsiveGrid: { 'col-0': 'col_0', 'col-1': 'col_1', 'col-2': 'col_2', 'col-3': 'col_3' },
};

/**
 * Recursively migrates legacy Puck DropZone entries (`data.zones["id:zoneName"]`)
 * into Puck 0.24 native Slot field props (`item.props[slotName]`) so users get
 * native bidirectional drag-and-drop & collisionAxis sorting without losing saved pages.
 */
export function migrateLegacyZonesToSlots(raw: any): PuckDataShape {
    const clean = normalizePuckData(raw);
    const zonesCopy: Record<string, any[]> = { ...(clean.zones || {}) };
    const consumedKeys = new Set<string>();

    const migrateNodeList = (items: any[]): any[] => {
        if (!Array.isArray(items)) return [];
        return items.map((item) => {
            if (!item || typeof item !== 'object') return item;
            const props: Record<string, any> = { ...(item.props || {}) };
            const nodeId = props.id;
            const zoneMap = ZONE_TO_SLOT_MAP[item.type] || {};

            if (nodeId) {
                for (const [legacyZone, slotProp] of Object.entries(zoneMap)) {
                    const compoundKey = `${nodeId}:${legacyZone}`;
                    if (Array.isArray(zonesCopy[compoundKey])) {
                        if (!Array.isArray(props[slotProp]) || props[slotProp].length === 0) {
                            props[slotProp] = zonesCopy[compoundKey];
                        }
                        consumedKeys.add(compoundKey);
                    }
                }
            }

            // Recursively migrate any slot arrays already inside props
            for (const key of Object.keys(props)) {
                const val = props[key];
                if (Array.isArray(val) && val.some((x) => x && typeof x === 'object' && typeof x.type === 'string')) {
                    props[key] = migrateNodeList(val);
                }
            }

            return {
                ...item,
                props,
            };
        });
    };

    const migratedContent = migrateNodeList(clean.content || []);

    const remainingZones: Record<string, any[]> = {};
    for (const [k, v] of Object.entries(zonesCopy)) {
        if (!consumedKeys.has(k) && Array.isArray(v)) {
            remainingZones[k] = migrateNodeList(v);
        }
    }

    return {
        root: clean.root,
        content: migratedContent,
        zones: remainingZones,
    };
}
