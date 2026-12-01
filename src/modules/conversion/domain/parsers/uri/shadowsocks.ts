import { diagnostic, type Diagnostic } from "../../../../../shared/model/diagnostic.ts";
import { createProxyNode, type NodeMap, type NodeSource } from "../../../../../shared/model/proxy-node.ts";

import { decodeBase64 } from "../../input/text.ts";
import { decode, numberPort, uriDiagnosticContext, type UriParseResult } from "./helpers.ts";

function parsePlugin(value: string | null): { plugin: string; options: NodeMap } | null {
  if (!value) return null;
  const parts = value.split(";").filter(Boolean);
  if (!parts.length) return null;
  const plugin = parts[0] === "obfs-local" ? "obfs" : parts[0];
  const options: NodeMap = {};
  for (const part of parts.slice(1)) {
    const index = part.indexOf("=");
    const key = index >= 0 ? part.slice(0, index) : part;
    const item = index >= 0 ? part.slice(index + 1) : true;
    if (key === "obfs") options.mode = item;
    else if (key === "obfs-host") options.host = item;
    else if (key === "tls") options.tls = true;
    else options[key] = item;
  }
  return { plugin, options };
}

export function parseShadowsocks(uri: string, source: NodeSource, ordinal: number): UriParseResult {
  const diagnostics: Diagnostic[] = [];
  const body = uri.slice("ss://".length);
  const fragmentIndex = body.indexOf("#");
  const name = fragmentIndex >= 0 ? decode(body.slice(fragmentIndex + 1)) : "";
  const main = fragmentIndex >= 0 ? body.slice(0, fragmentIndex) : body;
  const queryIndex = main.indexOf("?");
  const query = new URLSearchParams(queryIndex >= 0 ? main.slice(queryIndex + 1) : "");
  const endpoint = queryIndex >= 0 ? main.slice(0, queryIndex) : main;
  let credentials = "";
  let host = "";
  let portText = "";
  if (endpoint.includes("@")) {
    const at = endpoint.lastIndexOf("@");
    credentials = endpoint.slice(0, at);
    const authority = endpoint.slice(at + 1);
    const colon = authority.lastIndexOf(":");
    host = colon >= 0 ? authority.slice(0, colon) : authority;
    portText = colon >= 0 ? authority.slice(colon + 1) : "";
  } else {
    const decoded = decodeBase64(endpoint);
    if (!decoded) {
      diagnostics.push(diagnostic(uriDiagnosticContext(source), "invalid_ss_payload", "error", "Shadowsocks payload is not valid Base64."));
      return { node: null, diagnostics };
    }
    const at = decoded.lastIndexOf("@");
    const colon = decoded.lastIndexOf(":");
    if (at < 0 || colon < at) {
      diagnostics.push(diagnostic(uriDiagnosticContext(source), "invalid_ss_endpoint", "error", "Shadowsocks endpoint is invalid."));
      return { node: null, diagnostics };
    }
    credentials = decoded.slice(0, at);
    host = decoded.slice(at + 1, colon);
    portText = decoded.slice(colon + 1);
  }
  if (!credentials.includes(":")) {
    const decoded = decodeBase64(credentials);
    if (decoded) credentials = decoded;
  }
  const separator = credentials.indexOf(":");
  const cipher = separator >= 0 ? decode(credentials.slice(0, separator)) : "";
  const password = separator >= 0 ? decode(credentials.slice(separator + 1)) : "";
  const port = numberPort(portText);
  if (!host || port === null || !cipher || !password) {
    diagnostics.push(diagnostic(uriDiagnosticContext(source), "invalid_ss_fields", "error", "Shadowsocks requires cipher, password, server and port."));
    return { node: null, diagnostics };
  }
  const settings: NodeMap = { cipher, password };
  const plugin = parsePlugin(query.get("plugin"));
  if (plugin) { settings.plugin = plugin.plugin; settings["plugin-opts"] = plugin.options; }
  if (query.get("udp_over_tcp") || query.get("udp-over-tcp")) settings["udp-over-tcp"] = true;
  const node = createProxyNode({ protocol: "ss", name: name || `${host}:${port}`, server: host, port, settings, source, raw: uri, ordinal });
  return { node, diagnostics };
}
