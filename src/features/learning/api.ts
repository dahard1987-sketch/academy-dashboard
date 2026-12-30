import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { addDays, changed, fetchAll, must, supabase, today, type Tables } from "@core";

export type Assignment = Tables<"learning_assignments">;
/** 과제를 푸는 앱 */
export type AppName = "grammar" | "listening";
export type Attempt = Pick<Tables<"learning_attempts">, "id" | "score" | "max_score" | "passed" | "submitted_at">;
/** 낸 과제 한 건과 대상 학생별 제출. 반이나 학생 한 명에게 낸다(035) */
export type Given = Assignment & { learning_recipients: { student_id: string; revoked_at: string | null; learning_attempts: Attempt[]; listening_drafts: object | null }[] };
/** 학생 한 명이 받은 과제와 그 학생의 제출 */
export type MyAssignment = { revoked_at: string | null; learning_assignments: Assignment | null; learning_attempts: Attempt[] };
export type NewAssignment = Partial<Pick<Assignment, "class_id" | "student_id">> & Pick<Assignment, "title" | "app" | "activity" | "content_version" | "opens_on" | "due_on"> & { config: Record<string, unknown> };

type Params = Record<string, unknown> | undefined;
/** 과제마다 고르는 설정 한 줄. 고른 값은 config.params[key]. one이면 하나(문자열), 아니면 여럿(배열, 비면 전체) */
export type Setting = { key: string; name: string; one?: boolean; options: { value: string; label: string }[] };
/**
 * 낼 수 있는 활동. app이 없으면 문법. fixed면 문항 수를 바꾸지 못한다(회차 전체를 푼다). short는 묶음 안에서 쓰는 이름.
 * size는 그 설정으로 낼 수 있는 문항 수, presets는 교재 단원을 고르면 채워지는 설정
 */
export type ActivityOption = { settings?: Setting[]; size?: (params: Params) => number; presets?: { book: string; name: string; params: Record<string, unknown> }[]; app?: "listening"; fixed?: boolean; key: string; label: string; short?: string; group?: string; contentVersion: number; maxQuestions: number; defaults: { version: 1; questionCount: number; passCorrect: number; params?: Record<string, unknown> } };
/** 앱이 달라도 활동 이름이 같을 수 있다 */
export const idOf = (a: { app?: string; key: string }) => `${a.app ?? "grammar"}:${a.key}`;
/** 아직 마감 전 */
export const isLive = (a: Assignment) => a.due_on >= today();
export const passOf = (a: Assignment) => (a.config as { passCorrect?: number }).passCorrect ?? 0;

const ATT = "learning_attempts(id,score,max_score,passed,submitted_at)";
const ROW = `*, learning_recipients(student_id,revoked_at,${ATT},listening_drafts(student_id))` as const;
export const learnKeys = {
  given: (of: string) => ["learning", "given", of] as const,
  student: (id: string) => ["student", id, "learning"] as const,
  one: (id: number) => ["learning", "assignment", id] as const,
};

/** 어느 과제들: 반 하나, 학생들의 개인 과제, 최근에 낸 전부(마감이 90일 안) */
export type Scope = { classId: string } | { students: string[] } | "recent";
export const useGiven = (of: Scope) => useQuery({
  queryKey: learnKeys.given(of === "recent" ? of : "classId" in of ? `class:${of.classId}` : [...of.students].sort().join()),
  queryFn: () => fetchAll<Given>((a, b) => {
    const q = supabase.from("learning_assignments").select(ROW);
    const x = of === "recent" ? q.gte("due_on", addDays(today(), -90)) : "classId" in of ? q.eq("class_id", of.classId) : q.in("student_id", of.students);
    return x.order("due_on", { ascending: false }).order("id", { ascending: false }).range(a, b);
  }),
});

export const useStudentAssignments = (studentId: string) => useQuery({
  queryKey: learnKeys.student(studentId),
  queryFn: async () => (await fetchAll<MyAssignment>((a, b) => supabase.from("learning_recipients")
    .select(`revoked_at, learning_assignments(*), ${ATT}`).eq("student_id", studentId).order("assignment_id").range(a, b)))
    .filter((r) => r.learning_assignments)
    .sort((a, b) => b.learning_assignments!.due_on.localeCompare(a.learning_assignments!.due_on)),
});

export const useAssignment = (id: number) => useQuery({
  queryKey: learnKeys.one(id),
  queryFn: async () => must<Assignment | null>(await supabase.from("learning_assignments").select("*").eq("id", id).maybeSingle()),
});

export function useAssignmentActions() {
  const qc = useQueryClient();
  const done = (e: { message: string } | null) => { void qc.invalidateQueries({ queryKey: ["learning", "given"] }); void changed.records(); return e?.message; };
  return {
    /** 여러 반이나 여러 학생이면 여러 건. 모두 되거나 모두 안 된다 */
    create: async (a: NewAssignment[]) => done((await supabase.from("learning_assignments").insert(a)).error),
    remove: async (id: number) => done((await supabase.from("learning_assignments").delete().eq("id", id)).error),
  };
}

/** 확인하고 지운다. 낸 것과 풀던 것이 함께 지워지므로 그 수를 보인다 */
export function useRemoveGiven() {
  const act = useAssignmentActions();
  const [err, setErr] = useState<string>();
  const remove = async (old: Given) => {
    // 목록을 연 뒤에 낸 학생이 있을 수 있어 지금 것을 세고 묻는다
    const now = await supabase.from("learning_assignments").select(ROW).eq("id", old.id).maybeSingle();
    if (now.error) { setErr(now.error.message); return; }
    const a = (now.data ?? old) as unknown as Given;
    const sent = a.learning_recipients.filter((r) => r.learning_attempts.length).length, doing = a.learning_recipients.filter((r) => [r.listening_drafts].flat().some(Boolean)).length;
    if (!confirm([`${a.title} 삭제`, sent && `제출한 학생 ${sent}`, doing && `푸는 중 ${doing}`].filter(Boolean).join(", "))) return;
    setErr(await act.remove(a.id));
  };
  return { err, remove: (a: Given) => void remove(a) };
}

/** 제출(학생 본인만). 같은 id를 같은 내용으로 다시 보내면 기존 결과가 온다 */
export async function submitAttempt(id: string, assignment: number, score: number, max: number, payload: object) {
  const { data, error } = await supabase.rpc("submit_attempt", { p_id: id, p_assignment: assignment, p_score: score, p_max: max, p_payload: payload as never });
  if (error) throw new Error(error.message);
  return data as unknown as Tables<"learning_attempts">;
}

/** 대상 학생 중 통과한 사람 수와 대상 수(취소된 대상 제외) */
export const progressOf = (a: Given) => {
  const live = a.learning_recipients.filter((r) => !r.revoked_at);
  return { passed: live.filter((r) => r.learning_attempts.some((x) => x.passed)).length, total: live.length };
};
/** 가장 좋은 점수 */
export const bestOf = (xs: Attempt[]) => xs.reduce<Attempt | undefined>((b, x) => (!b || x.score > b.score ? x : b), undefined);
