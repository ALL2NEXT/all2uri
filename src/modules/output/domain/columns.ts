import { PROXY_PROTOCOL_OPTIONS } from "../../../shared/model/proxy-protocols.ts";

export const OUTPUT_PROTOCOLS = PROXY_PROTOCOL_OPTIONS;

export const OUTPUT_COLUMN_DEFAULT_WIDTHS: Record<string, number> = {
  index: 64,
  name: 360,
  protocol: 100,
  securityLayer: 100,
  transport: 112,
  conversionStatus: 132,
  server: 190,
  port: 72,
  entryIp: 190,
  entryRegion: 130,
  entryType: 88,
  exitIp: 170,
  exitRegion: 130,
  exitType: 88,
  rtt: 110,
  loss: 96,
  http: 120,
  average: 140,
  peak: 140,
  perSecond: 120,
  ipRisk: 100,
};

export const OUTPUT_COLUMN_MIN_WIDTH = 36;
export const OUTPUT_TABLE_ROW_HEIGHT_ESTIMATE = 41;
export const OUTPUT_TABLE_VIRTUALIZATION_THRESHOLD = 200;
export const OUTPUT_TABLE_OVERSCAN_ROWS = 8;

export type OutputColumnGroupId =
  | "basic"
  | "linkQuality"
  | "ipQuality";

export const OUTPUT_COLUMN_GROUPS: Array<{
  id: OutputColumnGroupId;
  label: string;
}> = [
  { id: "basic", label: "基础信息" },
  { id: "linkQuality", label: "链路质量测试" },
  { id: "ipQuality", label: "IP 质量测试" },
];

export const OUTPUT_COLUMN_GROUP_BY_KEY = new Map<string, OutputColumnGroupId>([
  ...["index", "name", "protocol", "securityLayer", "transport", "conversionStatus", "server", "port"].map(
    (key) => [key, "basic"] as const,
  ),
  ...["rtt", "loss", "http", "average", "peak", "perSecond"].map(
    (key) => [key, "linkQuality"] as const,
  ),
  ...[
    "entryIp",
    "entryRegion",
    "entryType",
    "exitIp",
    "exitRegion",
    "exitType",
    "ipRisk",
  ].map((key) => [key, "ipQuality"] as const),
]);
