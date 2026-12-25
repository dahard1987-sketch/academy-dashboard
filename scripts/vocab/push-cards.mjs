// 로컬 DB의 카드 자료(교재 번호, 품사별 뜻, 예문, 관련어)를 원격에 올린다. 교재 제목, Day, Day 안 순서(sort 값이 아니라 몇 번째인지)로 맞추고 단어가 하나라도 다르면 멈춘다.
// 사용: MPICK_ID=<원장 아이디> MPICK_PW=<비밀번호> node scripts/vocab/push-cards.mjs [--dry]
// psql이 PATH에 있어야 한다(로컬 DB 54322). 비밀번호는 이 터미널에서만 쓰고 어디에도 저장하지 않는다.
import { createClient } from "@supabase/supabase-js";
import { execFileSync } from "node:child_process";

const URL = "https://wmotpbxzvmgpbpwzeetj.supabase.co";
const KEY = "sb_publishable_Xzbac33RNksQLtZeV2c72A_fCuzIGKg";
const { MPICK_ID, MPICK_PW } = process.env;
if (!MPICK_ID || !MPICK_PW) throw new Error("MPICK_ID, MPICK_PW 환경변수 필요");
const dry = process.argv.includes("--dry");

const q = `select coalesce(json_agg(json_build_object('book', b.title, 'n', d.n, 'sort', c.sort, 'word', c.word,
  'no', c.no, 'senses', c.senses, 'examples', c.examples, 'related', c.related)), '[]')
  from vocab_cards c join vocab_days d on d.id = c.day_id join vocab_books b on b.id = d.book_id`;
const local = JSON.parse(execFileSync("psql", ["-h", "127.0.0.1", "-p", "54322", "-U", "postgres", "-d", "mpick", "-Atc", q],
  { encoding: "utf8", maxBuffer: 1 << 28, env: { ...process.env, PGCLIENTENCODING: "UTF8" } }));
const keyOf = (b, n, s) => `${b}|${n}|${s}`;
/** Day 안에서 몇 번째인지(sort 값의 시작이 0이든 1이든 같게) */
const rank = (rows, book, n, sort) => {
  const g = new Map();
  for (const r of rows) { const k = `${book(r)}|${n(r)}`; (g.get(k) ?? g.set(k, []).get(k)).push(r); }
  for (const xs of g.values()) xs.sort((a, b) => sort(a) - sort(b)).forEach((r, i) => { r.rank = i; });
};
rank(local, (c) => c.book, (c) => c.n, (c) => c.sort);

const sb = createClient(URL, KEY, { auth: { persistSession: false } });
const { error } = await sb.auth.signInWithPassword({ email: `${MPICK_ID.toLowerCase()}@mpick.local`, password: MPICK_PW });
if (error) throw error;

const remote = [];
for (let from = 0; ; from += 1000) {
  const { data, error: e } = await sb.from("vocab_cards").select("id, word, sort, vocab_days!inner(n, vocab_books!inner(title))").range(from, from + 999);
  if (e) throw e;
  remote.push(...data);
  if (data.length < 1000) break;
}
rank(remote, (r) => r.vocab_days.vocab_books.title, (r) => r.vocab_days.n, (r) => r.sort);
const byKey = new Map(remote.map((r) => [keyOf(r.vocab_days.vocab_books.title, r.vocab_days.n, r.rank), r]));

const jobs = [], bad = [];
for (const c of local) {
  const r = byKey.get(keyOf(c.book, c.n, c.rank));
  if (!r) { bad.push(`원격에 없음 ${c.book} Day ${c.n} #${c.sort} ${c.word}`); continue; }
  if (r.word.trim().toLowerCase() !== c.word.trim().toLowerCase()) { bad.push(`단어 다름 ${c.book} Day ${c.n} #${c.sort}: ${c.word} / ${r.word}`); continue; }
  jobs.push({ id: r.id, patch: { no: c.no, senses: c.senses, examples: c.examples, related: c.related } });
}
console.log(`로컬 ${local.length}, 원격 ${remote.length}, 올릴 것 ${jobs.length}, 문제 ${bad.length}`);
if (bad.length) { console.log(bad.slice(0, 20).join("\n")); process.exit(1); }
if (dry) process.exit(0);

let done = 0;
const worker = async () => {
  for (let j = jobs.shift(); j; j = jobs.shift()) {
    const { error: e } = await sb.from("vocab_cards").update(j.patch).eq("id", j.id);
    if (e) throw new Error(`${j.id}: ${e.message}`);
    if (++done % 200 === 0) console.log(done);
  }
};
await Promise.all(Array.from({ length: 8 }, worker));
console.log(`완료 ${done}`);
await sb.auth.signOut();
