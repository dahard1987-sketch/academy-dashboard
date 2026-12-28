import { useQuery } from "@tanstack/react-query";
import { addDays, to, today } from "@core";
import { fetchStudentHomework, type StudentHw } from "@features/homework";
import { bestOf, useStudentAssignments, type AppName } from "@features/learning";
import { NO_PACE, perCard, usePace } from "@features/study";
import { dayNames, nextStep, useMySets, type Step } from "@features/vocab";

/** 온라인으로 푸는 할 일 하나. key는 `vocab:시험`, `grammar:과제`, `listening:과제` */
export type Todo = {
  key: string; kind: "vocab" | AppName; title: string; due: string; href: string; done: boolean; started: boolean;
  /** 남은 시간(ms) */
  left: number;
  /** 단어 세트의 단계 */
  steps?: Step[]; score?: { got: number; max: number };
};
const AHEAD = 14; // 단어시험은 앞으로 2주까지. 그 안에 없으면 가장 가까운 하나

/** 급한 순: 기한, 하던 것, 짧은 것 */
const order = (a: Todo, b: Todo) => a.due.localeCompare(b.due) || Number(b.started) - Number(a.started) || a.left - b.left || a.key.localeCompare(b.key);

/** 학생 한 명의 할 일. 온라인 활동(급한 순)과 선생님이 확인하는 숙제 */
export function useTodo(student: string) {
  const t = today();
  const sets = useMySets(student), tasks = useStudentAssignments(student), pace = usePace(student);
  const paper = useQuery({ queryKey: ["student", student, "homework", t], queryFn: () => fetchStudentHomework(student, t) });
  const p = pace.data ?? NO_PACE;
  const ahead = (sets.data ?? []).filter((s) => s.date >= t && s.total > 0);
  const near = ahead.filter((s) => s.date <= addDays(t, AHEAD));
  const vocab = (near.length ? near : ahead.slice(0, 1)).map((s): Todo => ({
    key: `vocab:${s.id}`, kind: "vocab", title: dayNames(s.days), due: s.date, href: to.vocab(s.id, { go: true }),
    done: !nextStep(s.steps), started: s.steps.some((x) => x.opened), steps: s.steps,
    left: s.steps.reduce((a, x) => a + x.left * perCard(x.mode, p), 0),
  }));
  const grammar = (tasks.data ?? []).filter((r) => !r.revoked_at && r.learning_assignments!.opens_on <= t && t <= r.learning_assignments!.due_on).map((r): Todo => {
    const a = r.learning_assignments!, app: AppName = a.app === "listening" ? "listening" : "grammar", best = bestOf(r.learning_attempts), done = r.learning_attempts.some((x) => x.passed);
    return {
      key: `${app}:${a.id}`, kind: app, title: a.title, due: a.due_on, href: to.learn({ assignment: a.id }), done, started: !!best && !done,
      left: done ? 0 : ((a.config as { questionCount?: number }).questionCount ?? 0) * perCard(`${app}:${a.activity}`, p),
      score: best && { got: best.score, max: best.max_score },
    };
  });
  const online = [...vocab, ...grammar].sort(order);
  const paperTodo: StudentHw[] = (paper.data ?? []).filter((h) => h.status !== "done" && (!h.date || h.date >= t || h.kind === "personal"))
    .sort((a, b) => (a.date ?? "9").localeCompare(b.date ?? "9"));
  const qs = [sets, tasks, paper];
  return {
    open: online.filter((x) => !x.done), done: online.filter((x) => x.done), paper: paperTodo,
    pending: qs.some((q) => q.isPending), fetching: qs.some((q) => q.isFetching), failed: qs.some((q) => q.isError && !q.data),
    retry: () => { for (const q of qs) if (q.isError) void q.refetch(); },
  };
}
