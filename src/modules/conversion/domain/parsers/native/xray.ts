import { diagnostic, type Diagnostic } from "../../../../../shared/model/diagnostic.ts";
import type { NodeMap, NodeSource, ProxyNode } from "../../../../../shared/model/proxy-node.ts";
import { childLocation as childPath } from "../types.ts";
import {
  addUnknownExtensions, context, makeNode, mapTransport, move, networkName,
  object, objects, scalar, type RecordValue,
} from "./common.ts";

function mapXrayStream(settings: NodeMap, extensions: NodeMap, rawStream: unknown, protocolName: string): void {
  const stream = object(rawStream);
  const network = networkName(scalar(stream.network) || "tcp");
  const settingKey = network === "httpupgrade" ? "httpupgradeSettings"
    : network === "xhttp" ? "xhttpSettings" : `${network}Settings`;
  const rawTransport = object(stream[settingKey] ?? (network === "xhttp" ? stream.splithttpSettings : undefined));
  mapTransport(settings, extensions, network, rawTransport);

  const security = scalar(stream.security).toLowerCase();
  const tls = object(security === "reality" ? stream.realitySettings : stream.tlsSettings);
  if (security === "tls" || security === "reality") settings.tls = true;
  move(tls, settings, "serverName", "servername");
  move(tls, settings, "allowInsecure", "skip-cert-verify");
  move(tls, settings, "alpn");
  move(tls, settings, "fingerprint", "client-fingerprint");
  move(tls, settings, "pinnedPeerCertSha256", "fingerprint");
  if (security === "reality") {
    settings["reality-opts"] = {
      ...(tls.password !== undefined || tls.publicKey !== undefined ? { "public-key": tls.password ?? tls.publicKey } : {}),
      ...(tls.shortId !== undefined ? { "short-id": tls.shortId } : {}),
      ...(tls.keyShare !== undefined || tls.key_share !== undefined ? { key_share: tls.keyShare ?? tls.key_share } : {}),
    };
  }
  if (tls.echConfigList !== undefined) settings["ech-opts"] = { enabled: true, config: tls.echConfigList };
  const knownTls = new Set(["serverName", "allowInsecure", "alpn", "fingerprint", "pinnedPeerCertSha256", "password", "publicKey", "shortId", "keyShare", "key_share", "echConfigList"]);
  addUnknownExtensions(tls, knownTls, extensions, `stream.${security || "tls"}`);

  if (network === "tcp") {
    const tcp = rawTransport;
    const header = object(tcp.header);
    if (header.type && scalar(header.type) !== "none") settings.headerType = header.type;
    const headerRequest = object(header.request);
    const requestHeaders = object(headerRequest.headers);
    if (headerRequest.path !== undefined) extensions["stream.tcp.header.path"] = headerRequest.path;
    if (requestHeaders.Host !== undefined) extensions["stream.tcp.header.host"] = requestHeaders.Host;
    addUnknownExtensions(header, new Set(["type", "request"]), extensions, "stream.tcp.header");
    addUnknownExtensions(headerRequest, new Set(["path", "headers"]), extensions, "stream.tcp.header.request");
    addUnknownExtensions(requestHeaders, new Set(["Host"]), extensions, "stream.tcp.header.request.headers");
    addUnknownExtensions(tcp, new Set(["header"]), extensions, "stream.tcp");
  }

  const knownStreamFields = new Set([
    "network", "security", "tcpSettings", "rawSettings", "kcpSettings", "wsSettings", "httpSettings",
    "domainsocketSettings", "grpcSettings", "httpupgradeSettings", "splithttpSettings", "xhttpSettings",
    "quicSettings", "tlsSettings", "realitySettings",
  ]);
  if (protocolName === "hysteria") {
    knownStreamFields.add("hysteriaSettings");
    knownStreamFields.add("finalmask");
  }
  addUnknownExtensions(stream, knownStreamFields, extensions, "stream");
}

