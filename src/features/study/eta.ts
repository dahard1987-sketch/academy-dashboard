import type { Pace } from "./api";

/** 기록이 없을 때 해결한 문항 하나에 걸린다고 보는 시간(ms, 다시 푸는 것 포함) */
const BASE: Record<string, number> = { flash: 3500, choice: 5500, typing: 10_000, example: 15_000, listen: 11_000, irregular: 14_000, again: 14_000, grammar: 12_000, listening: 25_000 };
const BASE_WEIGHT = 10;  // 기본값은 문항 10개만큼의 무게
const PAST_MAX = 30;     // 지난 기록은 아무리 많아도 30개만큼
const NOW_WEIGHT = 3;    // 지금 회차의 한 문항은 세 문항만큼
export type Solved = { ms: number; cards: number };

/** 그 학생이 그 활동에서 문항 하나를 해결하는 데 걸리는 시간(ms): 기본값, 지난 평균, 지금 회차를 섞는다 */
export function perCard(activity: string, pace: Pace, now?: Solved) {
  const base = BASE[activity.split(":")[0]] ?? BASE.grammar;
  const p = pace.get(activity), past = p ? Math.min(p.cards, PAST_MAX) : 0;
  const n = (now?.cards ?? 0) * NOW_WEIGHT;
  return (base * BASE_WEIGHT + (p ? (p.ms / p.cards) * past : 0) + (now?.ms ?? 0) * NOW_WEIGHT) / (BASE_WEIGHT + past + n);
}

export const minutesLabel = (ms: number) => (ms < 60_000 ? "1분 미만" : `약 ${Math.round(ms / 60_000)}분`);
