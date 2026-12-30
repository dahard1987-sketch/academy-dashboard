import { rng, shuffle } from "../../rng";
import type { How } from "./list";

export type BankItem = {
  id: string; level: number; type: How;
  /** 빈칸 앞, 뒤 */
  before: string; after: string;
  /** 맞는 말(첫 번째가 대표), 틀린 말 */
  right: string[]; wrong: string;
  ko: string;
  /** 고르기: 보기 순서. OX: 밑줄에 보일 말. 배열: 섞은 카드 */
  options: string[]; shown: string; cards: string[];
};

const tidy = (s: string) => s.replace(/ \/ /g, " ");
/** 문장에서 나온 번호. 은행에 문장을 넣고 빼도 다른 문장의 번호는 그대로다. 문장을 고치면 그 문장의 번호는 바뀐다 */
export function idOf(sentence: string) {
  let h = 0x811c9dc5;
  for (const c of sentence) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0;
  return h.toString(36);
}
/** "포인트|난이도|문장 [맞는 말/틀린 말]|해석" 한 줄 */
export function parse(line: string) {
  const [point, level, text, ko] = line.split("|");
  const m = text.match(/\[([^\]/]+)\/([^\]/]+)\]/);
  if (!m) throw new Error(`문항 형식: ${line}`);
  const at = m.index ?? 0, right = m[1].split("=");
  const whole = text.slice(0, at) + right[0] + text.slice(at + m[0].length), chunks = whole.replace(/[.?]$/, "").split(" / ");
  return { id: idOf(tidy(whole)), point, level: Number(level), before: tidy(text.slice(0, at)), after: tidy(text.slice(at + m[0].length)), right, wrong: m[2], ko, chunks };
}
type Line = ReturnType<typeof parse>;

/** 단계마다 낼 문항 수: 똑같이 나누고, 문장이 모자란 단계의 몫은 다른 단계로 */
export function split(count: number, room: number[]) {
  const out = room.map(() => 0);
  for (let left = count; left > 0;) {
    const open = room.map((r, i) => i).filter((i) => out[i] < room[i]);
    if (!open.length) break;
    for (const i of open) if (left > 0) { out[i]++; left--; }
  }
  return out;
}

/**
 * 고른 포인트와 난이도의 문장을 steps 차례로 푼다. 단계마다 쉬운 문장부터.
 * count가 전체보다 적으면 포인트와 난이도를 돌아가며 한 문장씩 뽑고, 단계끼리는 되도록 같은 문장을 쓴다
 */
export function bankItems(source: string, want: { points: string[]; levels: string[]; steps: How[][] }, count: number, seed: number): BankItem[] {
  const next = rng(seed);
  const all = source.split("\n").map(parse).filter((x) => want.points.includes(x.point) && want.levels.includes(String(x.level)));
  const groups = shuffle(want.points.flatMap((p) => want.levels.map((l) => shuffle(all.filter((x) => x.point === p && String(x.level) === l), next))), next);
  const row: Line[] = [];
  for (let i = 0; row.length < all.length; i++) row.push(...groups.flatMap((g) => g.slice(i, i + 1)));
  const pools = want.steps.map(([h]) => (h === "order" ? row.filter((x) => x.chunks.length > 1) : row));
  const sizes = split(count, pools.map((p) => p.length));
  return want.steps.flatMap((types, k) => {
    const mine = shuffle(pools[k].slice(0, sizes[k]), next).sort((a, b) => a.level - b.level);
    const kinds = shuffle(mine.map((_, i) => types[i % types.length]), next);
    // OX는 맞는 문장과 틀린 문장이 반씩
    const show = shuffle(kinds.filter((x) => x === "ox").map((_, i) => i % 2 === 0), next);
    return mine.map(({ chunks, id, level, before, after, right, wrong, ko }, i) => {
      let cards = shuffle(chunks, next);
      if (cards.join() === chunks.join()) cards = [...cards.slice(1), cards[0]];
      return { id: `${id}-${k + 1}`, level, before, after, right, wrong, ko, type: kinds[i], options: shuffle([right[0], wrong], next), shown: kinds[i] !== "ox" || show.pop() ? right[0] : wrong, cards };
    });
  });
}

/** 전체 문장(배열 채점용, 문장부호 없이) */
export const sentenceOf = (x: BankItem) => (x.before + x.right[0] + x.after).replace(/[.?]$/, "");
export const same = (a: string, b: string) => a.trim().toLowerCase().replace(/\s+/g, " ").replace(/[\u2018\u2019]/g, "'").replace(/[.?]$/, "") === b.toLowerCase();
/** 첫 글자 힌트: "to leave" -> "t_ l____" */
export const hint = (s: string) => s.replace(/[A-Za-z']+/g, (w) => w[0] + "_".repeat(w.length - 1));

export function gradeBank(x: BankItem, a: string): boolean {
  const { type } = x;
  if (type === "pick") return a === x.right[0];
  if (type === "ox") return a === (x.shown === x.right[0] ? "O" : "X");
  if (type === "order") return a === sentenceOf(x);
  return x.right.some((r) => same(a, r));
}
