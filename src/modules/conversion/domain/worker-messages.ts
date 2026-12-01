import type { ConversionOptions, ConversionResult, SourceDocument } from "./pipeline.ts";

export type ConversionWorkerRequest =
  | { type: "convert"; id: string; sources: SourceDocument[]; options: Omit<ConversionOptions, "signal"> }
  | { type: "cancel"; id: string };

export type ConversionWorkerResponse =
  | { id: string; result: ConversionResult }
  | { id: string; error: string };
