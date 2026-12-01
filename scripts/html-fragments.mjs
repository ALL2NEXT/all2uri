import { readFileSync } from "node:fs";

const include = /^<!--#include (src\/[a-z0-9/-]+\.html) -->\r?\n/gm;

export function assembleHtml(html, read = path => readFileSync(new URL(`../${path}`, import.meta.url), "utf8"), stack = []) {
  return html.replace(include, (_line, path) => {
    if (stack.includes(path)) throw new Error(`HTML include cycle: ${[...stack, path].join(" -> ")}`);
    return assembleHtml(read(path), read, [...stack, path]);
  });
}
