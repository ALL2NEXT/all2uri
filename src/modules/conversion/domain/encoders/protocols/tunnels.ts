import type { EncoderContext } from "../context.ts";
import { list, put } from "../fields.ts";

export function wireguard({ proxy, field, text, query, finish }: EncoderContext): string | null {
  const privateKey = text(proxy, "private-key", "private_key"), publicKey = text(proxy, "public-key", "public_key");
  if (!privateKey || !publicKey) return null;
  query.publickey = publicKey; put(query, "presharedkey", field(proxy, "pre-shared-key", "preshared-key", "pre_shared_key"));
  const specialIps = new Set(["quic", "dns", "stun", "sip"]);
  const ipValues = list(field(proxy, "ip", "address"));
  const addresses = [
    ...ipValues.filter(value => !specialIps.has(value.toLowerCase())),
    ...list(field(proxy, "ipv6")),
  ];
  put(query, "address", addresses.join(","));
  put(query, "mtu", field(proxy, "mtu")); put(query, "reserved", list(field(proxy, "reserved")).join(","));
  put(query, "persistent_keepalive_interval", field(proxy, "persistent_keepalive_interval", "persistent-keepalive-interval"));
  for (const key of ["jc", "jmin", "jmax", "s1", "s2", "s3", "s4", "h1", "h2", "h3", "h4", "i1", "i2", "i3", "i4", "i5", "id", "header_protection_key", "content_padding_addition", "rekey_after_time", "rekey_timeout", "reject_after_time", "keepalive_timeout", "max_handshake_attempts", "random_trailers", "disable_cookies"]) put(query, key, field(proxy, key));
  const specialIp = ipValues.find(value => specialIps.has(value.toLowerCase()));
  if (specialIp) query.ip = specialIp;
  return finish("wireguard", privateKey);
}

export function masque({ proxy, field, text, query, finish, addTlsQuery, addTls }: EncoderContext): string | null {
  addTlsQuery();
  const profile = text(proxy, "profile") || "cloudflare";
  const privateKey = text(proxy, "private-key", "private_key");
  const publicKey = text(proxy, "public-key", "public_key");
  const ip = text(proxy, "ip"), ipv6 = text(proxy, "ipv6");
  if (profile !== "standard" && (!privateKey || !publicKey)) return null;
  if (!ip && !ipv6) return null;
  query.profile = profile;
  put(query, "vhttp", field(proxy, "vhttp") || "auto");
  put(query, "public_key", publicKey);
  put(query, "ip", ip); put(query, "ipv6", ipv6); put(query, "uri", field(proxy, "uri"));
  put(query, "mtu", field(proxy, "mtu"));
  put(query, "idle_timeout", field(proxy, "idle_timeout", "idle-timeout"));
  put(query, "keep_alive_period", field(proxy, "keep_alive_period", "keep-alive-period"));
  put(query, "network_list", list(field(proxy, "network_list", "network-list")).join(","));
  addTls();
  return finish("masque", privateKey);
}
