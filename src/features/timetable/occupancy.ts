import { toMin } from "@core";

export const OPEN = 14 * 60 + 30, CLOSE = 21 * 60; // 운영 시간 14:30–21:00 (390분)

/** 운영 시간 중 교실을 쓴 비율. 두 반이 같은 시간에 써도 그 시간은 한 번만 센다 */
export function occupancy(slots: { start_time: string; end_time: string }[]) {
  const iv = slots.map((s) => [Math.max(toMin(s.start_time), OPEN), Math.min(toMin(s.end_time), CLOSE)] as const).filter(([a, b]) => b > a).sort((a, b) => a[0] - b[0]);
  let used = 0, cur: [number, number] | null = null;
  for (const [a, b] of iv) { if (!cur || a > cur[1]) { if (cur) used += cur[1] - cur[0]; cur = [a, b]; } else cur[1] = Math.max(cur[1], b); }
  if (cur) used += cur[1] - cur[0];
  return Math.round((used / (CLOSE - OPEN)) * 100);
}

export const heat = (p: number) => p === 0 ? "bg-surface-200 text-foreground-muted" : p < 25 ? "bg-brand/10 text-foreground-light" : p < 45 ? "bg-brand/25 text-foreground" : p < 65 ? "bg-brand/45 text-foreground" : "bg-brand text-white";
