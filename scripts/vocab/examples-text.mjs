// 새로 쓴 예문 글자 파일 → 카드 examples 갱신 SQL. 교재 예문은 쓰지 않는다(새로 쓴 문장만).
// 줄 형식: Day|순서(0부터)|영어 예문({빈칸})|우리말 해석({굵게})
// 사용: node scripts/vocab/examples-text.mjs <글자 파일 폴더> <단어 tsv(Day, 순서, 단어, 뜻)> <교재 id> [out.sql] [--force]
// 검사: 줄 수와 순서, 빈칸과 굵은 부분 있음, 영어 4단어 이상, 빈칸이 그 단어(다른 형태 포함)인지, 가운뎃점과 물결표 없음
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { sameWord } from "../../src/apps/vocab/forms.ts";

const [dir, wordsFile, bookId, outArg] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const force = process.argv.includes("--force");
if (!dir || !wordsFile || !/^\d+$/.test(bookId ?? "")) { console.error("사용: examples-text.mjs <폴더> <words.tsv> <교재 id> [out.sql] [--force]"); process.exit(1); }
const out = outArg ?? ".local/vocab-export/examples-text.sql";

const words = new Map(readFileSync(wordsFile, "utf8").split(/\r?\n/).filter(Boolean).map((l) => { const [n, s, w] = l.split("\t"); return [`${n}|${s}`, w]; }));
const segs = (t) => t.split(/(\{[^}]*\})/).filter(Boolean).map((p) => (p.startsWith("{") ? [1, p.slice(1, -1)] : [0, p]));
const toks = (t) => t.toLowerCase().replace(/\u2019/g, "'").match(/[a-z][a-z'-]*/g) ?? [];
const PLACE = new Set(["sb", "sth", "one's", "oneself", "someone", "something", "v-ing", "to-v", "a", "an", "the"]);
const related = (blank, word) => {
  const hs = toks(word.replace(/\([^)]*\)/g, " ")).filter((t) => !PLACE.has(t));
  return toks(blank).some((b) => hs.some((h) => b === h || sameWord(b, h) || (h.length >= 4 && b.startsWith(h.slice(0, 4)))));
};

const rows = new Map(), errors = [], warns = [];
for (const f of readdirSync(dir).filter((f) => f.endsWith(".txt")).sort()) {
  readFileSync(join(dir, f), "utf8").split(/\r?\n/).forEach((line, i) => {
    if (!line.trim()) return;
    const at = `${f}:${i + 1}`;
    const p = line.split("|");
    if (p.length !== 4) return errors.push(`${at} 칸 수 ${p.length}`);
    const [n, s, en, ko] = p.map((x) => x.trim());
    const key = `${Number(n)}|${Number(s)}`, word = words.get(key);
    if (!word) return errors.push(`${at} 없는 카드 ${key}`);
    if (rows.has(key)) return errors.push(`${at} 중복 ${key}`);
    const e = segs(en), k = segs(ko);
    if (!e.some((x) => x[0])) errors.push(`${at} 영어 빈칸 없음`);
    if (!k.some((x) => x[0])) errors.push(`${at} 우리말 굵은 부분 없음`);
    if (toks(en.replace(/[{}]/g, "")).length < 4) errors.push(`${at} 영어 4단어 미만`);
    if (/[·~]/.test(ko)) errors.push(`${at} 가운뎃점이나 물결표`);
    const blank = e.filter((x) => x[0]).map((x) => x[1]).join(" ");
    if (!related(blank, word)) warns.push(`${at} ${word} / 빈칸 "${blank}"`);
    rows.set(key, { n: Number(n), s: Number(s), ex: [{ en: e, ko: k }] });
  });
}
const missing = [...words.keys()].filter((k) => !rows.has(k));
if (missing.length) errors.push(`빠진 카드 ${missing.length}개: ${missing.slice(0, 10).join(", ")}`);
warns.forEach((w) => console.log("확인", w));
if (errors.length) { errors.forEach((e) => console.error("오류", e)); process.exit(1); }

const q = (v) => `'${JSON.stringify(v).replace(/'/g, "''")}'`;
const sql = ["begin;"];
for (const r of rows.values()) sql.push(`update public.vocab_cards c set examples = ${q(r.ex)}::jsonb, updated_at = now() from public.vocab_days d where d.id = c.day_id and d.book_id = ${bookId} and d.n = ${r.n} and c.sort = ${r.s}${force ? "" : " and c.examples is null"};`);
sql.push("commit;");
writeFileSync(out, sql.join("\n") + "\n");
console.log(`${rows.size}개, 확인 ${warns.length}개 → ${out}`);
