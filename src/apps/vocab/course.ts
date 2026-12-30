// 세트 자료에서 지금 할 것을 고른다(화면 없음): 묶음의 단계, 그 뒤의 예문과 불규칙, 끝의 모아 풀기
import { perCard, type Pace } from "@features/study";
import { courseOf, isPart, nextStep, TAKE, type Course, type PartMode, type PathMode, type Step, type StepMode, type useSet } from "@features/vocab";
import { targetsFor, weakOf } from "./plan";

export type SetData = NonNullable<ReturnType<typeof useSet>["data"]>;
export const cardsOf = (d: SetData) => [...d.cards, ...d.verbs.now, ...d.verbs.past];

export function courseFor(d: SetData): Course {
  const ids = new Set(cardsOf(d).map((c) => c.id)), plan = (m: PathMode) => targetsFor(m, d.cards, d.verbs, d.state);
  const typing = plan("typing"), unknown = plan("flash");
  const rows = d.phases.map((p) => ({ ...p, targets: p.targets.filter((id) => ids.has(id)) }));
  return courseOf(d.cards.map((c) => c.id), rows, { typing, unknown: unknown.length, examples: plan("example").length, verbs: d.verbs.now.length + Math.min(d.verbs.past.length, TAKE.verbsPast), weak: weakOf(d.cards, d.verbs, d.state, d.confused).length },
    (m: PartMode) => (m === "typing" ? typing : unknown));
}

/** 지금 할 것 하나. no: 몇 번째 묶음인지(묶음이 아니면 없음) */
export type Now = { mode: StepMode; steps: Step[]; left: number; ms: number; no?: number; of: number };
export function nowOf(c: Course, pace: Pace): Now | undefined {
  const part = c.at < 0 ? undefined : c.parts[c.at], step = nextStep(part?.steps ?? c.steps.filter((s) => !isPart(s.mode)));
  if (!step) return;
  const steps = part?.steps ?? c.steps;
  return { mode: step.mode, steps, left: step.left, ms: (part ? steps : [step]).reduce((a, s) => a + s.left * perCard(s.mode, pace), 0), no: part && c.at + 1, of: c.parts.length };
}
