import { migrateLegacyZonesToSlots } from 'src/lib/themes/puckMigrate';
import { CraftSerializedNode, CraftSerializedNodes, Config } from './types';

function safeParseJson(raw: any): any {
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }
  return raw;
}

/**
 * Checks whether a JSON value is already a Craft.js serialized node graph.
 */
export function isCraftSerializedNodes(raw: any): raw is CraftSerializedNodes {
  const obj = safeParseJson(raw);
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return false;
  const root = (obj as any).ROOT;
  if (!root || typeof root !== 'object') return false;
  return Boolean(
    root.type &&
      typeof root.type === 'object' &&
      typeof root.type.resolvedName === 'string' &&
      Array.isArray(root.nodes)
  );
}

/**
 * Checks whether a JSON value contains any renderable layout nodes
 * (either Craft.js serialized graph or legacy Puck `{ content: [...] }`).
 */
export function hasLayoutContent(raw: any): boolean {
  const obj = safeParseJson(raw);
  if (!obj || typeof obj !== 'object') return false;
  if (isCraftSerializedNodes(obj)) {
    const rootNodes = obj.ROOT?.nodes;
    return Array.isArray(rootNodes) && rootNodes.length > 0;
  }
  return Array.isArray(obj.content) && obj.content.length > 0;
}

/**
 * Flattens either a Craft.js serialized node map OR a legacy Puck `{ root, content, zones }`
 * structure into a simple array of `{ type, props }` objects for batch data resolvers,
 * preview fixture builders, and image asset scanners.
 */
export function extractAllLayoutNodes(raw: any): Array<{ type: string; props: Record<string, any> }> {
  const obj = safeParseJson(raw);
  if (!obj || typeof obj !== 'object') return [];

  if (isCraftSerializedNodes(obj)) {
    const out: Array<{ type: string; props: Record<string, any> }> = [];
    for (const [id, node] of Object.entries(obj)) {
      if (!node || typeof node !== 'object' || id === 'ROOT') continue;
      const resolvedName = node.type?.resolvedName;
      if (!resolvedName || resolvedName === 'CraftSlotContainer' || resolvedName === 'CraftRootContainer') {
        continue;
      }
      out.push({
        type: resolvedName,
        props: node.props && typeof node.props === 'object' ? node.props : {},
      });
    }
    return out;
  }

  const out: Array<{ type: string; props: Record<string, any> }> = [];
  const walk = (items: any, depth = 0) => {
    if (depth > 25 || !Array.isArray(items)) return;
    for (const item of items) {
      if (!item || typeof item !== 'object') continue;
      if (typeof item.type === 'string') {
        out.push({
          type: item.type,
          props: item.props && typeof item.props === 'object' ? item.props : {},
        });
      }
      if (item.props && typeof item.props === 'object') {
        for (const val of Object.values(item.props)) {
          if (Array.isArray(val) && val.some((x) => x && typeof x === 'object' && typeof x.type === 'string')) {
            walk(val, depth + 1);
          }
        }
      }
    }
  };
  walk(obj.content);
  if (obj.zones && typeof obj.zones === 'object') {
    for (const z of Object.values(obj.zones)) {
      walk(z, 1);
    }
  }
  return out;
}

/**
 * Generates a unique short node ID safe for Craft.js serialization.
 */
function makeId(prefix: string, used: Set<string>, counterRef: { n: number }): string {
  const clean = String(prefix || 'node').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'node';
  let candidate = `${clean}-${++counterRef.n}`;
  while (used.has(candidate)) {
    candidate = `${clean}-${++counterRef.n}`;
  }
  used.add(candidate);
  return candidate;
}

function getSlotFieldKeys(config?: Config): Map<string, Set<string>> {
  const map = new Map<string, Set<string>>();
  if (!config?.components) return map;
  for (const [name, comp] of Object.entries(config.components)) {
    const keys = new Set<string>();
    const fields = comp?.fields || {};
    for (const [fk, fv] of Object.entries(fields)) {
      if (fv && typeof fv === 'object' && (fv as any).type === 'slot') {
        keys.add(fk);
      }
    }
    if (keys.size > 0) map.set(name, keys);
  }
  return map;
}

/**
 * Converts a legacy Puck JSONB tree (`{ root, content, zones }`) into a valid
 * Craft.js serialized node graph (`{ ROOT: ..., ... }`).
 * If `raw` is already a Craft.js serialized graph, returns a shallow-validated copy.
 */
