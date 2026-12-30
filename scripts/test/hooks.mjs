// 시험에서 src의 .ts, .tsx를 그대로 불러온다: 별칭(@core 등)과 확장자 없는 import를 풀고 typescript로 옮긴다
import { registerHooks } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const TRY = ["", ".ts", ".tsx", "/index.ts", "/index.tsx"];
process.env.NEXT_PUBLIC_SUPABASE_URL ??= "http://127.0.0.1:1";
process.env.NEXT_PUBLIC_SUPABASE_KEY ??= "test";

registerHooks({
  resolve(spec, ctx, next) {
    const alias = spec.match(/^@(core|ui|entities|features|apps)(\/.*)?$/);
    const base = alias ? path.join(ROOT, "src", alias[1], alias[2] ?? "") : spec.startsWith(".") && ctx.parentURL?.startsWith("file:") ? path.resolve(path.dirname(fileURLToPath(ctx.parentURL)), spec) : null;
    const hit = base && TRY.map((x) => base + x).find((f) => fs.existsSync(f) && fs.statSync(f).isFile());
    if (hit) return { url: pathToFileURL(hit).href, shortCircuit: true };
    return next(/^next\/\w+$/.test(spec) ? `${spec}.js` : spec, ctx);
  },
  load(url, ctx, next) {
    if (url.endsWith(".css")) return { format: "module", source: "", shortCircuit: true };
    if (!/\.tsx?$/.test(url) || url.includes("node_modules")) return next(url, ctx);
    const source = ts.transpileModule(fs.readFileSync(fileURLToPath(url), "utf8"), { fileName: fileURLToPath(url), compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
    return { format: "module", source, shortCircuit: true };
  },
});
