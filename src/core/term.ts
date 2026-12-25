// 학기: 3개월(봄 3-5, 여름 6-8, 가을 9-11, 겨울 12-2). 범위는 시작 포함, 끝 제외. 날짜는 서울 기준.
// DB의 private.term_id_of와 같은 규칙이다.

export type Season = "spring" | "summer" | "fall" | "winter";
const SEASON_KO: Record<Season, string> = { spring: "봄", summer: "여름", fall: "가을", winter: "겨울" };
const START_MONTH: Record<Season, number> = { spring: 3, summer: 6, fall: 9, winter: 12 };

/** "2026-12-25" → "2026-winter" */
export function termIdOf(date: string): string {
  const y = Number(date.slice(0, 4)), m = Number(date.slice(5, 7));
  if (m <= 2) return `${y - 1}-winter`;
  if (m === 12) return `${y}-winter`;
  return `${y}-${m <= 5 ? "spring" : m <= 8 ? "summer" : "fall"}`;
}

/** 학기 범위 [start, end) */
export function termRange(id: string): { start: string; end: string } {
  const y = Number(id.slice(0, 4)), m = START_MONTH[id.slice(5) as Season] ?? 3;
  const p = (yy: number, mm: number) => `${yy}-${String(mm).padStart(2, "0")}-01`;
  const em = m + 3;
  return { start: p(y, m), end: em > 12 ? p(y + 1, em - 12) : p(y, em) };
}

/** "2026-winter" → "2026 겨울" */
export const termName = (id: string) => `${id.slice(0, 4)} ${SEASON_KO[id.slice(5) as Season] ?? id.slice(5)}`;

/** 오늘(서울)의 학기 */
export const currentTermId = (now = new Date()) => termIdOf(now.toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" }));

/** 이전, 다음 학기 */
export const termShift = (id: string, n: number) => {
  const { start } = termRange(id);
  const d = new Date(Number(start.slice(0, 4)), Number(start.slice(5, 7)) - 1 + 3 * n, 1);
  return termIdOf(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`);
};

/** 기간 [from, to](to가 없으면 계속)이 학기와 겹치는지. to는 포함 */
export const overlapsTerm = (id: string, from: string, to?: string | null) => {
  const { start, end } = termRange(id);
  return from < end && (!to || to >= start);
};
