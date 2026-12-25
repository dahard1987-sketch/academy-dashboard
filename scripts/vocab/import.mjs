// 단어 카드 SQL 만들기. 교재 자료는 저장소에 넣지 않는다(.local에만).
//   node scripts/vocab/import.mjs                 .local/vocab-export/cards.json → .local/vocab-export/seed.sql
//   node scripts/vocab/import.mjs --fake out.sql  시험용 가짜 교재(저장소에 둬도 되는 단어)
// 적용: psql ... -1 -f <파일>. 같은 카드 id는 내용만 갱신(학생 기록 유지).
import { readFileSync, writeFileSync } from "node:fs";

const q = (s) => (s == null ? "null" : `'${String(s).replace(/'/g, "''")}'`);
const text = (blocks) => (blocks ?? []).filter((b) => !b.type || b.type === "text").map((b) => b.text.trim()).join(" ").trim();

function fake() {
  const words = [["apple", "사과"], ["river", "강"], ["borrow", "빌리다"], ["quiet", "조용한"], ["future", "미래"], ["climb", "오르다"],
    ["bright", "밝은"], ["invite", "초대하다"], ["market", "시장"], ["simple", "간단한"], ["travel", "여행하다"], ["window", "창문"]];
  return words.map(([w, m], i) => ({ book: "시험용 단어장", hidden: false, day: 1 + Math.floor(i / 6), id: null, word: w, meaning: m, pron: null }));
}

function real() {
  const rows = JSON.parse(readFileSync(".local/vocab-export/cards.json", "utf8"))[0].results;
  return rows.map((r) => {
    const f = JSON.parse(r.fields_json);
    const sel = r.pron ? JSON.parse(r.pron) : null;
    const ipa = Array.isArray(sel) ? sel.map((x) => x.ipa).filter(Boolean)[0] : null;
    return {
      book: r.textbook, hidden: /해커스/.test(r.textbook), day: Number(/(\d+)/.exec(r.deck)?.[1] ?? 0),
      id: r.card_id, word: text(f.Back), meaning: text(f.Front), pron: ipa ? { ipa } : null,
    };
  });
}

const fakeOut = process.argv[2] === "--fake" ? process.argv[3] : null;
const cards = fakeOut ? fake() : real();
const bad = cards.filter((c) => !c.word || !c.meaning || !c.day);
if (bad.length) throw new Error(`빈 단어, 뜻, Day ${bad.length}개 (카드 id ${bad.slice(0, 5).map((c) => c.id).join(", ")})`);
const books = [...new Set(cards.map((c) => c.book))].sort((a, b) => Number(/해커스/.test(a)) - Number(/해커스/.test(b)));
const out = ["-- 생성 파일. 교재 자료가 들어 있으면 저장소에 넣지 않는다."];
books.forEach((b, i) => {
  const hidden = cards.some((c) => c.book === b && c.hidden);
  out.push(`insert into public.vocab_books (title, hidden, sort) select ${q(b)}, ${hidden}, ${i} where not exists (select 1 from public.vocab_books where title = ${q(b)});`);
});
const days = [...new Set(cards.map((c) => `${c.book}\u0000${c.day}`))];
for (const k of days) {
  const [b, n] = k.split("\u0000");
  out.push(`insert into public.vocab_days (book_id, n, title) select id, ${n}, ${q(`Day ${String(n).padStart(2, "0")}`)} from public.vocab_books where title = ${q(b)} on conflict (book_id, n) do nothing;`);
}
const sortIn = new Map();
for (const c of cards) {
  const k = `${c.book}\u0000${c.day}`;
  const s = sortIn.get(k) ?? 0;
  sortIn.set(k, s + 1);
  const day = `(select d.id from public.vocab_days d join public.vocab_books b on b.id = d.book_id where b.title = ${q(c.book)} and d.n = ${c.day})`;
  const id = c.id ? q(c.id) : "gen_random_uuid()";
  const pron = c.pron ? `${q(JSON.stringify(c.pron))}::jsonb` : "null";
  out.push(`insert into public.vocab_cards (id, day_id, word, meaning, pron, sort) values (${id}, ${day}, ${q(c.word)}, ${q(c.meaning)}, ${pron}, ${s})` +
    (c.id ? ` on conflict (id) do update set word = excluded.word, meaning = excluded.meaning, pron = excluded.pron, sort = excluded.sort, updated_at = now();` : ";"));
}
const file = fakeOut ?? ".local/vocab-export/seed.sql";
writeFileSync(file, out.join("\n") + "\n");
console.log(`${file}: 교재 ${books.length}, Day ${days.length}, 카드 ${cards.length}`);
