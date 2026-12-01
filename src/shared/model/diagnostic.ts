export type ConversionStatus = "complete" | "lossy" | "unsupported" | "invalid";
export type DiagnosticSeverity = "info" | "warning" | "error";
export type FieldCompatibilityStatus =
  | "encoded"
  | "equivalent"
  | "default_omitted"
  | "not_applicable"
  | "not_representable"
  | "conflict"
  | "unknown";

export interface Diagnostic {
  sourceId: string;
  location?: string;
  nodeId?: string;
  stage: string;
  code: string;
  severity: DiagnosticSeverity;
  message: string;
  field?: string;
  compatibility?: FieldCompatibilityStatus;
}

export interface DiagnosticContext {
  sourceId: string;
  location?: string;
  nodeId?: string;
  stage: string;
}

export function diagnostic(
  context: DiagnosticContext,
  code: string,
  severity: DiagnosticSeverity,
  message: string,
  field?: string,
): Diagnostic {
  return {
    sourceId: context.sourceId,
    ...(context.location ? { location: context.location } : {}),
    ...(context.nodeId ? { nodeId: context.nodeId } : {}),
    stage: context.stage,
    code,
    severity,
    message,
    ...(field ? { field } : {}),
  };
}
