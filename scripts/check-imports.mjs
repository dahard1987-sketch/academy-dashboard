// 모듈 경계 검사: index.ts로만 import, 의존 방향(app → features/entities → ui → core), src/ 파일 250줄 상한, 굽은 따옴표 금지.
// 사용: node scripts/check-imports.mjs   (위반 있으면 exit 1)
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const LAYERS = ["core", "ui", "entities", "features", "apps"];
const ALLOWED = { core: [], ui: ["core"], entities: ["core", "ui", "entities"], features: ["core", "ui", "entities", "features"], apps: LAYERS };
// 문법 활동 문항 데이터(activities/*/data.ts)는 변환기가 만든 내용물이라 줄 수에서 뺀다
const MAX_LINES = 250, SKIP_SIZE = ["src/core/db.types.ts"], SKIP_RE = /^src\/apps\/grammar\/activities\/[^/]+\/data\.ts$/;
const ALIAS = { "@core": "src/core", "@ui": "src/ui", "@entities": "src/entities", "@features": "src/features", "@apps": "src/apps" };

const walk = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }) : []).flatMap((e) =>
  e.isDirectory() ? (["node_modules", ".next", "out", ".local"].includes(e.name) ? [] : walk(path.join(d, e.name)))
    : /\.(ts|tsx|mjs)$/.test(e.name) ? [path.join(d, e.name)] : []);

/** src 안 파일 → { layer, mod } (core·ui는 레이어 자체가 모듈) */
const where = (rel) => {
  const [s, layer, mod] = rel.split(path.sep).join("/").split("/");
  if (s !== "src" || !LAYERS.includes(layer)) return null;
  return { layer, mod: layer === "core" || layer === "ui" ? layer : mod };
};

const bad = [], deps = new Map(); // deps: 모듈 → 가져오는 모듈들
for (const file of ["app", "src"].flatMap((d) => walk(path.join(ROOT, d)))) {
  const rel = path.relative(ROOT, file).split(path.sep).join("/"); // Windows
  const src = fs.readFileSync(file, "utf8");
  const me = where(rel);
  if (/[\u2018-\u201f]|&[lr][sd]quo;/.test(src)) bad.push(`${rel}: 굽은 따옴표 → 곧은 따옴표(규칙식 안에서는 \\u2019처럼)`);
  if (me && !SKIP_SIZE.includes(rel) && !SKIP_RE.test(rel) && src.split("\n").length > MAX_LINES) bad.push(`${rel}: ${src.split("\n").length}줄 (상한 ${MAX_LINES})`);
  for (const [, st, dyn] of src.matchAll(/(?:import|export)[^"'`]*?from\s+["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g)) {
    const spec = st ?? dyn;
    if (!spec) continue;
    if (/^@\/(lib|components)\//.test(spec)) { bad.push(`${rel}: "${spec}" → 옛 폴더는 없다. src/에 둔다`); continue; }
    if (spec.startsWith("@/src/")) { bad.push(`${rel}: "${spec}" → 별칭(@core, @entities/x …) 사용`); continue; }
    const a = Object.keys(ALIAS).find((k) => spec === k || spec.startsWith(k + "/"));
    let target;
    if (a) {
      const rest = spec.slice(a.length).split("/").filter(Boolean);
      const deep = a === "@core" || a === "@ui" ? rest.length > 0 : rest.length > 1;
      if (deep) bad.push(`${rel}: "${spec}" → 모듈 index로만 import`);
      target = where(path.join(ALIAS[a], ...rest.slice(0, 1)));
    } else if (spec.startsWith(".") && me) {
      target = where(path.relative(ROOT, path.resolve(path.dirname(file), spec)));
      if (target && (target.layer !== me.layer || target.mod !== me.mod)) bad.push(`${rel}: "${spec}" → 다른 모듈은 별칭으로 import`);
    }
    if (me && target && (target.layer !== me.layer || target.mod !== me.mod)) { const k = `${me.layer}/${me.mod}`; deps.set(k, (deps.get(k) ?? new Set()).add(`${target.layer}/${target.mod}`)); }
    if (me && target && target.layer !== me.layer && !ALLOWED[me.layer].includes(target.layer))
      bad.push(`${rel}: ${me.layer} → ${target.layer} 의존 금지`);
  }
}
// 모듈끼리 돌고 도는 의존
const seen = new Set();
const visit = (m, trail) => {
  if (trail.includes(m)) { bad.push(`순환 의존: ${[...trail.slice(trail.indexOf(m)), m].join(" → ")}`); return; }
  if (seen.has(m)) return;
  for (const d of deps.get(m) ?? []) visit(d, [...trail, m]);
  seen.add(m);
};
for (const m of deps.keys()) visit(m, []);
if (bad.length) { console.log(`위반 ${bad.length}건\n` + bad.join("\n")); process.exit(1); }
console.log("check-imports: 위반 0");
