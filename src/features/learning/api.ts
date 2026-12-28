import { useQuery, useQueryClient } from "@tanstack/react-query";
import { changed, must, supabase, type Tables } from "@core";

export type Assignment = Tables<"learning_assignments">;
/** 과제를 푸는 앱 */
export type AppName = "grammar" | "listening";
export type Attempt = Pick<Tables<"learning_attempts">, "id" | "score" | "max_score" | "passed" | "submitted_at">;
/** 반 과제 한 개와 대상 학생별 제출 */
export type ClassAssignment = Assignment & { learning_recipients: { student_id: string; revoked_at: string | null; learning_attempts: Attempt[] }[] };
/** 학생 한 명이 받은 과제와 그 학생의 제출 */
export type MyAssignment = { revoked_at: string | null; learning_assignments: Assignment | null; learning_attempts: Attempt[] };
export type NewAssignment = Pick<Assignment, "class_id" | "title" | "app" | "activity" | "content_version" | "opens_on" | "due_on"> & { config: Record<string, unknown> };

const ATT = "learning_attempts(id,score,max_score,passed,submitted_at)";
export const learnKeys = {
  class: (id: string) => ["learning", "class", id] as const,
  student: (id: string) => ["student", id, "learning"] as const,
  one: (id: number) => ["learning", "assignment", id] as const,
};

export const useClassAssignments = (classId: string) => useQuery({
  queryKey: learnKeys.class(classId),
  queryFn: async () => must<ClassAssignment[]>(await supabase.from("learning_assignments")
    .select(`*, learning_recipients(student_id,revoked_at,${ATT})`).eq("class_id", classId).order("due_on", { ascending: false }).order("id", { ascending: false })),
});

export const useStudentAssignments = (studentId: string) => useQuery({
  queryKey: learnKeys.student(studentId),
  queryFn: async () => (must<MyAssignment[]>(await supabase.from("learning_recipients")
    .select(`revoked_at, learning_assignments(*), ${ATT}`).eq("student_id", studentId)) ?? [])
    .filter((r) => r.learning_assignments)
    .sort((a, b) => b.learning_assignments!.due_on.localeCompare(a.learning_assignments!.due_on)),
});

export const useAssignment = (id: number) => useQuery({
  queryKey: learnKeys.one(id),
  queryFn: async () => must<Assignment | null>(await supabase.from("learning_assignments").select("*").eq("id", id).maybeSingle()),
});

export function useAssignmentActions(classId: string) {
  const qc = useQueryClient();
  const done = (e: { message: string } | null) => { void qc.invalidateQueries({ queryKey: learnKeys.class(classId) }); void changed.records(); return e?.message; };
  return {
    create: async (a: NewAssignment) => done((await supabase.from("learning_assignments").insert(a)).error),
    remove: async (id: number) => done((await supabase.from("learning_assignments").delete().eq("id", id)).error),
  };
}

/** 제출(학생 본인만). 같은 id를 같은 내용으로 다시 보내면 기존 결과가 온다 */
export async function submitAttempt(id: string, assignment: number, score: number, max: number, payload: object) {
  const { data, error } = await supabase.rpc("submit_attempt", { p_id: id, p_assignment: assignment, p_score: score, p_max: max, p_payload: payload as never });
  if (error) throw new Error(error.message);
  return data as unknown as Tables<"learning_attempts">;
}

/** 대상 학생 중 통과한 사람 수와 대상 수(취소된 대상 제외) */
export const progressOf = (a: ClassAssignment) => {
  const live = a.learning_recipients.filter((r) => !r.revoked_at);
  return { passed: live.filter((r) => r.learning_attempts.some((x) => x.passed)).length, total: live.length };
};
/** 가장 좋은 점수 */
export const bestOf = (xs: Attempt[]) => xs.reduce<Attempt | undefined>((b, x) => (!b || x.score > b.score ? x : b), undefined);