function endpoint(value: unknown): { server: string; port?: number } {
  const raw = scalar(value);
  if (!raw) return { server: "" };
  try {
    const parsed = new URL(raw.includes("://") ? raw : `http://${raw}`);
    return { server: parsed.hostname.replace(/^\[|\]$/g, ""), ...(parsed.port ? { port: Number(parsed.port) } : {}) };
  } catch {
    return { server: raw };
  }
}

export function normalizeXray(
  raw: RecordValue,
  source: NodeSource,
  ordinal: number,
  maxNodes: number,
  diagnostics: Diagnostic[],
): ProxyNode[] {
  // Xray 一个出站可能包含多个服务器或用户，分别生成节点并保留各自来源位置。
  const protocolName = scalar(raw.protocol).toLowerCase();
  const settings = object(raw.settings);
  const extensions: NodeMap = {};
  addUnknownExtensions(raw, new Set(["protocol", "settings", "streamSettings", "tag", "remarks", "name"]), extensions, "xray");
  const streamSettings = object(raw.streamSettings);
  const baseSettings: NodeMap = {};
  mapXrayStream(baseSettings, extensions, streamSettings, protocolName);
  const name = scalar(raw.remarks ?? raw.name ?? raw.tag);
  const create = (server: string, port: unknown, nodeSettings: NodeMap, location: string, rawNode: unknown, index: number, nodeExtensions: NodeMap = extensions) =>
    makeNode(protocolName === "shadowsocks" ? "ss" : protocolName === "hysteria" ? (scalar(settings.version) === "2" ? "hysteria2" : "hysteria") : protocolName,
      name, server, port, { ...baseSettings, ...nodeSettings }, { ...nodeExtensions }, rawNode,
      { ...source, location }, ordinal + index, diagnostics);

  if (protocolName === "wireguard") {
    const wireguardSettings: NodeMap = {};
    const wireguardExtensions = { ...extensions };
    move(settings, wireguardSettings, "secretKey", "private-key");
    move(settings, wireguardSettings, "address");
    move(settings, wireguardSettings, "mtu");
    move(settings, wireguardSettings, "reserved");
    addUnknownExtensions(settings, new Set(["secretKey", "address", "mtu", "reserved", "peers"]), wireguardExtensions, "settings");
    const peers = objects(settings.peers);
    const nodes: ProxyNode[] = [];
    peers.forEach((peer, peerIndex) => {
      if (nodes.length >= maxNodes) return;
      const addressValue = endpoint(peer.endpoint);
      const peerSettings: NodeMap = { ...wireguardSettings };
      const peerExtensions = { ...wireguardExtensions };
      move(peer, peerSettings, "publicKey", "public-key");
      move(peer, peerSettings, "preSharedKey", "pre-shared-key");
      move(peer, peerSettings, "keepAlive", "persistent_keepalive_interval");
      addUnknownExtensions(peer, new Set(["endpoint", "publicKey", "preSharedKey", "keepAlive"]), peerExtensions, `settings.peers[${peerIndex}]`);
      const node = create(addressValue.server, addressValue.port, peerSettings, childPath(source, `peers[${peerIndex}]`), { ...raw, peer }, peerIndex, peerExtensions);
      if (node) nodes.push(node);
    });
    return nodes;
  }

  if (protocolName === "hysteria") {
    const address = scalar(settings.address);
    const port = settings.port;
    const stream = object(streamSettings.hysteriaSettings);
    const mask = object(streamSettings.finalmask);
    const quicParams = object(mask.quicParams);
    const udpHop = object(quicParams.udpHop);
    const nodeSettings: NodeMap = { password: stream.auth };
    if (udpHop.ports !== undefined) nodeSettings.ports = udpHop.ports;
    const udp = objects(mask.udp).find(item => item.type === "salamander");
    if (udp) {
      nodeSettings.obfs = "salamander";
      nodeSettings["obfs-password"] = object(udp.settings).password;
    }
    const hysteriaExtensions = { ...extensions };
    addUnknownExtensions(settings, new Set(["version", "address", "port"]), hysteriaExtensions, "settings");
    addUnknownExtensions(stream, new Set(["auth"]), hysteriaExtensions, "stream.hysteria");
    addUnknownExtensions(mask, new Set(["quicParams", "udp"]), hysteriaExtensions, "stream.finalmask");
    addUnknownExtensions(quicParams, new Set(["udpHop"]), hysteriaExtensions, "stream.finalmask.quicParams");
    addUnknownExtensions(udpHop, new Set(["ports"]), hysteriaExtensions, "stream.finalmask.quicParams.udpHop");
    for (const [udpIndex, udpEntry] of objects(mask.udp).entries()) {
      if (udpEntry.type !== "salamander") hysteriaExtensions[`stream.finalmask.udp[${udpIndex}].type`] = udpEntry.type;
      addUnknownExtensions(udpEntry, new Set(["type", "settings"]), hysteriaExtensions, `stream.finalmask.udp[${udpIndex}]`);
      addUnknownExtensions(
        object(udpEntry.settings),
        udpEntry.type === "salamander" ? new Set(["password"]) : new Set(),
        hysteriaExtensions,
        `stream.finalmask.udp[${udpIndex}].settings`,
      );
    }
    const node = create(address, port, nodeSettings, source.location ?? "", raw, 0, hysteriaExtensions);
    return node ? [node] : [];
  }

  const serverCollection = protocolName === "vmess" || protocolName === "vless" ? "vnext" : "servers";
  const hasServerList = Array.isArray(settings[serverCollection]) && objects(settings[serverCollection]).length > 0;
  const standardSettingFields = hasServerList ? new Set([serverCollection]) : new Set([
    "vnext", "servers", "address", "port", "id", "alterId", "security", "encryption", "flow",
    "method", "password", "user", "pass",
  ]);
  addUnknownExtensions(settings, standardSettingFields, extensions, "settings");
  let servers = protocolName === "vmess" || protocolName === "vless" ? objects(settings.vnext) : objects(settings.servers);
  if (!servers.length && settings.address) servers = [settings];
  const nodes: ProxyNode[] = [];
  for (const [serverIndex, server] of servers.entries()) {
    const serverUsers = objects(server.users);
    const users = serverUsers.length ? serverUsers : [server];
    for (const [userIndex, user] of users.entries()) {
      if (nodes.length >= maxNodes) return nodes;
      const nodeSettings: NodeMap = {};
      move(server, nodeSettings, "method", "cipher");
      move(server, nodeSettings, "password");
      move(user, nodeSettings, "id", "uuid");
      move(user, nodeSettings, "alterId");
      move(user, nodeSettings, "security", "cipher");
      move(user, nodeSettings, "flow");
      move(user, nodeSettings, "encryption");
      move(user, nodeSettings, "pass", "password");
      move(user, nodeSettings, "user", "username");
      const nodeExtensions = { ...extensions };
      const knownServerFields = serverUsers.length ? new Set(["address", "port", "users", "method", "password"])
        : new Set(["address", "port", "users", "method", "password", "id", "alterId", "security", "encryption", "flow", "user", "pass"]);
      const knownUserFields = new Set(["id", "alterId", "security", "flow", "encryption", "pass", "user"]);
      if (server !== settings) addUnknownExtensions(server, knownServerFields, nodeExtensions, `settings.${serverCollection}[${serverIndex}]`);
      if (serverUsers.length) addUnknownExtensions(user, knownUserFields, nodeExtensions, `settings.${serverCollection}[${serverIndex}].users[${userIndex}]`);
      const node = create(
        scalar(server.address),
        server.port,
        nodeSettings,
        childPath(source, `${serverCollection}[${serverIndex}]${serverUsers.length ? `.users[${userIndex}]` : ""}`),
        { ...raw, server, user },
        nodes.length,
        nodeExtensions,
      );
      if (node) nodes.push(node);
    }
  }
  if (!nodes.length && servers.length === 0) {
    diagnostics.push(diagnostic(context(source, source.location ?? "", "native.parse"), "no_native_nodes", "warning", `Xray ${protocolName} settings did not contain a usable server.`));
  }
  return nodes;
}
