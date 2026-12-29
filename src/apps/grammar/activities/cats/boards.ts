import { rng, shuffle } from "../../rng";

/** 판: 동그라미가 차례로 쳐지는 마릿수. first는 첫 한 마리를 부르는 말, twice는 cat 없는 꼴도 묻는 차례 */
type Board = { id: string; groups: number[]; first?: "a" | "one"; twice: boolean[] };
// 꼴이 바뀌는 a/one, other(s), the other(s)는 늘 두 번, 꼴이 같은 one, some, another는 처음 나올 때만 두 번
export const BOARDS: Board[] = [
  { id: "two", groups: [1, 1], first: "a", twice: [true, true] },
  { id: "three", groups: [1, 1, 1], first: "one", twice: [false, true, true] },
  { id: "six", groups: [2, 2, 2], twice: [true, true, true] },
  { id: "nine", groups: [1, 2, 6], first: "a", twice: [true, true, true] },
];
/** 거꾸로: 영어를 읽고 뛸 고양이를 고른다. 이미 끝난 2마리와 남은 4마리 */
const READS = [{ id: "others", say: "Others jump.", many: true }, { id: "another", say: "Another jumps.", many: false }];

export type Scene = {
  /** 자리별 털색 번호 */
  coats: number[];
  /** 앞 차례에 끝난 자리, 지금 차례의 자리, 아직 남은 자리 */
  done: number[]; now: number[]; rest: number[];
};
export type SayItem = Scene & {
  id: string; kind: "say"; noun: "cat" | "cats" | ""; answer: string; options: string[];
  /** 같은 동그라미를 두 번째로 묻는가(동그라미를 다시 그리지 않고 cat만 붙거나 떨어진다) */
  again: boolean;
  /** 이 동그라미의 마지막 문항인가(답하면 고양이가 뛴다) */
  end: boolean;
  /** cat 있는 꼴과 없는 꼴 */
  pair: [string, string];
};
export type ReadItem = Scene & { id: string; kind: "read"; say: string; many: boolean };
export type CatItem = SayItem | ReadItem;

/** 차례마다 맞는 말과 보기. 맞을 수도 있는 말(남은 전부일 때 others 등)은 보기에 넣지 않는다 */
function words(size: number, at: number, last: boolean, first: "a" | "one"): { noun: string; alone: string; nounOpts: string[]; aloneOpts: string[] } {
  if (at === 0) return size === 1
    ? { noun: first, alone: "one", nounOpts: [first, "other", "others"], aloneOpts: ["one", "a", "others"] }
    : { noun: "some", alone: "some", nounOpts: ["some", "one", "another"], aloneOpts: ["some", "one", "another"] };
  if (last) {
    const o = size === 1 ? ["the other", "the others", "others"] : ["the other", "the others", "another"];
    return size === 1 ? { noun: "the other", alone: "the other", nounOpts: o, aloneOpts: o }
      : { noun: "the other", alone: "the others", nounOpts: o, aloneOpts: ["the others", "the other", "another"] };
  }
  const o = size === 1 ? ["another", "other", "others"] : ["other", "others", "the other", "the others"];
  return { noun: size === 1 ? "another" : "other", alone: size === 1 ? "another" : "others", nounOpts: o, aloneOpts: o };
}

const upTo = (n: number) => Array.from({ length: n }, (_, i) => i);

/** 판 순서는 고정(2, 3, 6, 9마리). seed로는 자리, 털색, 보기 순서, 묻는 순서만 바뀐다 */
export function catItems(seed: number): CatItem[] {
  const next = rng(seed);
  const out: CatItem[] = [];
  const read = (i: number) => {
    const spots = shuffle(upTo(6), next);
    out.push({ kind: "read", ...READS[i], id: `read-${READS[i].id}`, coats: upTo(6).map(() => Math.floor(next() * 3)), done: spots.slice(0, 2), now: [], rest: spots.slice(2) });
  };
  for (const b of BOARDS) {
    const total = b.groups.reduce((x, y) => x + y, 0);
    const spots = shuffle(upTo(total), next), coats = upTo(total).map(() => Math.floor(next() * 3));
    let from = 0;
    b.groups.forEach((size, at) => {
      const scene = { coats, done: spots.slice(0, from), now: spots.slice(from, from + size), rest: spots.slice(from + size) };
      const w = words(size, at, at === b.groups.length - 1, b.first ?? "one");
      const noun = size === 1 ? "cat" as const : "cats" as const;
      const pair: [string, string] = [`${w.noun} ${noun}`, w.alone];
      const base = { ...scene, kind: "say" as const, pair };
      const withCat = { ...base, id: `${b.id}-${at}-cat`, noun, answer: w.noun, options: shuffle(w.nounOpts, next) };
      const alone = { ...base, id: `${b.id}-${at}`, noun: "" as const, answer: w.alone, options: shuffle(w.aloneOpts, next) };
      // 첫 두 판은 cat이 있는 꼴부터, 다음부터는 순서를 섞는다
      const flip = total > 3 && next() < 0.5;
      const asked = !b.twice[at] ? [withCat] : flip ? [alone, withCat] : [withCat, alone];
      asked.forEach((q, i) => out.push({ ...q, again: i > 0, end: i === asked.length - 1 }));
      from += size;
    });
    if (b.id === "six") read(0);
    if (b.id === "nine") read(1);
  }
  return out;
}

/** 고른 자리("0,3")가 명령에 맞는가. 뒤 문장이 The others라서 두 마리 이상 남아야 한다 */
export function readOk(item: ReadItem, answer: string): boolean {
  const got = [...new Set(answer.split(",").filter(Boolean).map(Number))];
  if (!got.every((x) => item.rest.includes(x)) || item.rest.length - got.length < 2) return false;
  return item.many ? got.length >= 2 : got.length === 1;
}
