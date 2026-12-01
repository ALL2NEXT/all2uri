import type { EncoderContext } from "../context.ts";
import { bool, put } from "../fields.ts";
import { hysteria2TlsQuery } from "../tls.ts";

export function hysteria2({ proxy, reader, field, text, query, finish, port }: EncoderContext): string | null {
  Object.assign(query, hysteria2TlsQuery(proxy, reader));
  const password = text(proxy, "password", "auth", "auth-str"); if (!password) return null;
  put(query, "sni", text(proxy, "servername", "sni", "server_name"));
  if (bool(field(proxy, "skip-cert-verify", "skip_cert_verify", "allowInsecure", "insecure")) === true) query.insecure = "1";
  put(query, "obfs", field(proxy, "obfs")); put(query, "obfs-password", field(proxy, "obfs-password", "obfs_password"));
  return finish("hysteria2", password, text(proxy, "ports") || port);
}

export function anytls({ proxy, field, text, query, finish, addTlsQuery, addTls }: EncoderContext): string | null {
  addTlsQuery();
  const password = text(proxy, "password"); if (!password) return null;
  addTls();
  for (const key of ["idle-session-check-interval", "idle-session-timeout", "min-idle-session", "max-idle-session"]) put(query, key.replace(/-/g, "_"), field(proxy, key, key.replace(/-/g, "_")));
  return finish("anytls", password);
}

export function tuic({ proxy, field, text, query, finish, addTlsQuery, addTls }: EncoderContext): string | null {
  addTlsQuery();
  const uuid = text(proxy, "uuid"); if (!uuid) return null;
  const password = text(proxy, "password", "token");
  addTls(); put(query, "congestion_control", field(proxy, "congestion-controller", "congestion_control")); put(query, "udp_relay_mode", field(proxy, "udp-relay-mode", "udp_relay_mode"));
  if (bool(field(proxy, "reduce-rtt", "reduce_rtt"))) query.reduce_rtt = "1";
  return finish("tuic", password ? `${uuid}:${password}` : uuid);
}

export function naive({ proxy, text, query, finish, addTlsQuery, tlsOptions, credentials }: EncoderContext): string | null {
  addTlsQuery();
  if (!text(proxy, "username", "user") || !text(proxy, "password")) return null;
  {
    const { sni, insecure } = tlsOptions();
    put(query, "sni", sni); if (insecure) query.allowInsecure = "1";
  }
  return finish("naive+https", credentials(text(proxy, "username", "user"), text(proxy, "password")));
}
