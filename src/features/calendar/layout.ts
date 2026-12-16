import { addDays, parseISO } from "@core";

export type Ev = { id: number; start_date: string; end_date: string };
export type Bar<E extends Ev> = { e: E; col: number; span: number; lane: number; head: boolean; tail: boolean };

const days = (a: string, b: string) => Math.round((parseISO(b).getTime() - parseISO(a).getTime()) / 86400000);

/** 한 주(일요일 시작) 안의 일정 막대 배치: 긴 일정부터 빈 줄(lane)에 */
export function weekBars<E extends Ev>(sunday: string, events: E[]): Bar<E>[] {
  const sat = addDays(sunday, 6);
  const inWeek = events.filter((e) => e.start_date <= sat && e.end_date >= sunday)
    .sort((a, b) => a.start_date.localeCompare(b.start_date) || days(b.start_date, b.end_date) - days(a.start_date, a.end_date) || a.id - b.id);
  const lanes: number[][] = []; // lane → 차지한 칸
  return inWeek.map((e) => {
    const s = e.start_date < sunday ? sunday : e.start_date, en = e.end_date > sat ? sat : e.end_date;
    const col = days(sunday, s), span = days(s, en) + 1;
    const cols = Array.from({ length: span }, (_, i) => col + i);
    let lane = lanes.findIndex((l) => cols.every((c) => !l.includes(c)));
    if (lane === -1) { lane = lanes.length; lanes.push([]); }
    lanes[lane].push(...cols);
    return { e, col, span, lane, head: e.start_date >= sunday, tail: e.end_date <= sat };
  });
}
