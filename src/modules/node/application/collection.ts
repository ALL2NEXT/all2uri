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
        if (!name?.trim() || name === row.name) return row;
        const node: ProxyNode = { ...row.node, name };
        const encoded = encode(node);
        const diagnosticsByKey = new Map(
          [...row.conversionDiagnostics, ...encoded.conversionDiagnostics].map(item => [
            [item.sourceId, item.stage, item.code, item.location, item.field, item.message].join("\u0000"),
            item,
          ]),
        );
        count++;
        return Object.freeze({
          ...row,
          ...encoded,
          conversionDiagnostics: [...diagnosticsByKey.values()],
          node,
          name,
        });
      });
      if (count > 0) rows = Object.freeze(updated);
      return count;
    },
  };
}

export type NodeCollection = ReturnType<typeof createNodeCollection>;
