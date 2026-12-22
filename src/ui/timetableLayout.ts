import { toMin } from "@core";

const TINTS = [
  "bg-surface-100 [background-image:linear-gradient(rgb(var(--subject-eng)/0.12),rgb(var(--subject-eng)/0.12))] border-subject-eng/35",
  "bg-surface-100 [background-image:linear-gradient(rgb(var(--subject-math)/0.1),rgb(var(--subject-math)/0.1))] border-subject-math/35",
  "bg-surface-100 [background-image:linear-gradient(rgb(var(--subject-kor)/0.1),rgb(var(--subject-kor)/0.1))] border-subject-kor/35",
  "bg-surface-100 [background-image:linear-gradient(rgb(var(--subject-sci)/0.1),rgb(var(--subject-sci)/0.1))] border-subject-sci/35",
];
const DOTS = ["bg-subject-eng", "bg-subject-math", "bg-subject-kor", "bg-subject-sci"];
const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
/** 같은 키는 늘 같은 색 칸 */
export const tintOf = (key: string) => TINTS[hash(key) % TINTS.length];
export const dotOf = (key: string) => DOTS[hash(key) % DOTS.length];

/** 시간표 칸. DB 행이 아니어도 이 네 값만 있으면 그린다 */
export type GridSlot = { id: number; weekday: number; start_time: string; end_time: string };
/** short: 15분 이하 칸(단어시험 등)의 띠 글자 */
export type SlotLabel<S> = (s: S) => { title: string; sub: string; colorKey: string; short?: string };

/** 시간이 겹치는 칸을 나란히: lane번째 줄, 그 무리는 모두 lanes줄 */
export function pack<S extends Pick<GridSlot, "start_time" | "end_time">>(items: S[]) {
  const sorted = [...items].sort((a, b) => toMin(a.start_time) - toMin(b.start_time) || toMin(b.end_time) - toMin(a.end_time));
  const out: { s: S; lane: number; lanes: number }[] = [];
  let group: { s: S; lane: number }[] = []; let end = -1;
  const flush = () => { const n = Math.max(1, ...group.map((g) => g.lane + 1)); group.forEach((g) => out.push({ ...g, lanes: n })); group = []; };
  for (const s of sorted) {
    const st = toMin(s.start_time);
    if (st >= end && group.length) flush();
    const laneEnds: number[] = [];
    group.forEach((g) => { laneEnds[g.lane] = Math.max(laneEnds[g.lane] ?? 0, toMin(g.s.end_time)); });
    let lane = laneEnds.findIndex((e) => e <= st);
    if (lane === -1) lane = laneEnds.length;
    group.push({ s, lane }); end = Math.max(end, toMin(s.end_time));
  }
  if (group.length) flush();
  return out;
}

/** 토요일 수업이 있을 때만 토요일 열 */
export const weekDays = (slots: Pick<GridSlot, "weekday">[]) => (slots.some((s) => s.weekday === 6) ? [1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5]);
