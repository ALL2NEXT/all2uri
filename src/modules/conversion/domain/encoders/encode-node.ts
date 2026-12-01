import { diagnostic, type ConversionStatus, type Diagnostic } from "../../../../shared/model/diagnostic.ts";
import { nodeToMap, type ProxyNode } from "../../../../shared/model/proxy-node.ts";
import { validateProxyNode } from "../validation.ts";
import { collectCompatibility, type FieldCompatibilityRecord } from "./compatibility.ts";
import { encodeNodeWithReport } from "./protocol-encoder.ts";

export interface EncodedProxyNode {
  node: ProxyNode;
  uri: string | null;
  status: ConversionStatus;
  diagnostics: Diagnostic[];
  fieldCompatibility: FieldCompatibilityRecord[];
}

function nodeContext(node: ProxyNode, stage: string) {
  const origin = node.sources[0];
  return {
    sourceId: origin?.sourceId ?? "unknown",
    ...(origin?.location ? { location: origin.location } : {}),
    nodeId: node.id,
    stage,
  };
}

export function encodeProxyNode(node: ProxyNode): EncodedProxyNode {
  const diagnostics = validateProxyNode(node);
  if (diagnostics.some(item => item.severity === "error")) {
    return { node, uri: null, status: "invalid", diagnostics, fieldCompatibility: [] };
  }

  let uri: string | null = null;
  let encodedFields: string[] = [];
  try {
    const proxy = nodeToMap(node);
    const encoded = encodeNodeWithReport(proxy, node.protocol);
    uri = encoded.uri;
    encodedFields = encoded.encodedFields;
  } catch (error) {
    diagnostics.push(diagnostic(
      nodeContext(node, "encode"),
      "encode_exception",
      "error",
      error instanceof Error ? error.message : String(error),
    ));
  }

  const fieldCompatibility = collectCompatibility(node, encodedFields);
  for (const field of fieldCompatibility) {
    if (field.status !== "not_representable" && field.status !== "unknown" && field.status !== "conflict") continue;
    diagnostics.push({
      ...diagnostic(
        nodeContext(node, "encode"),
        "field_not_encoded",
        "warning",
        field.status === "not_representable"
          ? `Field "${field.field}" is not representable in this protocol URI: ${field.reason}`
          : field.status === "conflict"
            ? `Field "${field.field}" conflicts with another source value: ${field.reason}`
            : `Field "${field.field}" was not consumed by the URI encoder: ${field.reason}`,
        field.field,
      ),
      compatibility: field.status,
    });
  }

  if (!uri) {
    diagnostics.push(diagnostic(
      nodeContext(node, "encode"),
      "unsupported_encoding",
      "warning",
      `No URI encoder is available for protocol ${node.protocol}.`,
    ));
    if (diagnostics.some(item => item.severity === "error")) {
      return { node, uri: null, status: "invalid", diagnostics, fieldCompatibility };
    }
    return { node, uri: null, status: "unsupported", diagnostics, fieldCompatibility };
  }
  const lossy = fieldCompatibility.some(field => field.status === "not_representable" || field.status === "unknown" || field.status === "conflict");
  return { node, uri, status: lossy ? "lossy" : "complete", diagnostics, fieldCompatibility };
}
