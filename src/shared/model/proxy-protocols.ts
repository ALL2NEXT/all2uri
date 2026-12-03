import type { ProxyProtocol } from "./proxy-node.ts";

/** 各界面共用的代理协议选项。 */
export const PROXY_PROTOCOL_OPTIONS: ReadonlyArray<{
  value: ProxyProtocol;
  label: string;
}> = [
  { value: "vless", label: "VLESS" },
  { value: "vmess", label: "VMess" },
  { value: "ss", label: "Shadowsocks" },
  { value: "trojan", label: "Trojan" },
  { value: "hysteria2", label: "Hysteria2" },
  { value: "tuic", label: "TUIC" },
  { value: "anytls", label: "AnyTLS" },
  { value: "socks5", label: "SOCKS5" },
  { value: "socks4", label: "SOCKS4" },
  { value: "socks4a", label: "SOCKS4a" },
  { value: "socks", label: "SOCKS" },
  { value: "wireguard", label: "WireGuard" },
  { value: "naive", label: "NaiveProxy" },
  { value: "masque", label: "MASQUE" },
];
