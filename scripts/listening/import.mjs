// 받아쓰기 원본을 모두 포털 형식으로: 전부 검사한 뒤 문항별 mp3와 listening_sets SQL을 쓴다.
// 사용: node scripts/listening/import.mjs [key 앞부분]
// 결과는 .local/listening/out/<key>/<버전>/NN.mp3, .local/listening/sql/<key>.v<버전>.sql, report.json. 저작물이라 저장소에 넣지 않는다.
import crypto from "node:crypto";
import fs from "node:fs";
import { BOOKS } from "./books.mjs";
import { convert, read, readCues } from "./convert.mjs";

const L = ".local/listening", only = process.argv[2] ?? "";
const cues = readCues(`${L}/src/announcements.js`);
const lit = (s) => `'${String(s).replace(/'/g, "''")}'`;
const sha = (b) => crypto.createHash("sha256").update(b).digest("hex").slice(0, 16);
const jobs = BOOKS.flatMap(({ book, rounds }) => rounds.map((r, i) => ({ ...r, book, sort: i + 1 }))).filter((r) => r.key.startsWith(only));
if (new Set(jobs.map((r) => r.key)).size !== jobs.length) throw new Error("key가 겹침");

// 1. 전부 검사. 이미 만든 버전과 내용이 다르면 거부한다(버전을 올려야 한다)
const bad = [], report = [], tmp = `${L}/tmp`;
fs.rmSync(tmp, { recursive: true, force: true });
for (const r of jobs) {
  try {
    const { script, files, blanks } = convert(read(`${L}/src`, r, cues)), folder = `${r.key}/${r.version}`, out = `${L}/out/${folder}`;
    const sql = `insert into public.listening_sets (key, version, book, title, sort, blanks, audio, script) values
(${lit(r.key)}, ${r.version}, ${lit(r.book)}, ${lit(r.title)}, ${r.sort}, ${blanks}, ${lit(folder)}, ${lit(JSON.stringify(script))}::jsonb)
on conflict (key, version) do update set book = excluded.book, title = excluded.title, sort = excluded.sort, blanks = excluded.blanks, audio = excluded.audio, script = excluded.script;\n`;
    if (fs.existsSync(out) && files.some(([n, d]) => !fs.existsSync(`${out}/${n}`) || sha(fs.readFileSync(`${out}/${n}`)) !== sha(d))) throw new Error("이미 있는 버전과 음원이 다름");
    const old = `${L}/sql/${r.key}.v${r.version}.sql`, body = (s) => s.split("\n")[1]?.match(/, (\d+, '[^']*', '\[.*\]'::jsonb\))$/)?.[1];
    if (fs.existsSync(old) && (!body(sql) || body(fs.readFileSync(old, "utf8")) !== body(sql))) throw new Error("이미 있는 버전과 대본이 다름");
    // 2. 임시 폴더에
    fs.mkdirSync(`${tmp}/${folder}`, { recursive: true });
    for (const [n, d] of files) fs.writeFileSync(`${tmp}/${folder}/${n}`, d);
    fs.writeFileSync(`${tmp}/${r.key}.v${r.version}.sql`, sql);
    report.push({ key: r.key, version: r.version, source: r.files[0], title: `${r.title}, ${r.book}`, questions: script.length, blanks, bytes: files.reduce((a, [, d]) => a + d.length, 0), script: sha(JSON.stringify(script)) });
  } catch (e) { bad.push(`${r.key} (${r.files[0]}): ${e.message}`); }
}
if (bad.length) { console.log(`실패 ${bad.length}건, 아무것도 쓰지 않음\n${bad.join("\n")}`); fs.rmSync(tmp, { recursive: true, force: true }); process.exit(1); }
// 3. 확정
fs.mkdirSync(`${L}/sql`, { recursive: true });
for (const { key, version } of report) {
  const to = `${L}/out/${key}/${version}`;
  if (!fs.existsSync(to)) { fs.mkdirSync(`${L}/out/${key}`, { recursive: true }); fs.renameSync(`${tmp}/${key}/${version}`, to); }
  fs.renameSync(`${tmp}/${key}.v${version}.sql`, `${L}/sql/${key}.v${version}.sql`);
}
fs.rmSync(tmp, { recursive: true, force: true });
fs.writeFileSync(`${L}/report.json`, JSON.stringify(report, null, 1));
const sum = (k) => report.reduce((a, r) => a + r[k], 0);
console.log(`${report.length}회, 문항 ${sum("questions")}, 빈칸 구절 ${sum("blanks")}, 음원 ${(sum("bytes") / 1e6).toFixed(1)}MB`);
