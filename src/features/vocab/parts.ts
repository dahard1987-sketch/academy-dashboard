// 세트를 열 개쯤씩 끊어 푸는 규칙(화면 없음). 묶음마다 낱말카드, 객관식, 쓰기를 하고 다음 묶음으로 간다
import type { CardState } from "./api";
import { PATH, stepsOf, type PathMode, type Phase, type Step } from "./path";

const SIZE = 10;
/** 교재 순서대로 고르게 자른다(7에서 14개) */
export function chunksOf<T>(xs: T[]): T[][] {
  const n = Math.max(1, Math.round(xs.length / SIZE)), at = (i: number) => Math.round((i * xs.length) / n);
  return xs.length ? Array.from({ length: n }, (_, i) => xs.slice(at(i), at(i + 1))) : [];
}

export type PartMode = Extract<PathMode, "flash" | "choice" | "typing">;
export const isPart = (m: string): m is PartMode => m === "flash" || m === "choice" || m === "typing";
export type Part = { /** 묶음의 카드 */ ids: string[]; steps: Step[]; /** 단계마다 남은 카드 */ left: Record<PartMode, string[]> };
export type Course = { parts: Part[]; /** 지금 묶음. 다 했으면 -1 */ at: number; steps: Step[] };

/** 묶음마다의 단계. 대상은 연 단계는 서버에 고정된 것, 안 연 단계는 plan. 먼저 자르고 푼 것을 빼므로 풀어도 묶음의 경계가 움직이지 않는다 */
export function courseOf(cards: string[], rows: Phase[], n: Parameters<typeof stepsOf>[1], plan: (m: PartMode) => string[]): Course {
  const inSet = new Set(cards), steps = stepsOf(rows, n, (id, mode) => mode === "irregular" || inSet.has(id));
  const of = (m: PartMode) => {
    const row = rows.find((r) => r.mode === m), on = steps.some((s) => s.mode === m);
    return { all: new Set(!on ? [] : row ? [...row.targets, ...(m === "typing" ? n.typing : [])] : plan(m)), solved: new Set(row?.solved) };
  };
  const by = { flash: of("flash"), choice: of("choice"), typing: of("typing") };
  const parts = chunksOf(cards).map((ids): Part => {
    const all = (m: PartMode) => ids.filter((id) => by[m].all.has(id)), left = (m: PartMode) => all(m).filter((id) => !by[m].solved.has(id));
    return { ids, left: { flash: left("flash"), choice: left("choice"), typing: left("typing") },
      steps: PATH.flatMap(({ mode, dir }) => (isPart(mode) && all(mode).length ? [{ mode, dir, total: all(mode).length, left: left(mode).length, opened: rows.some((r) => r.mode === mode) }] : [])) };
  });
  return { parts, at: parts.findIndex((p) => p.steps.some((s) => s.left)), steps };
}

/** 끝난 학습 길 회차 하나(vocab_runs.summary). final: 끝에 헷갈린 단어만 모아 푼 것 */
export type PathRun = { test_id: number; mode: string; finished_at: string; path: "part" | "final"; missed: string[] | null; /** final에서 해결한 카드 */ solved: string[] | null };
/** 이 세트를 풀면서 틀렸고 아직 모아 풀지 않은 단어. 낱말카드의 몰라는 처음 보는 단어라 세지 않는다. since: 단계를 처음 연 때(초기화 전의 기록은 세지 않는다) */
export function confusedOf(runs: PathRun[], since: string | undefined): Set<string> {
  const out = new Set<string>();
  if (!since) return out;
  const from = Date.parse(since);
  for (const r of runs.filter((x) => Date.parse(x.finished_at) >= from).sort((a, b) => Date.parse(a.finished_at) - Date.parse(b.finished_at))) {
    if (r.path === "final") r.solved?.forEach((id) => out.delete(id)); else if (r.mode !== "flash") r.missed?.forEach((id) => out.add(id));
  }
  return out;
}
export const openedAt = (rows: Phase[]) => rows.map((r) => r.opened_at).sort((a, b) => Date.parse(a) - Date.parse(b))[0] as string | undefined;

export const MIX = 3;
/** 중간 복습: 앞 묶음에서 헷갈린 단어를 이번 쓰기에(쓰기로 못 내는 단어는 객관식에) 섞는다. 본 지 오래된 것부터 */
export function mixFor(course: Course, mode: PartMode, confused: Set<string>, canType: Set<string>, state: Map<string, CardState>): string[] {
  if (mode === "flash" || course.at < 1) return [];
  const seen = (id: string) => Date.parse(state.get(id)?.last_at ?? "") || 0;
  return course.parts.slice(0, course.at).flatMap((p) => p.ids).filter((id) => canType.has(id) === (mode === "typing") && (confused.has(id) || (state.get(id)?.debt ?? 0) > 0))
    .sort((a, b) => seen(a) - seen(b)).slice(0, MIX);
}
/** 섞을 단어를 셋에 하나 꼴로 사이에 넣는다. 맨 앞에는 오지 않는다 */
export function weave(ids: string[], mix: string[]) {
  const out = [...ids];
  mix.forEach((id, i) => out.splice(Math.min(out.length, 3 + i * 4), 0, id));
  return out;
}
