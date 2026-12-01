import ts from "typescript";

const apiFile = /^modules\/[^/]+\/api\.ts$/;
const compositionFile = /^modules\/[^/]+\/composition\.ts$/;
const legacyCorePath = /^core\/(?:deduplication\/|diagnostics\/|encoders\/|input\/|location\/|model\/|parsers\/|subscription-import\/|testing\/|validation\/|pipeline\.ts$|worker-client\.ts$|lossy-conversion-log\.ts$|output-table-)/;
const layerOrder = { app: 3, workers: 3, modules: 2, core: 1, shared: 0 };
const platformPackages = /^(?:@tauri-apps\/|node:|exceljs(?:\/|$)|jsqr(?:\/|$))/;
const platformGlobals = new Set([
  "window", "document", "navigator", "localStorage", "sessionStorage", "indexedDB",
  "fetch", "XMLHttpRequest", "WebSocket", "Worker", "HTMLElement", "Element",
  "HTMLCanvasElement", "Image", "ImageBitmap", "createImageBitmap", "FileReader",
]);

export function classify(file) {
  const [layer, feature, section] = file.split("/");
  if (!Object.hasOwn(layerOrder, layer) || !feature || (layer === "modules" && !section) || legacyCorePath.test(file)) {
    return { layer: "legacy", module: "legacy", section: "" };
  }
  return {
    layer,
    module: layer === "modules" ? `modules/${feature}` : layer,
    section: layer === "modules" ? section : feature,
  };
}

function isUi(file) {
  return file.section === "ui";
}

export function dependencyViolation(edge) {
  const from = classify(edge.from);
  if (!edge.to) {
    if (edge.specifier === "@tauri-apps/api/core" && edge.from !== "core/ipc/transport.ts") {
      return ["ipc-entry", "Use the typed IPC transport through the owning module's data adapter."];
    }
    if (from.section === "domain" && platformPackages.test(edge.specifier)) {
      return ["domain-purity", "Domain code cannot import a platform package."];
    }
    if ((from.layer === "modules" || from.layer === "app") && platformPackages.test(edge.specifier)) {
      if (isUi(from) || from.layer === "app" || edge.specifier.startsWith("@tauri-apps/")) {
        return ["ui-infrastructure", "Call a business operation through its application or platform adapter."];
      }
    }
    return;
  }
  const to = classify(edge.to);
  if (from.layer === "legacy" || to.layer === "legacy") {
    return ["legacy-path", "Place source code under app, modules, core, shared or workers."];
  }
  if (edge.kind === "worker") {
    if (from.layer === "app" && to.layer === "workers") return;
    return ["worker-entry", "Worker entry points are wired by app composition."];
  }
  if (layerOrder[from.layer] < layerOrder[to.layer] || to.layer === "workers" || to.layer === "app") {
    if (from.layer !== "app" || to.layer !== "app") {
      return ["layer-direction", "Dependencies flow toward business modules, core and shared."];
    }
  }
  if (to.layer === "modules" && to.module !== from.module &&
      !apiFile.test(edge.to) && !(from.layer === "app" && compositionFile.test(edge.to))) {
    return ["module-api", "Use the module's api.ts. App may also wire its composition.ts."];
  }
  if (apiFile.test(edge.from) && (isUi(to) || ["data", "composition.ts"].includes(to.section))) {
    return ["module-api", "The business API exposes domain models and application operations."];
  }
  if (from.section === "domain" &&
      (to.layer === "core" || isUi(to) || ["data", "application"].includes(to.section))) {
    return ["domain-purity", "Domain code depends on pure domain and shared definitions."];
  }
  if (isUi(from) && (to.layer === "core" || to.section === "data")) {
    return ["ui-infrastructure", "UI consumes application operations and read models."];
  }
  if (from.section === "data" && (isUi(to) || to.section === "composition.ts")) {
    return ["data-direction", "Data adapters cannot depend on UI code."];
  }
}

