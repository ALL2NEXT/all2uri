import type { Diagnostic } from "../../../../../shared/model/diagnostic.ts";
import type { NodeSource, ProxyNode } from "../../../../../shared/model/proxy-node.ts";

export interface UriParseResult {
  node: ProxyNode | null;
  diagnostics: Diagnostic[];
  ignored?: boolean;
}

export function decode(value: string): string {
  try { return decodeURIComponent(value); } catch { return value; }
}

export function uriDiagnosticContext(source: NodeSource) {
  return { sourceId: source.sourceId, stage: "uri.parse", ...(source.location ? { location: source.location } : {}) };
}

export function numberPort(value: string | number | undefined): number | null {
  const port = typeof value === "number" ? value : Number(value);
  return Number.isInteger(port) && port >= 1 && port <= 65535 ? port : null;
}
