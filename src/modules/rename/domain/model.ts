export interface EntryRenameSettings {
  region: boolean;
  type: boolean;
  ip: boolean;
  tcping: boolean;
}

export interface ExitRenameSettings {
  region: boolean;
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
  entry: EntryRenameSettings;
  exit: ExitRenameSettings;
  route: RouteRenameSettings;
}