export function platformReferences(source, checker, file) {
  const from = classify(file);
  const pure = from.section === "domain";
  const ui = isUi(from);
  const violations = [];
  function add(node, name) {
    violations.push({
      from: file, to: name,
      line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1,
      rule: pure ? "domain-purity" : "ui-infrastructure",
      reason: "Use a platform adapter for this global.",
    });
  }
  function forbidden(name) {
    return pure ? platformGlobals.has(name) || /^HTML\w+Element$/.test(name)
      : ["localStorage", "sessionStorage", "indexedDB", "fetch", "XMLHttpRequest", "WebSocket"].includes(name);
  }
  function visit(node) {
    if (file !== "core/ipc/transport.ts" &&
        (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node))) {
      const member = ts.isPropertyAccessExpression(node) ? node.name.text
        : ts.isStringLiteralLike(node.argumentExpression) ? node.argumentExpression.text : "";
      if (member === "__TAURI_INTERNALS__" || member === "__TAURI__") {
        violations.push({
          from: file, to: member,
          line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1,
          rule: "ipc-entry",
          reason: "Access native commands through the typed IPC transport.",
        });
      }
    }
    if ((pure || ui) && ts.isIdentifier(node) && forbidden(node.text)) {
      const symbol = checker.getSymbolAtLocation(node);
      const global = symbol?.declarations?.some((declaration) => {
        const name = declaration.getSourceFile().fileName.replaceAll("\\", "/");
        return /\/typescript\/lib\/lib\.(?:dom|webworker).*\.d\.ts$/.test(name);
      });
      if (global) add(node, node.text);
    }
    if ((pure || ui) && ts.isElementAccessExpression(node) && ts.isIdentifier(node.expression) &&
        ["window", "self", "globalThis"].includes(node.expression.text) &&
        ts.isStringLiteralLike(node.argumentExpression) && forbidden(node.argumentExpression.text)) {
      add(node, node.argumentExpression.text);
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return violations;
}

export function apiTypeViolations(program, files) {
  const checker = program.getTypeChecker();
  const unalias = (symbol) => symbol.flags & ts.SymbolFlags.Alias
    ? checker.getAliasedSymbol(symbol) : symbol;
  const publicSymbols = new Map();
  for (const [name, source] of files) {
    if (!apiFile.test(name)) continue;
    const symbol = checker.getSymbolAtLocation(source);
    if (!symbol) continue;
    for (const value of checker.getExportsOfModule(symbol)) {
      const original = unalias(value);
      if (!publicSymbols.has(original)) publicSymbols.set(original, new Set());
      publicSymbols.get(original).add(name);
    }
  }
  const sourceNames = new Map([...files].map(([name, source]) => [source, name]));
  const violations = new Map();
  for (const [file, source] of files) {
    if (!apiFile.test(file)) continue;
    const module = checker.getSymbolAtLocation(source);
    if (!module) continue;
    for (const exported of checker.getExportsOfModule(module)) {
      const symbol = unalias(exported);
      const declaration = symbol.valueDeclaration ?? symbol.declarations?.[0];
      if (!declaration) continue;
      const visited = new Set();
      function visit(type) {
        if (!type || visited.has(type)) return;
        visited.add(type);
        for (const argument of type.aliasTypeArguments ?? []) visit(argument);
        if (type.isUnionOrIntersection()) for (const item of type.types) visit(item);
        if (type.objectFlags & ts.ObjectFlags.Reference) {
          for (const item of checker.getTypeArguments(type)) visit(item);
        }
        const named = type.aliasSymbol ?? type.symbol;
        if (named && named !== symbol && named.flags &
            (ts.SymbolFlags.Class | ts.SymbolFlags.Interface | ts.SymbolFlags.TypeAlias | ts.SymbolFlags.Enum)) {
          const origin = named.declarations?.[0]?.getSourceFile();
          const path = sourceNames.get(origin);
          if (origin && !path) {
            if (/lib\.(?:dom|webworker).*\.d\.ts$/.test(origin.fileName) &&
                (platformGlobals.has(named.name) || /^(?:HTML\w+Element|CanvasRenderingContext2D)$/.test(named.name))) {
              const key = `${file}:${exported.name}:${named.name}`;
              violations.set(key, {
                from: file, to: named.name, rule: "public-api-type",
                reason: `${exported.name} exposes a browser platform type.`,
              });
            }
            return;
          }
          if (path && classify(path).layer !== "shared") {
            const owner = classify(path).module;
            if (![...(publicSymbols.get(named) ?? [])].some((api) => classify(api).module === owner)) {
              const key = `${file}:${exported.name}:${path}:${named.name}`;
              violations.set(key, {
                from: file, to: `${path}#${named.name}`, rule: "public-api-type",
                reason: `${exported.name} exposes a type without an API in its owning module.`,
              });
            }
            return;
          }
        }
        for (const signature of [...type.getCallSignatures(), ...type.getConstructSignatures()]) {
          visit(signature.getReturnType());
          for (const parameter of signature.parameters) {
            visit(checker.getTypeOfSymbolAtLocation(parameter, signature.declaration ?? declaration));
          }
          for (const parameter of signature.typeParameters ?? []) visit(parameter.getConstraint());
        }
        if (!(type.flags & ts.TypeFlags.Object)) return;
        for (const property of type.getProperties()) {
          const at = property.valueDeclaration ?? property.declarations?.[0] ?? declaration;
          visit(checker.getTypeOfSymbolAtLocation(property, at));
        }
        for (const index of checker.getIndexInfosOfType(type)) visit(index.type);
      }
      if (symbol.flags & ts.SymbolFlags.Type) visit(checker.getDeclaredTypeOfSymbol(symbol));
      if (symbol.flags & ts.SymbolFlags.Value) visit(checker.getTypeOfSymbolAtLocation(symbol, declaration));
    }
  }
  return [...violations.values()];
}
