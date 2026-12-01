import type { NodeSource } from "../../../../shared/model/proxy-node.ts";
import type { UriParseResult } from "./uri/helpers.ts";
import { parseShadowsocks } from "./uri/shadowsocks.ts";
import { parseStandard } from "./uri/standard.ts";
import { parseVmess } from "./uri/vmess.ts";

export function parseUriNode(uri: string, source: NodeSource, ordinal = 0): UriParseResult {
  const normalized = uri.trim().replace(/\\:\/\//g, "://").replace(/\\@/g, "@");
  const scheme = normalized.slice(0, normalized.indexOf(":")).toLowerCase();
  if (scheme === "vmess") return parseVmess(normalized, source, ordinal);
  if (scheme === "ss") return parseShadowsocks(normalized, source, ordinal);
  return parseStandard(normalized, source, ordinal);
}