export function puckToCraftSerializedNodes(
  raw: any,
  config?: Config
): CraftSerializedNodes {
  const parsed = safeParseJson(raw);

  // Already serialized by Craft.js
  if (isCraftSerializedNodes(parsed)) {
    const out: CraftSerializedNodes = {};
    for (const [id, node] of Object.entries(parsed)) {
      if (!node || typeof node !== 'object') continue;
      const resolvedName = node.type?.resolvedName;
      if (!resolvedName) continue;
      // Ensure ROOT always points to CraftRootContainer
      if (id === 'ROOT') {
        out.ROOT = {
          ...node,
          type: { resolvedName: 'CraftRootContainer' },
          isCanvas: true,
          props: node.props && typeof node.props === 'object' ? { ...node.props } : {},
          nodes: Array.isArray(node.nodes) ? node.nodes.filter((nid) => typeof nid === 'string' && nid in parsed) : [],
          linkedNodes: node.linkedNodes && typeof node.linkedNodes === 'object' ? { ...node.linkedNodes } : {},
          parent: null,
        };
      } else {
        out[id] = {
          ...node,
          type: { resolvedName },
          isCanvas: Boolean(node.isCanvas),
          props: node.props && typeof node.props === 'object' ? { ...node.props } : {},
          nodes: Array.isArray(node.nodes) ? node.nodes.filter((nid) => typeof nid === 'string' && nid in parsed) : [],
          linkedNodes: node.linkedNodes && typeof node.linkedNodes === 'object' ? { ...node.linkedNodes } : {},
          parent: node.parent || 'ROOT',
        };
      }
    }
    return out;
  }

  // Convert legacy Puck format -> Craft.js node map
  const migrated = migrateLegacyZonesToSlots(parsed);
  const slotMap = getSlotFieldKeys(config);
  const knownComponents = config?.components || {};
  const nodes: CraftSerializedNodes = {};
  const usedIds = new Set<string>(['ROOT']);
  const counterRef = { n: 0 };

  const rootProps = {
    ...(config?.root?.defaultProps || {}),
    ...(migrated.root?.props || {}),
  };

  nodes.ROOT = {
    type: { resolvedName: 'CraftRootContainer' },
    isCanvas: true,
    props: rootProps,
    displayName: config?.root?.label || 'Page Root',
    custom: {},
    hidden: false,
    nodes: [],
    linkedNodes: {},
    parent: null,
  };

  const addItemList = (items: any[], parentId: string): string[] => {
    if (!Array.isArray(items)) return [];
    const childIds: string[] = [];

    for (const rawItem of items) {
      if (!rawItem || typeof rawItem !== 'object' || typeof rawItem.type !== 'string') continue;
      const compType = rawItem.type;
      if (config && !(compType in knownComponents)) continue;

      const compDef = knownComponents[compType];
      const rawProps: Record<string, any> = {
        ...(compDef?.defaultProps || {}),
        ...(rawItem.props || {}),
      };
      const rawId = typeof rawProps.id === 'string' && rawProps.id.trim() ? rawProps.id.trim() : '';
      const nodeId = rawId && !usedIds.has(rawId) ? (usedIds.add(rawId), rawId) : makeId(compType, usedIds, counterRef);

      const knownSlots = slotMap.get(compType) || new Set<string>();
      const cleanProps: Record<string, any> = {};
      const linkedNodes: Record<string, string> = {};

      for (const [pk, pv] of Object.entries(rawProps)) {
        if (pk === 'id') continue;
        const looksLikeSlot =
          knownSlots.has(pk) ||
          (Array.isArray(pv) && pv.length > 0 && pv.every((x) => x && typeof x === 'object' && typeof x.type === 'string'));

        if (looksLikeSlot) {
          const slotNodeId = makeId(`${nodeId}_${pk}`, usedIds, counterRef);
          nodes[slotNodeId] = {
            type: { resolvedName: 'CraftSlotContainer' },
            isCanvas: true,
            props: { slotName: pk },
            displayName: pk,
            custom: { isSlot: true },
            hidden: false,
            nodes: [],
            linkedNodes: {},
            parent: nodeId,
          };
          if (Array.isArray(pv)) {
            nodes[slotNodeId].nodes = addItemList(pv, slotNodeId);
          }
          linkedNodes[pk] = slotNodeId;
        } else {
          cleanProps[pk] = pv;
        }
      }

      // Ensure every declared slot field has a linked CraftSlotContainer even when empty
      for (const slotKey of knownSlots) {
        if (!linkedNodes[slotKey]) {
          const slotNodeId = makeId(`${nodeId}_${slotKey}`, usedIds, counterRef);
          nodes[slotNodeId] = {
            type: { resolvedName: 'CraftSlotContainer' },
            isCanvas: true,
            props: { slotName: slotKey },
            displayName: slotKey,
            custom: { isSlot: true },
            hidden: false,
            nodes: [],
            linkedNodes: {},
            parent: nodeId,
          };
          linkedNodes[slotKey] = slotNodeId;
        }
      }

      // Also absorb any remaining unmigrated legacy `data.zones["nodeId:zoneName"]`
      if (rawId && migrated.zones) {
        const prefix = `${rawId}:`;
        for (const [zKey, zArr] of Object.entries(migrated.zones)) {
          if (!zKey.startsWith(prefix) || !Array.isArray(zArr)) continue;
          const slotKey = zKey.slice(prefix.length);
          if (!slotKey || linkedNodes[slotKey]) continue;
          const slotNodeId = makeId(`${nodeId}_${slotKey}`, usedIds, counterRef);
          nodes[slotNodeId] = {
            type: { resolvedName: 'CraftSlotContainer' },
            isCanvas: true,
            props: { slotName: slotKey },
            displayName: slotKey,
            custom: { isSlot: true },
            hidden: false,
            nodes: addItemList(zArr, slotNodeId),
            linkedNodes: {},
            parent: nodeId,
          };
          linkedNodes[slotKey] = slotNodeId;
        }
      }

      const craftNode: CraftSerializedNode = {
        type: { resolvedName: compType },
        isCanvas: Object.keys(linkedNodes).length > 0,
        props: cleanProps,
        displayName: compDef?.label || compType,
        custom: {},
        hidden: false,
        nodes: [],
        linkedNodes,
        parent: parentId,
      };

      nodes[nodeId] = craftNode;
      childIds.push(nodeId);
    }

    return childIds;
  };

  nodes.ROOT.nodes = addItemList(migrated.content || [], 'ROOT');
  return nodes;
}

