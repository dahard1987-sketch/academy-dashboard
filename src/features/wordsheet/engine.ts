// 단어시험지 출제 (voca-test index.html에서 옮김, 결과가 같아야 한다: engine.test.mjs).
// 단어 30(뜻 쓰기 15, 철자 쓰기 15) + 예문 10. 코드가 씨앗이라 같은 코드, 같은 카드면 늘 같은 시험지.

export type Seg = [number, string];
export type Word = { n: string; d: number; w: string; s: { p: string; items: string[] }[]; ex: { en: Seg[]; ko: Seg[] }[]; rel: { w: string; m: string[] }[] };
/** only: 시험에 고른 Day가 띄엄띄엄일 때 그 Day만(없으면 from에서 to까지 전부) */
export type Exam = { date: string; from: number; to: number; only?: number[] };
type Q = { kind: "meaning" | "spell" | "example"; idx: number; ex?: number; shown?: { p: string; t: string }[] };
export type SheetWordQ = { k: "m"; n: string; w: string; a: string[] } | { k: "s"; n: string; w: string; shown: string[] };
export type SheetExQ = { n: string; w: string; en: Seg[]; ko: Seg[] };
export type Sheet = { code: string; created: string; exam: Exam; className?: string; book?: string; words: SheetWordQ[]; examples: SheetExQ[] };

export const N_WORDS = 30, N_EX = 10;
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const STOP = new Set("a an the be to of one’s one's oneself someone something sb sth v-ing to-v up out in on for with at by and so or down off away into from about over as it is am are was were do does".split(" "));

function hashSeed(str: string) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return (h ^= h >>> 16) >>> 0; };
}
export function makeRng(seedStr: string) {
  let a = hashSeed(seedStr)();
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function shuffle<T>(arr: T[], rng: () => number) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export function newCode() {
  const buf = new Uint32Array(7); crypto.getRandomValues(buf);
  const s = Array.from(buf, (v) => CODE_CHARS[v % CODE_CHARS.length]).join("");
  return s.slice(0, 3) + "-" + s.slice(3);
}

const koOnly = (s: string) => s.replace(/[^가-힣]/g, "");
function koKeys(item: string) {
  const keys = new Set<string>();
  const noParen = koOnly(item.replace(/\([^)]*\)|\[[^\]]*\]/g, ""));
  const full = koOnly(item);
  if (noParen) keys.add(noParen);
  if (full) keys.add(full);
  return [...keys];
}
const koStem = (k: string) => (k.length >= 3 && k.endsWith("다") ? k.slice(0, -1) : k);
const enTokens = (s: string) => (s.toLowerCase().replace(/’/g, "'").match(/[a-z][a-z'-]*/g) || []).flatMap((t) => t.split(/[\/-]/)).filter(Boolean);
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

  function ambiguous(wordIdx: number, shown: { t: string }[]) {
    let cands = null as Set<string> | null;
    for (const it of shown) {
      const ids = new Set<string>();
      koKeys(it.t).forEach((k) => (KO_INDEX.get(k) || []).forEach((id) => ids.add(id)));
      cands = cands ? new Set([...cands].filter((x) => ids.has(x))) : ids;
    }
    for (const id of cands || []) {
      if (id === "w" + wordIdx || id.startsWith("r" + wordIdx + ".")) continue;
      return true;
    }
    return false;
  }
  function pickMeanings(wordIdx: number, rng: () => number) {
    const items = allItems(WORDS[wordIdx]);
    if (items.length >= 2) {
      const maxK = Math.min(items.length - 1, 2);
      for (let attempt = 0; attempt < 14; attempt++) {
        const k = 1 + Math.floor(rng() * maxK);
        const pick = shuffle(items.map((_, i) => i), rng).slice(0, k).sort((a, b) => a - b).map((i) => items[i]);
        if (!ambiguous(wordIdx, pick)) return pick;
      }
    }
    return ambiguous(wordIdx, items) ? null : items;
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

  function generateOnce(exam: Exam, seed: string) {
    const rng = makeRng(seed);
    const pool: number[] = [];
    WORDS.forEach((w, i) => { if (w.d >= exam.from && w.d <= exam.to && (!exam.only || exam.only.includes(w.d))) pool.push(i); });
    const profiles: Profile[] = [];
    const fits = (q: Q) => { const p = profile(q); if (profiles.some((o) => conflict(o, p))) return false; profiles.push(p); return true; };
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
    const quota = { meaning: N_WORDS / 2, spell: N_WORDS / 2 };
    const words: Q[] = [];
    for (const i of shuffle(pool, rng)) {
      if (words.length >= N_WORDS) break;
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
  function generate(exam: Exam, code: string) {
    let best: (ReturnType<typeof generateOnce> & { n: number }) | null = null;
    for (let k = 0; k < 60; k++) {
      const g = generateOnce(exam, k ? `${code}#${k}` : code);
      const n = g.words.length + g.examples.length;
      if (!best || n > best.n) best = { ...g, n };
      if (n >= N_WORDS + N_EX) break;
    }
    return best!;
  }
  /** 저장할 시험지(카드를 고쳐도 이 내용 그대로 인쇄) */
  function snapshot(code: string, exam: Exam, gen: ReturnType<typeof generate>): Sheet {
    return {
      code, created: new Date().toISOString(), exam,
      words: gen.words.map((q): SheetWordQ => {
        const w = WORDS[q.idx];
        return q.kind === "meaning" ? { k: "m", n: w.n, w: w.w, a: allItems(w).map((x) => x.t) } : { k: "s", n: w.n, w: w.w, shown: q.shown!.map((x) => x.t) };
      }),
      examples: gen.examples.map((q) => { const w = WORDS[q.idx]; return { n: w.n, w: w.w, en: w.ex[q.ex!].en, ko: w.ex[q.ex!].ko }; }),
    };
  }
  return { generate, snapshot, make: (exam: Exam, code: string) => snapshot(code, exam, generate(exam, code)) };
}
