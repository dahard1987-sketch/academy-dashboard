// 평문 엔터티 이름 표시 탐지: 화면의 이름은 <StudentLink> 등 Link 컴포넌트로 찍어야 한다 (PLAN §3.2, §4.1).
// 사용: node scripts/check-links.mjs [--strict]   (--strict: 1건 이상이면 exit 1, P3 완료 후 사용)
import fs from "node:fs";
import path from "node:path";

const DIRS = ["app", "components", "src"];
const SKIP = [/^src\/entities\/[^/]+\/Link\.tsx$/, /^src\/features\/handout\//, /^components\/print\//, /^app\/print\//];
// JSX 중괄호 안의 이름 표시
const PAT = /\{[^{}]*?(\.name_ko\b|\.name_en\b|studentName\(|teacherLabel\(|roomLabel\(|\b(?:cls|c|cl|klass|t|teacher|r|room|course|s|st|student)\??\.name\b|\.room_id\b|\.teacher_id\b)[^{}]*\}/g;

const walk = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }) : []).flatMap((e) =>
  e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith(".tsx") ? [path.join(d, e.name)] : []);

const hits = [];
for (const f of DIRS.flatMap(walk)) {
  const rel = f.split(path.sep).join("/");
  if (SKIP.some((r) => r.test(rel))) continue;
  fs.readFileSync(f, "utf8").split("\n").forEach((raw, i) => {
    const line = raw.replace(/<(\w+Link)\b[^>]*>.*?<\/\1>/g, ""); // Link 컴포넌트 안의 이름은 연결된 것
    // 제외: 속성값(key={…}), 객체 리터럴({ a: … }), <option> 목록
    if (/<option\b/.test(line)) return;
    // 제외: link-ok 표시가 있는 줄(그 화면 자신의 제목 등), 글자 틀 안(${…}: 알림 글, aria)
    if (/link-ok/.test(raw)) return;
    for (const m of line.matchAll(PAT)) if (line[m.index - 1] !== "=" && line[m.index - 1] !== "$" && !/^\{\s*\w+\??:/.test(m[0])) hits.push(`${rel}:${i + 1}  ${m[0].slice(0, 70)}`);
  });
}
const byFile = hits.reduce((a, h) => ((a[h.split(":")[0]] = (a[h.split(":")[0]] ?? 0) + 1), a), {});
console.log(hits.join("\n"));
console.log(`\n평문 이름 ${hits.length}건 / ${Object.keys(byFile).length}파일`);
if (process.argv.includes("--strict") && hits.length) process.exit(1);
