import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const root = process.cwd();
const exts = [".ts", ".tsx", ".mts", ".js", ".mjs", "/index.ts", "/index.tsx", "/index.js"];

function tryResolve(basePath) {
  if (existsSync(basePath) && !basePath.endsWith(".json")) {
    return pathToFileURL(basePath).href;
  }
  for (const ext of exts) {
    const candidate = basePath + ext;
    if (existsSync(candidate)) {
      return pathToFileURL(candidate).href;
    }
  }
  return null;
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const target = path.join(root, specifier.slice(2));
      const resolved = tryResolve(target);
      if (resolved) return { url: resolved, shortCircuit: true };
    }
    if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL?.startsWith("file:")) {
      const parentDir = path.dirname(new URL(context.parentURL).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
      const target = path.resolve(parentDir, specifier);
      const resolved = tryResolve(target);
      if (resolved) return { url: resolved, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});

const targetScript = process.argv[2] && process.argv[2].endsWith(".ts") ? process.argv[2] : "scripts/seed.ts";
await import(pathToFileURL(path.join(root, targetScript)).href);
