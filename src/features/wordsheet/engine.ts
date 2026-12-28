// 단어시험지 출제 (voca-test index.html에서 옮김).
// 단어 30(뜻 쓰기 15, 철자 쓰기 15) + 예문 10. 불규칙동사를 섞는 교재는 단어 23 + 불규칙 7 + 예문 10. 코드가 씨앗이라 같은 코드, 같은 카드면 늘 같은 시험지.

export type Seg = [number, string];
export type Word = { n: string; d: number; w: string; s: { p: string; items: string[] }[]; ex: { en: Seg[]; ko: Seg[] }[]; rel: { w: string; m: string[] }[] };
/** only: 시험에 고른 Day가 띄엄띄엄일 때 그 Day만(없으면 from에서 to까지 전부) */
export type Exam = { date: string; from: number; to: number; only?: number[] };
type Q = { kind: "meaning" | "spell" | "example"; idx: number; ex?: number; shown?: { p: string; t: string }[] };
export type SheetWordQ = { k: "m"; n: string; w: string; a: string[] } | { k: "s"; n: string; w: string; shown: string[] };
export type SheetExQ = { n: string; w: string; en: Seg[]; ko: Seg[] };
/** 불규칙동사: 번호(V001), 원형(뜻), 과거형들, 과거분사들 */
export type Verb = { n: string; w: string; p: string[]; pp: string[] };
export type Sheet = { code: string; created: string; exam: Exam; className?: string; book?: string; words: SheetWordQ[]; irregular?: Verb[]; examples: SheetExQ[] };
/** 시험지 문항 수 */
export const sheetSize = (s: Sheet) => s.words.length + (s.irregular?.length ?? 0) + s.examples.length;

export const N_WORDS = 30, N_EX = 10;
// 어느 예문에나 나오는 말이라 힌트로 치지 않는다
const PLAIN = new Set(["was", "were", "been", "had", "did", "done"]);
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const STOP = new Set("a an the be to of one\u2019s one's oneself someone something sb sth v-ing to-v up out in on for with at by and so or down off away into from about over as it is am are was were do does".split(" "));

