// 문제에 보이는 글에서 답이 새는 것을 막는다(시험지와 온라인 문제가 함께 쓴다)
import { sameWord } from "./wordForms";

type Seg = [number, string];
type Sentence = { en: Seg[]; ko: Seg[] };

const words = (t: string): string[] => t.toLowerCase().replace(/\u2019/g, "'").match(/[a-z]+/g) ?? [];
/** 어느 문장에나 나오는 말은 보여도 힌트로 치지 않는다 */
const COMMON = new Set("the and for with from into about that this have has had does did not you your one ones someone something out off over".split(" "));
const telling = (w: string) => w.length >= 3 && !COMMON.has(w);

const BRACKET = /\s*\[[^\]]*\]/g;
/** 대괄호가 조각 경계에 걸쳐도 잡히게 같은 종류 조각은 잇는다 */
const joined = (segs: Seg[]) => segs.reduce<Seg[]>((a, [b, t]) => { const p = a.at(-1); if (p && !p[0] === !b && !b) p[1] += t; else a.push([b, t]); return a; }, []);
/** 대괄호는 교재가 붙인 다른 표현이다: check[a check-up], 튀긴 닭고기[프라이드치킨]. 답이 그대로 보이므로 뺀다. 영어의 빈칸은 답이라 두고, 다 빠져 버리면 원래 글을 둔다 */
const bare = (segs: Seg[], blanks: boolean): Seg[] => {
  const out = joined(segs).map(([b, t]): Seg => [b, b && blanks ? t : t.replace(BRACKET, "")]).filter(([, t]) => t);
  return out.some(([, t]) => t.trim()) ? out : segs;
};
export const quizSentence = <T extends Sentence>(e: T): T => ({ ...e, en: bare(e.en, true), ko: bare(e.ko, false) });

/** 낱말의 앞부분(네 글자부터) */
const root = (w: string, end: RegExp) => { const r = w.replace(end, ""); return r.length >= 4 ? r : w; };
/** 한쪽이 다른 쪽에서 나온 말: dish와 dishwasher, photographer와 photos */
const kin = (a: string, v: string) => {
  const x = root(a, /(ing|ied|ed|es|s|e|y)$/), y = root(v, /(ing|ied|ed|es|s|e)$/);
  return (x.length >= 4 && v.startsWith(x)) || (y.length >= 4 && a.startsWith(y));
};
/** 빈칸 밖에 답과 같은 말이 보이는 문장: treat ... to be treated, eraser ... erase. 문제로 내지 않는다 */
export function tellsAnswer(en: Seg[]) {
  const seen = words(en.filter(([b]) => !b).map(([, t]) => t).join(" ")), answer = words(en.filter(([b]) => b).map(([, t]) => t).join(" "));
  if (answer.length === 1 && seen.includes(answer[0])) return true;
  return answer.filter(telling).some((a) => seen.filter(telling).some((v) => v === a || sameWord(a, v) || kin(a, v)));
}

/** 뜻에서 그 단어의 다른 형태가 든 괄호를 뺀다: (pl. criteria) 기준, (주로 ~proof), 확인[check] */
export function hideWord(meaning: string, word: string) {
  const all = words(word), mine = all.filter(telling);
  const tells = (p: string) => /^\s*\((pl|sing)\.\s*[a-z]/i.test(p) || (all.length === 1 && words(p).includes(all[0])) || words(p).filter(telling).some((v) => mine.some((m) => v.startsWith(m.slice(0, m.length >= 5 ? 4 : 3)) || sameWord(m, v)));
  return meaning.replace(/\([^()]*\)\s*|\s*\[[^[\]]*\]/g, (p) => (tells(p) ? "" : p)).trim() || meaning;
}
