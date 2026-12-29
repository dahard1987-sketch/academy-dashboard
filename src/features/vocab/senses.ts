// 뜻 문자열 읽기(화면 없음). 단어장마다 표기가 달라서 한곳에서만 쪼갠다.
// 묶음: 번호(1. 2.), 세미콜론, 슬래시. 항목: 쉼표. 괄호와 대괄호 안의 구분자는 무시. 별표는 지운다.
import type { VocabCard as Full } from "./api";

type VocabCard = Pick<Full, "word" | "meaning">;

export type Item = { show: string; keys: string[]; body: string };

const key = (t: string) => t.normalize("NFKC").replace(/\*/g, "").replace(/\s+/g, "").toLowerCase();

/** 바깥쪽 구분자로만 나눈다(괄호 깊이 추적) */
function splitOuter(t: string, seps: RegExp) {
  const out: string[] = [];
  let depth = 0, cur = "";
  for (const ch of t) {
    if (ch === "(" || ch === "[") depth++;
    else if ((ch === ")" || ch === "]") && depth > 0) depth--;
    if (depth === 0 && seps.test(ch)) { out.push(cur); cur = ""; } else cur += ch;
  }
  out.push(cur);
  return out.map((x) => x.trim()).filter(Boolean);
}

/** 품사별 뜻이 없는 카드의 뜻 목록(시험지). 괄호 안의 쉼표에서는 나누지 않는다 */
export const meaningItems = (m: string) => splitOuter(m.replace(/\d+\.\s*/g, ","), /[,;/]/);

function item(raw: string): Item {
  const t = raw.replace(/\*/g, "").replace(/\s+/g, " ").trim();
  const show = t.replace(/\s*\[[^\]]*\]/g, "").trim();
  // 자세[포즈]를 취하다 → 포즈를 취하다(비교에만)
  const alts = [...t.matchAll(/([가-힣A-Za-z]+)\[([^\]]+)\]/g)].map((m) => t.replace(m[0], m[2]).replace(/\s*\[[^\]]*\]/g, ""));
  const bare = (s: string) => s.replace(/\(+[^()]*\)+/g, " ").trim();
  const keys = [...new Set([show, bare(show), ...alts, ...alts.map(bare)].map(key).filter(Boolean))];
  return { show, keys, body: key(bare(show)) };
}

/** 뜻 → 묶음별 항목 */
export function parseMeaning(m: string): Item[][] {
  const groups = m.replace(/(^|\s)\d+\.\s*/g, "\u0001").split("\u0001").flatMap((g) => splitOuter(g, /[;/]/));
  return groups.map((g) => splitOuter(g, /,/).map(item)).filter((g) => g.length);
}

/** 화면에 보일 전체 뜻: 번호와 별표 없이, 묶음은 "; " */
export const displayMeaning = (m: string) => parseMeaning(m).map((g) => g.map((x) => x.show).join(", ")).join("; ");

const normWord = (w: string) => w.normalize("NFKC").trim().toLowerCase();

/** 범위(시험 세트) 안 뜻 비교형 → 영어 표제어들 */
export function rangeIndex(cards: VocabCard[]) {
  const ix = new Map<string, Set<string>>();
  for (const c of cards) for (const g of parseMeaning(c.meaning)) for (const it of g) for (const k of it.keys) {
    if (!ix.has(k)) ix.set(k, new Set());
    ix.get(k)!.add(normWord(c.word));
  }
  return ix;
}
export type RangeIndex = ReturnType<typeof rangeIndex>;

const wordsOf = (it: Item, ix: RangeIndex) => new Set(it.keys.flatMap((k) => [...(ix.get(k) ?? [])]));

/** 한 뜻 후보: 묶음마다 앞 두 항목, 본체 2자 이상, 범위 안 다른 표제어와 겹치지 않는 것 */
export function soloCandidates(c: VocabCard, ix: RangeIndex) {
  const me = normWord(c.word);
  return parseMeaning(c.meaning).flatMap((g) => g.slice(0, 2))
    .filter((it) => it.body.length >= 2 && [...wordsOf(it, ix)].every((w) => w === me))
    .map((it) => it.show);
}

/** 전체 뜻을 다 만족하는 범위 안 표제어가 이 카드 하나인가(아니면 뜻 보고 영어 문제로 못 낸다) */
export const fullUnique = (c: VocabCard, ix: RangeIndex) => unique(parseMeaning(c.meaning).flat(), ix);
/** 뜻 보고 영어 쓰기로 낼 수 있는 카드. 홈과 학습 화면이 같은 수를 센다 */
export const typeable = <T extends VocabCard>(cards: T[]) => { const ix = rangeIndex(cards); return cards.filter((c) => fullUnique(c, ix)); };
function unique(items: Item[], ix: RangeIndex) {
  if (!items.length) return false;
  let both = null as Set<string> | null;
  for (const it of items) {
    const ws = wordsOf(it, ix);
    both = both ? new Set([...both].filter((w) => ws.has(w))) : ws;
  }
  return !both || both.size <= 1;
}

/** 익힌 만큼 줄인 뜻. step 1: 묶음마다 앞의 것 하나(묶음이 하나면 앞 절반), 2 이상: 하나만.
 *  sure: 그 뜻만 보고 영어가 하나로 정해져야 할 때(뜻 보고 영어). 줄일 수 없으면 undefined(전체 뜻) */
export function briefOf(c: VocabCard, ix: RangeIndex, step: number, seed: string, sure: boolean): string | undefined {
  const groups = parseMeaning(c.meaning), all = groups.flat();
  if (step < 1 || all.length < 2) return undefined;
  if (step >= 2) {
    const solo = soloCandidates(c, ix);
    if (solo.length) return pick(solo, seed);
    if (!sure) return all[0].show;
  }
  const some = groups.length > 1 ? groups.map((g) => g.slice(0, 1)) : [all.slice(0, Math.ceil(all.length / 2))];
  if (some.flat().length === all.length || (sure && !unique(some.flat(), ix))) return undefined;
  return some.map((g) => g.map((x) => x.show).join(", ")).join("; ");
}

/** 회차와 카드로 정해지는 수(같은 회차면 다시 나와도, 다른 기기에서 이어 해도 같은 뜻) */
export function pick<T>(xs: T[], seed: string): T {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return xs[(h >>> 0) % xs.length];
}
