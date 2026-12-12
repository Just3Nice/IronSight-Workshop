import fs from "node:fs";
import path from "node:path";

const input = process.argv[2];
if (!input) {
  console.error("Usage: node tools/workshop-static-audit.mjs path/to/Workshop_098.html");
  process.exit(2);
}
const html = fs.readFileSync(input, "utf8");
const scriptBlocks = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
const styleBlocks = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map(m => m[1]);
const ids = [...html.matchAll(/\bid=["']([^"']+)["']/gi)].map(m => m[1]);
const idCounts = new Map();
for (const id of ids) idCounts.set(id, (idCounts.get(id) || 0) + 1);

const selectors = [];
for (const css of styleBlocks) {
  for (const match of css.matchAll(/([^{}]+)\{[^{}]*\}/g)) {
    const selector = match[1].trim().replace(/\s+/g, " ");
    if (selector && !selector.startsWith("@")) selectors.push(selector);
  }
}
const selectorCounts = new Map();
for (const selector of selectors) selectorCounts.set(selector, (selectorCounts.get(selector) || 0) + 1);

const scriptsInfo = scriptBlocks.map((content, index) => ({
  index,
  chars: content.length,
  empty: content.trim().length === 0
}));
const externalRefs = [...html.matchAll(/(?:src|href)=["'](https?:\/\/[^"']+)["']/gi)]
  .map(m => m[1]);
const resetPatterns = [
  "design.zones.forEach(z=>z.f='a')",
  "design.zones.forEach(z => z.f = 'a')",
  "d.zones.forEach(z=>{z.f='a';z.s=100})"
];
const resetHits = resetPatterns.filter(pattern => html.includes(pattern));

const result = {
  file: path.resolve(input),
  bytes: Buffer.byteLength(html, "utf8"),
  htmlChars: html.length,
  scriptBlocks: scriptsInfo,
  scriptChars: scriptBlocks.reduce((sum, content) => sum + content.length, 0),
  styleBlocks: styleBlocks.length,
  cssRules: selectors.length,
  uniqueCssSelectors: selectorCounts.size,
  repeatedSelectors: [...selectorCounts.entries()]
    .filter(([, count]) => count > 1)
    .sort((a, b) => b[1] - a[1])
    .map(([selector, count]) => ({ selector, count })),
  htmlIdCount: ids.length,
  duplicateIds: [...idCounts.entries()].filter(([, count]) => count > 1)
    .map(([id, count]) => ({ id, count })),
  externalHttpReferences: [...new Set(externalRefs)],
  patternAForceResetMarkers: resetHits
};
process.stdout.write(JSON.stringify(result, null, 2) + "\n");
