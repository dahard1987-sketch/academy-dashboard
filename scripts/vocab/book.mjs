// 표제어 자료(book.json) + 새로 쓴 예문 → 단어장 넣기. 교재 자료는 저장소에 넣지 않는다(.local에만).
//   node scripts/vocab/book.mjs <book.json> <예문 폴더> "<교재 제목>" <supabase url>
//   원격 키는 .local/google-tts.env의 SUPABASE_SERVICE_ROLE_KEY, 로컬(127.0.0.1)은 gateway.mjs --service-key
// book.json: [{ no, day, sort, word, meaning, senses: [{ pos, items }], deriv: [{ w, senses }], rel: [{ w, m, t: "유"|"반", of? }] }]
// 카드 id는 교재 제목과 번호로 정해져서 로컬과 원격이 같고, 다시 돌리면 내용만 갱신한다(학생 기록과 음성 유지).
// 예문은 먼저 examples-text.mjs로 검사한다.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const [file, exDir, title, url] = process.argv.slice(2);
if (!url) { console.error('사용: book.mjs <book.json> <예문 폴더> "<교재 제목>" <supabase url>'); process.exit(1); }

const key = new URL(url).hostname === "127.0.0.1"
  ? execFileSync("node", ["scripts/local-db/gateway.mjs", "--service-key"], { encoding: "utf8" }).trim()
  : /^SUPABASE_SERVICE_ROLE_KEY=(\S+)/m.exec(readFileSync(".local/google-tts.env", "utf8"))?.[1];
async function rest(path, body, prefer, method = body ? "POST" : "GET") {
  const res = await fetch(`${url}/rest/v1/${path}`, {
    method, body: body && JSON.stringify(body),
    headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json", prefer: `return=representation${prefer ? `,${prefer}` : ""}` },
  });
  if (!res.ok) throw new Error(`${path.split("?")[0]}: ${res.status} ${await res.text()}`);
  return res.json();
}
const uuid = (name) => {
  const h = createHash("sha1").update(`mpick-vocab|${name}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-${((parseInt(h.slice(16, 18), 16) & 0x3f) | 0x80).toString(16)}${h.slice(18, 20)}-${h.slice(20, 32)}`;
};
/** 괄호 밖의 쉼표와 세미콜론으로 나눈다 */
const split = (t) => {
  const r = [];
  let depth = 0, cur = "";
  for (const c of t) {
    if ("([".includes(c)) depth++;
    if (")]".includes(c)) depth--;
    if (",;".includes(c) && !depth) { r.push(cur.trim()); cur = ""; } else cur += c;
  }
  return [...r, cur.trim()].filter(Boolean);
};
const segs = (t) => t.split(/(\{[^}]*\})/).filter(Boolean).map((p) => (p.startsWith("{") ? [1, p.slice(1, -1)] : [0, p]));

const examples = new Map();
for (const f of readdirSync(exDir).filter((x) => x.endsWith(".txt"))) for (const line of readFileSync(join(exDir, f), "utf8").split(/\r?\n/).filter((l) => l.trim())) {
  const [d, s, en, ko] = line.split("|").map((x) => x.trim());
  examples.set(`${Number(d)}|${Number(s)}`, [{ en: segs(en), ko: segs(ko) }]);
}

const cards = JSON.parse(readFileSync(file, "utf8"));
const none = cards.filter((c) => !examples.has(`${c.day}|${c.sort}`) || !c.word || !c.meaning);
if (none.length) throw new Error(`예문이나 뜻이 없는 카드 ${none.length}: ${none.slice(0, 5).map((c) => c.no).join(", ")}`);

const books = await rest("vocab_books?select=id,title,sort");
const bookId = books.find((b) => b.title === title)?.id
  ?? (await rest("vocab_books?select=id", { title, hidden: false, sort: Math.max(-1, ...books.map((b) => b.sort)) + 1 }))[0].id;
// 불규칙동사를 같이 보는 교재(024)
if (title === "더블보카 Core") {
  const [verbs] = await rest("vocab_books?select=id&kind=eq.verbs");
  if (verbs) await rest(`vocab_books?select=id&id=eq.${bookId}`, { verbs_book_id: verbs.id }, undefined, "PATCH");
}
const ns = [...new Set(cards.map((c) => c.day))].sort((a, b) => a - b);
const days = new Map((await rest("vocab_days?select=id,n&on_conflict=book_id,n",
  ns.map((n) => ({ book_id: bookId, n, title: `Day ${String(n).padStart(2, "0")}` })), "resolution=merge-duplicates")).map((d) => [d.n, d.id]));

const now = new Date().toISOString();
const rows = cards.map((c) => {
  const related = [
    ...c.deriv.map((d) => ({ w: d.w, m: d.senses.flatMap((s) => s.items.flatMap(split)) })),
    ...c.rel.map((r) => ({ w: r.w, m: r.m, t: r.t, ...(r.of ? { of: r.of } : {}) })),
  ];
  return {
    id: uuid(`${title}|${c.no}`), day_id: days.get(c.day), sort: c.sort, no: c.no, word: c.word, meaning: c.meaning, updated_at: now,
    senses: c.senses.map((s) => ({ pos: s.pos, items: s.items.flatMap(split) })),
    examples: examples.get(`${c.day}|${c.sort}`), related: related.length ? related : null,
  };
});
for (let i = 0; i < rows.length; i += 200) await rest("vocab_cards?select=id&on_conflict=id", rows.slice(i, i + 200), "resolution=merge-duplicates");
console.log(`교재 ${bookId}, Day ${days.size}, 카드 ${rows.length}`);
