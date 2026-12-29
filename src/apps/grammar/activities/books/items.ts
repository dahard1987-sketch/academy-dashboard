import { rng, shuffle } from "../../rng";
import type { TypeKey } from "./list";

export type BookItem = {
  id: string; level: number;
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

/** 단원 문장에서 난이도에 맞는 것을 뽑아 유형에 맞게 꾸민다. 섞기(0)는 쉬운 것부터 */
export function bookItems(source: string, type: TypeKey, level: number, count: number, seed: number): BookItem[] {
  const next = rng(seed);
  const all = source.split("\n").map((l, i) => parse(l, String(i + 1)));
  const pool = shuffle(all.filter((x) => !level || x.level === level), next).slice(0, count).sort((a, b) => a.level - b.level);
  // OX는 맞는 문장과 틀린 문장이 반씩
  const show = shuffle(pool.map((_, i) => i % 2 === 0), next);
  return pool.map(({ chunks, ...x }, i) => {
    let cards = shuffle(chunks, next);
    if (type === "order" && cards.join() === chunks.join()) cards = [...cards.slice(1), cards[0]];
    return { ...x, options: shuffle([x.right[0], x.wrong], next), shown: show[i] ? x.right[0] : x.wrong, cards };
  });
}

/** 전체 문장(배열 채점용, 문장부호 없이) */
export const sentenceOf = (x: BookItem) => (x.before + x.right[0] + x.after).replace(/[.?]$/, "");
export const same = (a: string, b: string) => a.trim().toLowerCase().replace(/\s+/g, " ").replace(/[\u2018\u2019]/g, "'").replace(/[.?]$/, "") === b.toLowerCase();
/** 첫 글자 힌트: "to leave" -> "t_ l____" */
export const hint = (s: string) => s.replace(/[A-Za-z']+/g, (w) => w[0] + "_".repeat(w.length - 1));

export function gradeBook(type: TypeKey, x: BookItem, a: string): boolean {
  if (type === "pick") return a === x.right[0];
  if (type === "ox") return a === (x.shown === x.right[0] ? "O" : "X");
  if (type === "order") return a === sentenceOf(x);
  return x.right.some((r) => same(a, r));
}
