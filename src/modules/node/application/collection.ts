import type { ProxyNode } from "../../../shared/model/proxy-node.ts";
import type { NodeRow } from "../domain/model.ts";

export type RenameEncoder = (node: ProxyNode) => Pick<NodeRow, "uri" | "conversionStatus" | "conversionDiagnostics">;

export function createNodeCollection() {
  let rows: readonly NodeRow[] = Object.freeze([]);

  return {
    list: () => rows,
    replace(entries: readonly NodeRow[]): void {
      rows = Object.freeze(entries.map(entry => Object.freeze({ ...entry })));
    },
    remove(ids: readonly string[]): void {
      const removed = new Set(ids);
      rows = Object.freeze(rows.filter(row => !removed.has(row.id)));
    },
    rename(names: ReadonlyMap<string, string>, encode: RenameEncoder): number {
      let count = 0;
      const updated = rows.map(row => {
        const name = names.get(row.id);
        if (!name || name === row.name) return row;
        const node: ProxyNode = { ...row.node, name };
        const encoded = encode(node);
        count++;
        return Object.freeze({ ...row, ...encoded, node, name });
      });
      if (count > 0) rows = Object.freeze(updated);
      return count;
    },
  };
}

export type NodeCollection = ReturnType<typeof createNodeCollection>;
