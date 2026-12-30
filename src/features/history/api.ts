import { useQuery } from "@tanstack/react-query";
import { addDays, fetchAll, kstDate, must, supabase, type Tables } from "@core";
import { dayNames, modeLabel, type Mode } from "@features/vocab";

/** 한 번 앉아서 한 온라인 학습. 단어는 회차, 문법과 리스닝은 제출 하나 */
export type Session = {
  id: string; student: string; app: "vocab" | "grammar" | "listening";
  /** 끝낸 날(하는 중이면 시작한 날)과 시각 */
  day: string; at: string;
  title: string; mode?: string;
  /** 끝낸 것은 처음에 맞힌 수와 푼 수(완료 화면과 같다), 하는 중이면 해결한 수와 전체. 문법과 리스닝은 점수. 자료가 없는 옛 회차는 done이 없다 */
  done?: number; total: number;
  /** 한 번이라도 틀린 단어(카드 id) */
  missed: string[];
  ms: number; open: boolean; passed?: boolean;
};
export type RunRow = Pick<Tables<"vocab_runs">, "id" | "student_id" | "mode" | "started_at" | "finished_at"> & {
  cards: string[]; summary: { ms?: number; known?: number; hard?: number; right?: number; tried?: number; missed?: string[] } | null;
  known: string[] | null; misses: Record<string, number> | null; time: Record<string, number> | null;
  word_tests: { word_test_days: { vocab_days: { title: string; n: number } | null }[] } | null;
};
type AttemptRow = Pick<Tables<"learning_attempts">, "id" | "student_id" | "score" | "max_score" | "passed" | "submitted_at" | "payload"> & { learning_recipients: { learning_assignments: { title: string; app: string } | null } | null };

const dayOf = kstDate;
const sum = (t: Record<string, number> | null) => Object.values(t ?? {}).reduce((a, x) => a + x, 0);
const RUN = "id,student_id,mode,cards,summary,started_at,finished_at,known:state->known,misses:state->misses,time:state->time,word_tests(word_test_days(vocab_days(title,n)))";

export function ofRun(r: RunRow): Session | null {
  const missed = r.summary?.missed ?? Object.keys(r.misses ?? {}), m = r.summary, open = !r.finished_at, ms = m?.ms ?? sum(r.time);
  // 처음 맞힌 수를 남기기 전의 회차는 끝까지 한 것만 정확히 알 수 있다
  const whole = !!m?.known && m.known === r.cards.length, first = m?.right ?? (whole ? Math.max(0, m.known! - (m.hard ?? 0)) : undefined);
  const done = open ? r.known?.length ?? 0 : first, total = open ? r.cards.length : m?.tried ?? r.cards.length;
  if (open ? !done && !missed.length && !ms : m?.tried === 0 || (m?.known === 0 && !m.hard && !missed.length)) return null; // 열기만 하고 풀지 않음
  const days = (r.word_tests?.word_test_days ?? []).flatMap((x) => x.vocab_days ?? []).sort((a, b) => a.n - b.n), at = r.finished_at ?? r.started_at;
  return { id: r.id, student: r.student_id, app: "vocab", day: dayOf(at), at, title: dayNames(days), mode: modeLabel[r.mode as Mode], done, total, missed, ms, open };
}
function ofAttempt(a: AttemptRow): Session {
  const work = a.learning_recipients?.learning_assignments, ms = (a.payload as { ms?: number } | null)?.ms;
  return { id: a.id, student: a.student_id, app: work?.app === "listening" ? "listening" : "grammar", day: dayOf(a.submitted_at), at: a.submitted_at, title: work?.title ?? "", done: a.score, total: a.max_score, missed: [], ms: ms ?? 0, open: false, passed: a.passed };
}

export const historyKey = (students: string[], from: string, to: string) => ["student", students.length === 1 ? students[0] : "many", "history", [...students].sort().join(), from, to] as const;

/** 학생들의 from부터 to까지(포함) 학습. 최근 것부터. ms는 날짜별 시간(끝낸 것은 서버가 센 값, 하는 중인 것은 회차에서) */
export const useHistory = (students: string[], from: string, to: string) => useQuery({
  queryKey: historyKey(students, from, to),
  enabled: students.length > 0,
  queryFn: async () => {
    const start = new Date(`${from}T00:00:00+09:00`).toISOString(), end = new Date(`${addDays(to, 1)}T00:00:00+09:00`).toISOString();
    const [runs, tries, days] = await Promise.all([
      fetchAll<RunRow>((a, b) => supabase.from("vocab_runs").select(RUN).in("student_id", students)
        .or(`and(finished_at.gte.${start},finished_at.lt.${end}),and(finished_at.is.null,started_at.gte.${start},started_at.lt.${end})`).order("id").range(a, b) as never),
      fetchAll<AttemptRow>((a, b) => supabase.from("learning_attempts").select("id,student_id,score,max_score,passed,submitted_at,payload,learning_recipients(learning_assignments(title,app))")
        .in("student_id", students).gte("submitted_at", start).lt("submitted_at", end).order("id").range(a, b) as never),
      fetchAll<Pick<Tables<"study_days">, "student_id" | "day" | "ms">>((a, b) => supabase.from("study_days").select("student_id,day,ms").in("student_id", students).gte("day", from).lte("day", to).order("student_id").order("day").range(a, b)),
    ]);
    const sessions = [...runs.flatMap((r) => ofRun(r) ?? []), ...tries.map(ofAttempt)].sort((a, b) => b.at.localeCompare(a.at));
    const ms = new Map<string, number>(), add = (s: string, d: string, n: number) => ms.set(`${s}:${d}`, (ms.get(`${s}:${d}`) ?? 0) + n);
    days.forEach((d) => add(d.student_id, d.day, d.ms));
    sessions.filter((s) => s.open).forEach((s) => add(s.student, s.day, s.ms));
    return { sessions, ms };
  },
});

export const useMissedWords = (ids: string[]) => useQuery({
  queryKey: ["vocab", "words", [...ids].sort().join()],
  enabled: ids.length > 0, staleTime: 5 * 60_000,
  queryFn: async () => must<{ id: string; word: string; meaning: string }[]>(await supabase.from("vocab_cards").select("id,word,meaning").in("id", ids)).sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)),
});
