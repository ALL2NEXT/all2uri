import type { NodeRow } from "../../node/api.ts";

export type RenameNode = Pick<NodeRow, "id" | "name" | "originalName" | "protocol">;

export interface EntryRenameSettings {
  type: boolean;
  ip: boolean;
  tcping: boolean;
}

export interface ExitRenameSettings {
  type: boolean;
  ip: boolean;
  unlockSummary: boolean;
}

export interface RouteRenameSettings {
  protocol: boolean;
  url204: boolean;
  averageSpeed: boolean;
  peakSpeed: boolean;
  originalName: boolean;
  number: boolean;
}

export interface RenameSettings {
  simplifyDirectNodes: boolean;
  entry: EntryRenameSettings;
  exit: ExitRenameSettings;
  route: RouteRenameSettings;
}

