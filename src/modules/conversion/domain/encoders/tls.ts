import type { NodeMap } from "../../../../shared/model/proxy-node.ts";
import { bool, list, map, put, type FieldReader } from "./fields.ts";

export function tlsQuery(proxy: NodeMap, { field }: FieldReader) {
  const query: Record<string, string> = {};
  const ech = map(field(proxy, "ech-opts", "ech_opts"));
  const enabled = bool(field(ech, "enable", "enabled")) ?? bool(field(proxy, "echEnabled"));
  if (enabled !== undefined) query.echEnabled = String(enabled);
  put(query, "echConfigList", field(ech, "config") ?? field(proxy, "echConfigList"));
  put(query, "echQueryServerName", field(ech, "query-server-name", "query_server_name") ?? field(proxy, "echQueryServerName"));
  put(query, "certificate", field(proxy, "certificate", "cert"));
  const fragment = bool(field(proxy, "fragment"));
  if (fragment !== undefined) query.fragment = String(fragment);
  put(query, "fragment_fallback_delay", field(proxy, "fragment_fallback_delay", "fragment-fallback-delay"));
  const recordFragment = bool(field(proxy, "record_fragment", "record-fragment"));
  if (recordFragment !== undefined) query.record_fragment = String(recordFragment);
  put(query, "pinSHA256", field(proxy, "fingerprint"));
  put(query, "certificate_public_key_sha256", list(field(proxy, "certificate-public-key-sha256", "certificate_public_key_sha256")).join(","));
  put(query, "minVersion", field(proxy, "tls-min-version", "min-version", "min_version"));
  put(query, "maxVersion", field(proxy, "tls-max-version", "max-version", "max_version"));
  return query;
}
export function hysteria2TlsQuery(proxy: NodeMap, { field }: FieldReader) {
  const query: Record<string, string> = {};
  const ech = map(field(proxy, "ech-opts", "ech_opts"));
  const enabled = bool(field(ech, "enable", "enabled")) ?? bool(field(proxy, "echEnabled"));
  const config = field(ech, "config") ?? field(proxy, "echConfigList", "ech");
  if (config && enabled !== false) put(query, "ech", config);
  put(query, "pinSHA256", field(proxy, "fingerprint"));
  return query;
}
