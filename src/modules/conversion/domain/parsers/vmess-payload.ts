import type { NodeMap } from "../../../../shared/model/proxy-node.ts";

function scalar(value: unknown): string {
  return ["string", "number", "boolean"].includes(typeof value) ? String(value).trim() : "";
}

export function vmessPayloadSettings(payload: NodeMap, input: "uri" | "config"): NodeMap {
  const uri = input === "uri";
  const tls = uri ? (typeof payload.tls === "string" ? payload.tls : "") : scalar(payload.tls);
  const settings: NodeMap = {
    uuid: uri ? String(payload.id ?? "") : payload.id,
    alterId: Number(payload.aid ?? 0),
    cipher: uri ? String(payload.scy ?? "auto") : scalar(payload.scy) || "auto",
    headerType: uri ? String(payload.type ?? "none") : scalar(payload.type) || "none",
  };
  if (payload.tls === true || ["tls", "reality"].includes(tls.toLowerCase())) settings.tls = true;
  if (payload.sni) settings.sni = payload.sni;
  if (payload.alpn) settings.alpn = payload.alpn;
  if (payload.fp) settings["client-fingerprint"] = payload.fp;
  if (payload.allowInsecure !== undefined) settings["skip-cert-verify"] = payload.allowInsecure;
  if (payload.packetEncoding !== undefined) settings["packet-encoding"] = payload.packetEncoding;
  if (uri && payload.xhttpOptions !== undefined) settings["xhttp-opts"] = payload.xhttpOptions;
  return settings;
}
