// 디자인이 다시 어질러지지 않게: 규격 밖의 값이 지금 수(docs/DESIGN.md의 상한)보다 늘면 실패. 줄었으면 LIMIT도 줄인다
// 사용: node scripts/check-design.mjs   (규격과 순서는 docs/DESIGN.md)
import fs from "node:fs";
import path from "node:path";

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : /\.tsx$/.test(e.name) ? [path.join(d, e.name)] : []));
const files = ["app", "src"].flatMap(walk);
const read = (list) => list.map((f) => fs.readFileSync(f, "utf8")).join("\n");
const src = read(files);
// 단추는 공용 부품(src/ui)과 특수 조작이 많은 풀이 화면(src/apps의 단어, 문법, 리스닝)을 빼고 센다
const work = read(files.filter((f) => !/^src[\\/](ui|apps[\\/](vocab|grammar|listening))[\\/]/.test(f)));
const RULES = {
  "13px보다 작은 글자": /\btext-(xs|\[1[0-2]px\])/g,
  "임의 글자 크기": /\btext-\[\d+(\.\d+)?(px|rem)\]/g,
  "흐린 글자(대비 2.54)": /\btext-foreground-muted\b/g,
  "규격 밖 모서리": /\brounded(-(sm|md|lg|2xl|3xl|\[[^\]]+\]))?(?=[\s"'`])/g,
  "아주 굵은 글자": /\bfont-extrabold\b/g,
  "직접 적은 색": /#[0-9A-Fa-f]{6}\b/g,
  "업무 화면에서 손으로 만든 단추": /<button\b/g,
};
const LIMIT = { "13px보다 작은 글자": 251, "임의 글자 크기": 36, "흐린 글자(대비 2.54)": 42, "규격 밖 모서리": 180, "아주 굵은 글자": 10, "직접 적은 색": 33, "업무 화면에서 손으로 만든 단추": 80 };
let bad = 0;
for (const [name, re] of Object.entries(RULES)) {
  const n = ((name.startsWith("업무") ? work : src).match(re) ?? []).length, max = LIMIT[name] ?? 0, up = n > max;
  if (up) bad++;
  console.log(`${up ? "늘었음" : n < max ? "줄었음(상한을 내릴 것)" : "그대로"} ${name}: ${n}/${max}`);
}
process.exit(bad ? 1 : 0);
