import type { Tables } from "@core";
import type { Dir, Mode } from "./api";

/** 단어 세트의 학습 길. 단어시험지(단어, 불규칙동사, 예문)와 같은 것만 필수. 듣기와 전체 풀이는 자유 학습 */
export const PATH = [
  { mode: "flash", dir: "en" }, { mode: "choice", dir: "en" }, { mode: "typing", dir: "ko" }, { mode: "example", dir: "ko" }, { mode: "irregular", dir: "ko" },
] as const satisfies readonly { mode: Mode; dir: Dir }[];
export type PathMode = (typeof PATH)[number]["mode"];
/** again: 단계를 다 한 뒤 아직 약한 단어. 하나도 없어야 세트가 끝난다 */
export type StepMode = PathMode | "again";
export const modeLabel: Record<Mode | "again", string> = { flash: "낱말카드", choice: "객관식", typing: "쓰기", example: "예문", listen: "듣기", irregular: "불규칙", again: "틀린 단어" };
export type Phase = Pick<Tables<"study_phases">, "test_id" | "mode" | "dir" | "targets" | "solved" | "days" | "opened_at">;
/** 단계 하나. 아직 안 연 단계의 수는 예상 */
export type Step = { mode: StepMode; dir: Dir; total: number; left: number; opened: boolean };

/** 지금 시험 범위에서 연 단계만. 범위가 바뀐 뒤에는 안 연 것으로 보고, 다시 열 때 서버가 대상을 새로 정한다 */
export function livePhases(rows: Phase[], days: { id: number }[]) {
  const now = days.map((d) => d.id).sort((a, b) => a - b).join();
  return rows.filter((r) => r.days.join() === now);
}

/** 시험 범위 이름: "Day 01, Day 02"가 아니라 "Day 01, 02" */
export const dayNames = (days: { title: string }[]) =>
  days.map((d, i) => (i && /^Day \d/.test(d.title) && /^Day \d/.test(days[i - 1].title) ? d.title.slice(4) : d.title)).join(", ");

export const TAKE = { example: 10, verbsPast: 3 };
/** 예문으로 낼 수: 쓰기로 못 내는 카드(only)는 모두, 적어도 10개 */
export const exampleCount = (examples: number, only: number) => Math.min(examples, Math.max(TAKE.example, only));

/** 단계 목록(rows는 livePhases). alive: 아직 있는 카드. 낼 것이 없는 단계(예문 없음, 다 외움, 불규칙 없는 교재)는 뺀다 */
export function stepsOf(rows: Phase[], n: { /** 쓰기로 낼 수 있는 카드(typeable) */ typing: string[]; unknown: number; examples: number; verbs: number; /** 아직 약하거나(부채) 풀면서 헷갈린 카드 */ weak: number }, alive: (id: string, mode: StepMode) => boolean): Step[] {
  const plan: Record<PathMode, number> = { flash: n.unknown, choice: n.unknown, typing: n.typing.length, example: n.examples, irregular: n.verbs };
  // 뒤 단계를 이미 열었으면 건너뛴 앞 단계는 다시 생기지 않는다(다 외워 빠졌던 카드 단계가 쓰기에서 틀려 되살아나는 일)
  const opened = Math.max(-1, ...rows.map((r) => PATH.findIndex((p) => p.mode === r.mode)));
  const steps: Step[] = PATH.map(({ mode, dir }, i) => {
    const row = rows.find((r) => r.mode === mode);
    if (!row) { const n = i < opened ? 0 : plan[mode]; return { mode, dir, total: n, left: n, opened: false }; }
    // 20개만 내던 때 연 쓰기 단계에는 빠진 카드를 더한다(041이 다시 열 때 같이 더한다)
    const targets = [...new Set(mode === "typing" ? [...row.targets, ...n.typing] : row.targets)].filter((id) => alive(id, mode)), solved = new Set(row.solved);
    return { mode, dir, total: targets.length, left: targets.filter((x) => !solved.has(x)).length, opened: true };
  }).filter((s) => s.total > 0);
  return rows.length && n.weak && steps.every((s) => !s.left) ? [...steps, { mode: "again", dir: "ko", total: n.weak, left: n.weak, opened: false }] : steps;
}
export const nextStep = (steps: Step[]) => steps.find((s) => s.left > 0);

type VerbDay = { n: number; vocab_books: { verbs_book_id: number | null; verbs_past: boolean } | null };
/** 불규칙동사 회차: Day 2k-1과 2k가 k회. now는 이번 회, past는 앞 회도 섞는 교재인지. 범위에 그 교재의 Day가 없으면 now가 비어 있다 */
export function verbRounds(days: VerbDay[]) {
  const mine = days.filter((d) => d.vocab_books?.verbs_book_id), past = mine.some((d) => d.vocab_books!.verbs_past);
  const all = [...new Set(mine.map((d) => Math.ceil(d.n / 2)))].sort((a, b) => a - b);
  return { now: past ? all.slice(-1) : all, past: past && (all[all.length - 1] ?? 0) > 1 };
}
/** 그 회의 불규칙동사가 이 범위에서 나오는가 */
export const verbIn = (r: ReturnType<typeof verbRounds>, n: number) => r.now.includes(n) || (r.past && n < r.now[0]);
export const VERBS_PER_ROUND = 7;
export const verbCount = (r: ReturnType<typeof verbRounds>) => r.now.length * VERBS_PER_ROUND + (r.past ? TAKE.verbsPast : 0);
