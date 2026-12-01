import type { EncoderContext } from "../context.ts";
import { bool, map, scalar } from "../fields.ts";
import { encodeBase64 } from "../../input/text.ts";

export function socks({ type, proxy, text, finish, credentials }: EncoderContext): string | null {
  return finish(type === "socks" ? "socks5" : type, credentials(text(proxy, "username"), text(proxy, "password")));
}

export function shadowsocks({ proxy, reader, field, text, query, finish, port }: EncoderContext): string | null {
  const password = text(proxy, "password"), cipher = text(proxy, "cipher", "method");
  if (!password || !cipher) return null;
  const plugin = text(proxy, "plugin");
  if (plugin) {
    const normalized = plugin === "obfs" ? "obfs-local" : plugin;
    const options: string[] = [];
    const pluginOptions = map(field(proxy, "plugin-opts", "plugin_opts"));
    for (const [key, value] of Object.entries(pluginOptions)) {
      const option = scalar(value);
      if (!option) continue;
      if (normalized === "obfs-local" && key === "mode") options.push(`obfs=${option}`);
      else if (normalized === "obfs-local" && key === "host") options.push(`obfs-host=${option}`);
      else if (key === "tls" && bool(value)) options.push("tls");
      else if (key === "mux" && bool(value)) options.push("mux=8");
      else options.push(`${key}=${option}`);
      reader.markOption(pluginOptions, "plugin-opts", key);
    }
    query.plugin = [normalized, ...options].join(";");
  }
  if (bool(field(proxy, "udp-over-tcp", "udp_over_tcp"))) query.udp_over_tcp = "1";
  return finish("ss", encodeBase64(`${cipher === "dummy" ? "none" : cipher}:${password}`).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""), port, true);
}