/**
 * Returns a JSON string safe to pass to Craft.js `<Frame data={json} />`.
 */
export function ensureCraftSerializedJson(raw: any, config?: Config): string {
  const nodes = puckToCraftSerializedNodes(raw, config);
  return JSON.stringify(nodes);
}

/**
 * Recursively interpolates `{{merge_tag}}` placeholders inside all string props of a
 * Craft.js serialized node graph without mutating the original object.
 */
export function interpolateCraftSerializedNodes(
  raw: any,
  replacements: Record<string, any> = {}
): any {
  const parsed = safeParseJson(raw);
  if (!isCraftSerializedNodes(parsed)) return raw;

  const replaceString = (val: string): string => {
    let out = val;
    for (const [k, v] of Object.entries(replacements)) {
      if (!k) continue;
      const needle = k.startsWith('{{') ? k : `{{${k}}}`;
      if (out.includes(needle)) {
        out = out.split(needle).join(v === null || v === undefined ? '' : String(v));
      }
    }
    return out;
  };

  const deepReplace = (value: any, depth = 0): any => {
    if (depth > 20 || value === null || value === undefined) return value;
    if (typeof value === 'string') return replaceString(value);
    if (Array.isArray(value)) return value.map((item) => deepReplace(item, depth + 1));
    if (typeof value === 'object') {
      const out: Record<string, any> = {};
      for (const [pk, pv] of Object.entries(value)) {
        out[pk] = deepReplace(pv, depth + 1);
      }
      return out;
    }
    return value;
  };

  const cloned: CraftSerializedNodes = {};
  for (const [nid, node] of Object.entries(parsed)) {
    if (!node || typeof node !== 'object') continue;
    cloned[nid] = {
      ...node,
      props: deepReplace(node.props || {}),
    };
  }
  return cloned;
}

/**
 * Normalizes a serialized Craft.js object (from `editor.serialize()`) into a plain object
 * suitable for storing in PostgreSQL JSONB columns (`puck_data`, `navbar_data`, etc.).
 */
export function parseCraftSerializedOutput(serialized: string | CraftSerializedNodes): CraftSerializedNodes {
  if (typeof serialized === 'string') {
    const parsed = safeParseJson(serialized);
    if (isCraftSerializedNodes(parsed)) return parsed;
  } else if (isCraftSerializedNodes(serialized)) {
    return serialized;
  }
  return puckToCraftSerializedNodes(null);
}