function hashSeed(str: string) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return (h ^= h >>> 16) >>> 0; };
}
export function makeRng(seedStr: string) {
  let a = hashSeed(seedStr)();
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function shuffle<T>(arr: T[], rng: () => number) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export function newCode() {
  const buf = new Uint32Array(7); crypto.getRandomValues(buf);
  const s = Array.from(buf, (v) => CODE_CHARS[v % CODE_CHARS.length]).join("");
  return s.slice(0, 3) + "-" + s.slice(3);
}

/** 띄어 쓴 괄호는 설명이다: (직물 등이) 얇은. 글자에 붙은 괄호는 뜻의 일부라 두고 본다: 압박(감), 은퇴[퇴직]하다 */
const NOTE = /(?<=^|\s)(?:\([^()]*\)|\[[^[\]]*\])(?=\s|$)/g;
export const withoutNotes = (t: string) => t.replace(NOTE, " ").replace(/\s+/g, " ").trim() || t;
/** 설명 괄호와 나머지로 나눈다(true가 설명) */
export function splitNotes(t: string): [boolean, string][] {
  const out: [boolean, string][] = []; let at = 0;
  for (const m of t.matchAll(NOTE)) { if (m.index > at) out.push([false, t.slice(at, m.index)]); out.push([true, m[0]]); at = m.index + m[0].length; }
  if (at < t.length) out.push([false, t.slice(at)]);
  return out;
}
const koOnly = (s: string) => s.replace(/[^가-힣]/g, "");
function koKeys(item: string) {
  const keys = new Set<string>();
  const noParen = koOnly(item.replace(/\([^)]*\)|\[[^\]]*\]/g, ""));
  const full = koOnly(item);
  if (noParen) keys.add(noParen);
  if (full) keys.add(full);
  const shown = koOnly(withoutNotes(item));
  if (shown) keys.add(shown);
  return [...keys];
}
const koStem = (k: string) => (k.length >= 3 && k.endsWith("다") ? k.slice(0, -1) : k);
const enTokens = (s: string) => (s.toLowerCase().replace(/\u2019/g, "'").match(/[a-z][a-z'-]*/g) || []).flatMap((t) => t.split(/[\/-]/)).filter(Boolean);
const stemOf = (t: string) => (t.length >= 5 ? t.slice(0, Math.max(4, t.length - 2)) : t);
const enStems = (head: string) => [...new Set(enTokens(head).filter((t) => !STOP.has(t) && t.length >= 3).map(stemOf))];
const allItems = (w: Word) => w.s.flatMap((g) => g.items.map((t) => ({ p: g.p, t })));

type Profile = { stems: string[]; ko: Set<string>; visEn: string[]; visKo: string };

/** 교재 전체(WORDS)를 알아야 뜻이 다른 단어의 답도 되는지 가린다 */
export function createEngine(WORDS: Word[]) {
  const KO_INDEX = new Map<string, Set<string>>();
  const add = (key: string, id: string) => { if (!KO_INDEX.has(key)) KO_INDEX.set(key, new Set()); KO_INDEX.get(key)!.add(id); };
  WORDS.forEach((w, i) => {
    allItems(w).forEach((it) => koKeys(it.t).forEach((k) => add(k, "w" + i)));
    w.rel.forEach((r, j) => r.m.forEach((m) => koKeys(m).forEach((k) => add(k, "r" + i + "." + j))));
  });

  /** strict: 그 단어의 관련어(rise와 increase)도 답이 되면 헷갈리는 것으로 본다 */
  function ambiguous(wordIdx: number, shown: { t: string }[], strict = false) {
    let cands = null as Set<string> | null;
    for (const it of shown) {
      const ids = new Set<string>();
      koKeys(it.t).forEach((k) => (KO_INDEX.get(k) || []).forEach((id) => ids.add(id)));
      cands = cands ? new Set([...cands].filter((x) => ids.has(x))) : ids;
    }
    for (const id of cands || []) {
      if (id === "w" + wordIdx || (!strict && id.startsWith("r" + wordIdx + "."))) continue;
      return true;
    }
    return false;
  }
  /** 문제칸(44mm) 한 줄에 드는지: 설명 괄호를 뺀 글자 폭 어림(한글 0.92, 나머지 0.45, 8.8pt) */
  const oneLine = (p: { t: string }[]) => {
    const text = p.map((x) => withoutNotes(x.t)).join(", ");
    return [...text].reduce((w, c) => w + (/[가-힣]/.test(c) ? 0.92 : 0.45), 0) <= 13.8;
  };
  /** 한 줄에 드는 것만. 철자 쓰기에 보일 뜻: 하나로 답이 정해지면 하나만, 아니면 둘. 관련어까지 가려지는 뜻을 먼저 찾고, 둘로도 안 되면 뜻 쓰기로 낸다 */
  function pickMeanings(wordIdx: number, rng: () => number) {
    const items = shuffle(allItems(WORDS[wordIdx]), rng);
    const picks = [...items.map((it) => [it]), ...items.flatMap((x, a) => items.slice(a + 1).map((y) => [x, y]))].filter(oneLine);
    return picks.find((p) => !ambiguous(wordIdx, p, true)) ?? picks.find((p) => !ambiguous(wordIdx, p)) ?? null;
  }
  function profile(q: Q): Profile {
    const w = WORDS[q.idx];
    const p: Profile = { stems: enStems(w.w), ko: new Set(), visEn: [], visKo: "" };
    allItems(w).forEach((it) => koKeys(it.t).forEach((k) => k.length >= 2 && p.ko.add(k)));
    if (q.kind === "meaning") p.visEn = enTokens(w.w);
    if (q.kind === "spell") p.visKo = koOnly(q.shown!.map((s) => s.t).join(" "));
    if (q.kind === "example") {
      const ex = w.ex[q.ex!];
      p.visEn = enTokens(ex.en.filter((s) => !s[0]).map((s) => s[1]).join(" "));
      p.visKo = koOnly(ex.ko.map((s) => s[1]).join(" "));
      enTokens(ex.en.filter((s) => s[0]).map((s) => s[1]).join(" ")).filter((t) => !STOP.has(t) && t.length >= 3).forEach((t) => p.stems.push(stemOf(t)));
    }
    return p;
  }
  const stemHits = (stems: string[], tokens: string[]) => stems.some((s) => tokens.some((t) => t.startsWith(s)));
  const stemOverlap = (a: string[], b: string[]) => a.some((x) => b.some((y) => x.startsWith(y) || y.startsWith(x)));
  const koHits = (keys: Set<string>, text: string) => !!text && [...keys].some((k) => text.includes(koStem(k)));
  const conflict = (a: Profile, b: Profile) => stemOverlap(a.stems, b.stems) || stemHits(a.stems, b.visEn) || stemHits(b.stems, a.visEn) ||
    [...a.ko].some((k) => b.ko.has(k)) || koHits(a.ko, b.visKo) || koHits(b.ko, a.visKo);

  /** 불규칙 문항과 서로 힌트가 되는지: 답이 그 동사이거나, 문제에 과거형이나 과거분사가 그대로 보임 */
  const verbClash = (p: Profile, head: string, verbs: Verb[]) => verbs.some((v) => {
    const forms = [...v.p, ...v.pp];
    if (enTokens(head).includes(v.w.split("(")[0])) return true;
    return stemHits(p.stems, [v.w.split("(")[0], ...forms]) || forms.some((f) => f !== v.w && !PLAIN.has(f) && p.visEn.includes(f));
  });

  function generateOnce(exam: Exam, seed: string, verbs: Verb[]) {
    const nWords = N_WORDS - verbs.length;
    const rng = makeRng(seed);
    const pool: number[] = [];
    WORDS.forEach((w, i) => { if (w.d >= exam.from && w.d <= exam.to && (!exam.only || exam.only.includes(w.d))) pool.push(i); });
    const profiles: Profile[] = [];
    const fits = (q: Q) => { const p = profile(q); if (verbClash(p, WORDS[q.idx].w, verbs) || profiles.some((o) => conflict(o, p))) return false; profiles.push(p); return true; };
    const used = new Set<number>();
    const examples: Q[] = [];
    for (const i of shuffle(pool, rng)) {
      if (examples.length >= N_EX) break;
      const w = WORDS[i];
      const exIdx = shuffle(w.ex.map((_, k) => k), rng).find((k) => {
        const e = w.ex[k];
        return e.en.some((s) => s[0]) && enTokens(e.en.map((s) => s[1]).join(" ")).length >= 4;
      });
      if (exIdx === undefined) continue;
      const q: Q = { kind: "example", idx: i, ex: exIdx };
      if (fits(q)) { examples.push(q); used.add(i); }
    }
    const quota = { meaning: Math.ceil(nWords / 2), spell: Math.floor(nWords / 2) };
    const words: Q[] = [];
    for (const i of shuffle(pool, rng)) {
      if (words.length >= nWords) break;
      if (used.has(i)) continue;
      for (const kind of (rng() < 0.5 ? ["spell", "meaning"] : ["meaning", "spell"]) as ("spell" | "meaning")[]) {
        if (!quota[kind]) continue;
        const q: Q = { kind, idx: i };
        if (kind === "spell") { const shown = pickMeanings(i, rng); if (!shown) continue; q.shown = shown; }
        if (fits(q)) { words.push(q); quota[kind]--; used.add(i); break; }
      }
    }
    return { words: shuffle(words, rng), examples };
  }
  /** 40문항이 다 차지 않으면 같은 코드에서 파생한 씨앗으로 다시 뽑는다 */
  function generate(exam: Exam, code: string, verbs: Verb[] = []) {
    let best: (ReturnType<typeof generateOnce> & { n: number }) | null = null;
    for (let k = 0; k < 60; k++) {
      const g = generateOnce(exam, k ? `${code}#${k}` : code, verbs);
      const n = g.words.length + verbs.length + g.examples.length;
      if (!best || n > best.n) best = { ...g, n };
      if (n >= N_WORDS + N_EX) break;
    }
    return best!;
  }
  /** 정답지에 적을 뜻: 품사마다 첫 뜻부터 돌아가며 셋까지 */
  const keyMeanings = (w: Word) => {
    const out: string[] = [];
    for (let k = 0; k < Math.max(...w.s.map((g) => g.items.length)); k++) for (const g of w.s) if (g.items[k] && !out.some((t) => withoutNotes(t) === withoutNotes(g.items[k]))) out.push(g.items[k]);
    return out.slice(0, 3);
  };
  /** 저장할 시험지(카드를 고쳐도 이 내용 그대로 인쇄) */
  function snapshot(code: string, exam: Exam, gen: ReturnType<typeof generate>, verbs: Verb[] = []): Sheet {
    return {
      code, created: new Date().toISOString(), exam,
      words: gen.words.map((q): SheetWordQ => {
        const w = WORDS[q.idx];
        return q.kind === "meaning" ? { k: "m", n: w.n, w: w.w, a: keyMeanings(w) } : { k: "s", n: w.n, w: w.w, shown: q.shown!.map((x) => x.t) };
      }),
      ...(verbs.length ? { irregular: verbs } : {}),
      examples: gen.examples.map((q) => { const w = WORDS[q.idx]; return { n: w.n, w: w.w, en: w.ex[q.ex!].en, ko: w.ex[q.ex!].ko }; }),
    };
  }
  return { generate, snapshot, make: (exam: Exam, code: string, verbs?: Verb[]) => snapshot(code, exam, generate(exam, code, verbs), verbs) };
}
