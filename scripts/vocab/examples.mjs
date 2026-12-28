// 단어시험지 자료(교재 번호, 품사별 뜻, 예문, 관련어)를 기존 카드에 붙이는 SQL. 카드 id와 학생 기록은 그대로.
//   node scripts/vocab/examples.mjs <data.json> "<교재 제목>" [out.sql]
// data.json: [{ n: "0001", d: 1, w: "knee", s: [{p, items}], ex: [{en, ko}], rel: [{w, m}] }, ...] (voca-test 형식)
// 대응: 같은 교재의 Day(d)와 그 Day 안의 순서(카드 sort). 단어가 다르면 목록을 보이고 멈춘다(--force로 무시).
// 교재 자료가 들어 있으므로 결과 파일은 .local에만 둔다.
import { readFileSync, writeFileSync } from "node:fs";

const [src, book, out = ".local/vocab-export/examples.sql"] = process.argv.slice(2).filter((a) => a !== "--force");
const force = process.argv.includes("--force");
if (!src || !book) throw new Error('사용: node scripts/vocab/examples.mjs <data.json> "<교재 제목>" [out.sql]');

const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
const j = (v) => (v && v.length ? `${q(JSON.stringify(v))}::jsonb` : "null");
const rows = JSON.parse(readFileSync(src, "utf8"));
const bad = rows.filter((r) => !r.n || !r.d || !r.w);
if (bad.length) throw new Error(`번호, Day, 단어가 빈 줄 ${bad.length}개`);

// Day 안 순서 = 파일 순서
const pos = new Map();
const lines = ["-- 생성 파일. 교재 자료가 들어 있으므로 저장소에 넣지 않는다.",
  "create temp table _ex (day int, sort int, word text, no text, senses jsonb, examples jsonb, related jsonb) on commit drop;"];
for (const r of rows) {
  const i = pos.get(r.d) ?? 0;
  pos.set(r.d, i + 1);
  const senses = (r.s ?? []).map((x) => ({ pos: x.p, items: x.items }));
  lines.push(`insert into _ex values (${r.d}, ${i}, ${q(r.w)}, ${q(r.n)}, ${j(senses)}, ${j(r.ex)}, ${j(r.rel)});`);
}
const norm = "lower(regexp_replace(replace(%s, '\u2019', ''''), '\\s+', ' ', 'g'))";
const same = `${norm.replace("%s", "c.word")} like ${norm.replace("%s", "e.word")} || '%'`;
lines.push(`do $$ declare n int; m int; begin
  select count(*), count(*) filter (where not (${same})) into n, m
  from _ex e join public.vocab_days d on d.n = e.day join public.vocab_books b on b.id = d.book_id and b.title = ${q(book)}
  join public.vocab_cards c on c.day_id = d.id and c.sort = e.sort;
  if n <> ${rows.length} then raise exception '대응한 카드 % / ${rows.length}', n; end if;
  if m > 0 and not ${force} then raise exception '단어가 다른 카드 %개 (--force로 무시)', m; end if;
end $$;`);
lines.push(`update public.vocab_cards c set no = e.no, senses = e.senses, examples = e.examples, related = e.related, updated_at = now()
  from _ex e, public.vocab_days d, public.vocab_books b
  where d.n = e.day and b.id = d.book_id and b.title = ${q(book)} and c.day_id = d.id and c.sort = e.sort;`);
writeFileSync(out, lines.join("\n") + "\n");
console.log(`${out}: ${rows.length}줄, Day ${pos.size}`);
