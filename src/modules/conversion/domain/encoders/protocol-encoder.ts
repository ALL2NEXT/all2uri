import type { NodeMap, ProxyProtocol } from "../../../../shared/model/proxy-node.ts";
import { createFieldReader } from "./fields.ts";
import { createContext, type EncoderContext } from "./context.ts";
import { socks, shadowsocks } from "./protocols/socks.ts";
import { vmess, vlessOrTrojan } from "./protocols/v2ray.ts";
import { hysteria2, anytls, tuic, naive } from "./protocols/authentication.ts";
import { wireguard, masque } from "./protocols/tunnels.ts";

const encoders: Record<ProxyProtocol, (context: EncoderContext) => string | null> = {
  socks, socks4: socks, socks4a: socks, socks5: socks, ss: shadowsocks,
  vmess, vless: vlessOrTrojan, trojan: vlessOrTrojan,
  hysteria2, anytls, tuic, naive, wireguard, masque,
};

export function encodeNodeWithReport(proxy: NodeMap, protocol: ProxyProtocol): {
  uri: string | null;
  encodedFields: string[];
} {
  const reader = createFieldReader(proxy);
  const context = createContext(proxy, protocol, reader);
  return { uri: context ? encoders[protocol](context) : null, encodedFields: reader.encodedFields() };
}
