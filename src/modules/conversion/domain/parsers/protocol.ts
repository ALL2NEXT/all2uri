export function configProtocolName(rawType: string, version: string): string {
  const type = rawType.toLowerCase();
  if (type === "socks" && version === "4") return "socks4";
  if (type === "socks" && version === "4a") return "socks4a";
  if (type === "hysteria" && version === "2") return "hysteria2";
  return rawType;
}
