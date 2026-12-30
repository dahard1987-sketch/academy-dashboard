// 정기 구조 점검에 쓰는 숫자. node scripts/health.mjs (빌드한 out/이 있으면 용량까지). 결과를 docs/REVIEW.md 표에 한 줄 더한다
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const walk = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }) : []).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const run = (c) => { try { execSync(c, { stdio: "pipe" }); return "통과"; } catch { return "실패"; } };
const lines = (f) => fs.readFileSync(f, "utf8").split("\n").length;
const slash = (f) => f.split(path.sep).join("/");
const code = ["app", "src"].flatMap(walk).filter((f) => /\.tsx?$/.test(f)).map(slash).filter((f) => !/db\.types|activities\/(bank\/(?!list|index|items)|[^/]+\/(data|boards))/.test(f)).map((f) => ({ f, n: lines(f) }));
const mods = new Map();
for (const { f, n } of code) { const m = f.startsWith("app/") ? "app" : f.split("/").slice(1, /^src\/(core|ui)\//.test(f) ? 2 : 3).join("/"); mods.set(m, (mods.get(m) ?? 0) + n); }
const kb = (n) => `${Math.round(n / 1024)}KB`;
const js = walk("out/_next/static/chunks").filter((f) => f.endsWith(".js")).map((f) => fs.statSync(f).size);
const tests = walk("scripts").filter((f) => f.endsWith(".test.mjs")).reduce((a, f) => a + (fs.readFileSync(f, "utf8").match(/^test\(/gm) ?? []).length, 0);

console.log([
  ["날짜", new Date().toLocaleDateString("sv-SE")],
  ["경계와 순환", run("node scripts/check-imports.mjs")],
  ["시험", `${tests}개 ${run("npm test && npm run test:bell")}`],
  ["코드 줄", code.reduce((a, x) => a + x.n, 0)],
  ["모듈 수", mods.size],
  ["큰 모듈", [...mods].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([m, n]) => `${m} ${n}`).join(", ")],
  ["큰 파일", code.sort((a, b) => b.n - a.n).slice(0, 5).map((x) => `${x.f} ${x.n}`).join(", ")],
  ["마이그레이션", walk("supabase/migrations").length],
  ["JS 전체와 가장 큰 조각", js.length ? `${kb(js.reduce((a, x) => a + x, 0))}, ${kb(Math.max(...js))}` : "빌드 없음"],
].map(([k, v]) => `${k}: ${v}`).join("\n"));
