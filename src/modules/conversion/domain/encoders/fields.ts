import type { NodeMap } from "../../../../shared/model/proxy-node.ts";

export function fieldKey(value: string): string {
  return value.toLowerCase().replace(/[-_]/g, "");
}

function fieldPath(parent: string, key: string): string {
  return parent ? `${parent}.${key}` : key;
}

export function map(value: unknown): NodeMap {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as NodeMap : {};
}

export function scalar(value: unknown): string {
  return typeof value === "string" || typeof value === "number" || typeof value === "boolean" ? String(value).trim() : "";
}
export function list(value: unknown): string[] {
  return (Array.isArray(value) ? value.map(scalar) : scalar(value).split(",")).filter(Boolean);
}
export function bool(value: unknown): boolean | undefined {
  const token = scalar(value).toLowerCase();
  if (["true", "1", "yes", "on"].includes(token)) return true;
  if (["false", "0", "no", "off"].includes(token)) return false;
  return undefined;
}
export function integer(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? Math.trunc(value) : /^-?\d+$/.test(scalar(value)) ? Number(value) : undefined;
}
export function put(query: Record<string, string>, key: string, value: unknown) {
  const result = scalar(value);
  if (result) query[key] = result;
}

export function createFieldReader(root: NodeMap) {
  const encoded = new Set<string>();
  const objectPaths = new WeakMap<object, string>([[root, ""]]);

  function mark(node: NodeMap, key: string, value: unknown): void {
    const path = fieldPath(objectPaths.get(node) ?? "", key);
    encoded.add(path);
    if (value !== null && typeof value === "object") objectPaths.set(value, path);
  }

  function markOption(node: NodeMap, fallback: string, key: string): void {
    encoded.add(fieldPath(objectPaths.get(node) ?? fallback, key));
  }

  function markTree(value: NodeMap): void {
    const path = objectPaths.get(value);
    if (!path) return;
    function visit(child: unknown, childPath: string) {
      if (child !== null && typeof child === "object" && !Array.isArray(child)) {
        const entries = Object.entries(child);
        if (!entries.length) encoded.add(childPath);
        for (const [key, nested] of entries) visit(nested, fieldPath(childPath, key));
      } else {
        encoded.add(childPath);
      }
    }
    visit(value, path);
  }

  function copyPath(source: NodeMap, target: NodeMap): void {
    const path = objectPaths.get(source);
    if (path) objectPaths.set(target, path);
  }

  function field(node: NodeMap, ...keys: string[]): unknown {
    for (const key of keys) {
      const actual = Object.keys(node).find(candidate => candidate.toLowerCase() === key.toLowerCase())
        ?? Object.keys(node).find(candidate => fieldKey(candidate) === fieldKey(key));
      if (actual !== undefined && node[actual] !== null && node[actual] !== undefined) {
        mark(node, actual, node[actual]);
        return node[actual];
      }
    }
    return undefined;
  }

  const text = (node: NodeMap, ...keys: string[]) => scalar(field(node, ...keys));

  return { field, text, markOption, markTree, copyPath, encodedFields: () => [...encoded] };
}

export type FieldReader = ReturnType<typeof createFieldReader>;
