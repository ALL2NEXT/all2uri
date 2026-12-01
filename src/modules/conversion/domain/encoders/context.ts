import type { NodeMap, ProxyProtocol } from "../../../../shared/model/proxy-node.ts";
import { bool, integer, list, put, type FieldReader } from "./fields.ts";
import { tlsQuery } from "./tls.ts";
import { transport } from "./transport.ts";

const percent = (value: string) => encodeURIComponent(value).replace(/[!'()]/g, c => "%" + c.charCodeAt(0).toString(16).toUpperCase());
function buildUri(scheme: string, server: string, port: number | string, name: string, credential: string, query: Record<string, string>, encoded = false) {
  let host = server.replace(/^\[|\]$/g, "");
  if (/[\s/?#@]/.test(host)) throw new Error("invalid_node_host");
  if (host.includes(":")) host = `[${host}]`;
  else host = new URL(`http://${host}`).hostname;
  const params = Object.entries(query).map(([key, value]) => `${percent(key)}=${percent(value)}`).join("&");
  return `${scheme}://${credential ? (encoded ? credential : percent(credential)) + "@" : ""}${host}:${port}${params ? "?" + params : ""}#${percent(name)}`;
}

export function createContext(proxy: NodeMap, type: ProxyProtocol, reader: FieldReader) {
  const { field, text } = reader;
  field(proxy, "type");
  field(proxy, "version");
  const server = text(proxy, "server");
  const port = integer(field(proxy, "port"));
  if (!server || port === undefined || port < 1 || port > 65535) return null;
  const name = text(proxy, "name") || `${type} ${server}:${port}`;
  const query: Record<string, string> = {};
  const addTlsQuery = () => Object.assign(query, tlsQuery(proxy, reader));
  const tlsOptions = () => ({
    sni: text(proxy, "servername", "sni", "server_name"),
    alpn: list(field(proxy, "alpn")).join(","),
    fingerprint: text(proxy, "client-fingerprint", "client_fingerprint"),
    insecure: bool(field(proxy, "skip-cert-verify", "skip_cert_verify", "allowInsecure", "insecure")),
  });
  const credentials = (username: string, password: string) => username ? (password ? `${username}:${password}` : username) : "";
  const addTls = () => {
    const { sni, alpn, fingerprint, insecure } = tlsOptions();
    put(query, "sni", sni); put(query, "alpn", alpn); put(query, "fp", fingerprint);
    if (insecure === true) query.allowInsecure = "1";
    return { sni, alpn, fingerprint, insecure };
  };
  const finish = (scheme: string, credential = "", actualPort: number | string = port, encoded = false) => buildUri(scheme, server, actualPort, name, credential, query, encoded);
  const transportQuery = () => transport(proxy, reader);
  return { proxy, type, reader, field, text, server, port, name, query, tlsOptions, addTlsQuery,
    credentials, addTls, finish, transportQuery };
}

export type EncoderContext = NonNullable<ReturnType<typeof createContext>>;
