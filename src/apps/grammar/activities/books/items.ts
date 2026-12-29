import { rng, shuffle } from "../../rng";
import type { TypeKey } from "./list";

export type BookItem = {
  id: string; level: number; type: TypeKey;
  /** 빈칸 앞, 뒤 */
  before: string; after: string;
  /** 맞는 말(첫 번째가 대표), 틀린 말 */
  right: string[]; wrong: string;
  ko: string;
  /** 고르기: 보기 순서. OX: 밑줄에 보일 말. 배열: 섞은 카드 */
  options: string[]; shown: string; cards: string[];
};

const tidy = (s: string) => s.replace(/ \/ /g, " ");
/** "난이도|문장 [맞는 말/틀린 말]|해석" 한 줄 */
function parse(line: string, id: string) {
  const [level, text, ko] = line.split("|");
  const m = text.match(/\[([^\]/]+)\/([^\]/]+)\]/);
  if (!m) throw new Error(`문항 형식: ${line}`);
  const at = m.index ?? 0, right = m[1].split("=");
  const whole = text.slice(0, at) + right[0] + text.slice(at + m[0].length);
  return { id, level: Number(level), before: tidy(text.slice(0, at)), after: tidy(text.slice(at + m[0].length)), right, wrong: m[2], ko, chunks: whole.replace(/[.?]$/, "").split(" / ") };
}

/**
 * 같은 문장들을 steps 차례로 푼다(고르기 다음에 직접 쓰기). 단계마다 쉬운 문장부터, 순서는 다시 섞는다.
 * count가 전체보다 적으면 난이도별로 고르게 문장을 줄인다
 */
export function bookItems(source: string, steps: readonly (readonly TypeKey[])[], count: number, seed: number): BookItem[] {
  const next = rng(seed);
  const all = shuffle(source.split("\n").map((l, i) => parse(l, String(i + 1))), next);
  const levels = [1, 2, 3].map((n) => all.filter((x) => x.level === n));
  // 난이도를 한 문장씩 돌아가며 뽑는다
  const pool = all.map((_, i) => levels.flatMap((l) => l.slice(i, i + 1))).flat().slice(0, Math.ceil(count / steps.length));
  return steps.flatMap((types, k) => {
    const mine = shuffle(pool, next).slice(0, Math.floor((count + steps.length - 1 - k) / steps.length)).sort((a, b) => a.level - b.level);
    const kinds = shuffle(mine.map((_, i) => types[i % types.length]), next);
    // OX는 맞는 문장과 틀린 문장이 반씩
    const show = shuffle(kinds.filter((x) => x === "ox").map((_, i) => i % 2 === 0), next);
    return mine.map(({ chunks, ...x }, i) => {
      let cards = shuffle(chunks, next);
      if (cards.join() === chunks.join()) cards = [...cards.slice(1), cards[0]];
      return { ...x, id: `${x.id}-${k + 1}`, type: kinds[i], options: shuffle([x.right[0], x.wrong], next), shown: kinds[i] !== "ox" || show.pop() ? x.right[0] : x.wrong, cards };
    });
  });
}

/** 전체 문장(배열 채점용, 문장부호 없이) */
export const sentenceOf = (x: BookItem) => (x.before + x.right[0] + x.after).replace(/[.?]$/, "");
export const same = (a: string, b: string) => a.trim().toLowerCase().replace(/\s+/g, " ").replace(/[\u2018\u2019]/g, "'").replace(/[.?]$/, "") === b.toLowerCase();
/** 첫 글자 힌트: "to leave" -> "t_ l____" */
export const hint = (s: string) => s.replace(/[A-Za-z']+/g, (w) => w[0] + "_".repeat(w.length - 1));

export function gradeBook(x: BookItem, a: string): boolean {
  const { type } = x;
  if (type === "pick") return a === x.right[0];
  if (type === "ox") return a === (x.shown === x.right[0] ? "O" : "X");
  if (type === "order") return a === sentenceOf(x);
  return x.right.some((r) => same(a, r));
}
