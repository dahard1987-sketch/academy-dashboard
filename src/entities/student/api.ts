import { useQuery } from "@tanstack/react-query";
import { addDays, supabase, today } from "@core";
import type { Attendance, CreditEvent, HomeworkRecord, LessonItem, ReadingLog, Student } from "@/lib/data";

export type ClassRef = { id: string; name: string };
type Named = { classes: { name: string } | null };
export type PersonalHw = { id: number; class_id: string | null; title: string; due_date: string | null; done: boolean };

/** 학생 하나에 딸린 모든 조회는 ["student", id, …]. 저장한 쪽에서 ["student", id]를 무효화하면 함께 갱신된다 */
const key = (id: string, part: string) => ["student", id, part] as const;
const must = (r: { data: unknown; error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message); return r.data; };

export const useStudent = (id: string) => useQuery({
  queryKey: key(id, "card"), enabled: !!id,
  queryFn: async () => {
    const [s, e] = await Promise.all([
      supabase.from("students").select("*").eq("id", id).maybeSingle(),
      supabase.from("enrollments").select("classes(id,name)").eq("student_id", id),
    ]);
    const student = must(s) as Student | null;
    return student && { student, classes: (must(e) as { classes: ClassRef | null }[]).map((x) => x.classes).filter((c): c is ClassRef => !!c) };
  },
});

export const useAttendance = (id: string) => useQuery({
  queryKey: key(id, "attendance"),
  queryFn: async () => must(await supabase.from("attendance").select("*, classes(name)").eq("student_id", id).order("date", { ascending: false }).limit(60)) as (Attendance & Named)[],
});

export const useCredits = (id: string) => useQuery({
  queryKey: key(id, "credits"),
  queryFn: async () => must(await supabase.from("credit_events").select("*, credit_reasons(name)").eq("student_id", id).order("created_at", { ascending: false })) as (CreditEvent & { credit_reasons: { name: string } | null })[],
});

/** 크레딧 내역에 보일 사유. 지급할 때 사유 이름을 note에도 남기므로 같은 말은 한 번만 */
export const creditLabel = (reason: string | null | undefined, note: string | null) => [...new Set([reason, note].filter(Boolean))].join(", ") || "-";

export async function setStudentStatus(id: string, status: Student["status"]) {
  const { error } = await supabase.from("students").update({ status }).eq("id", id);
  return error?.message;
}

export const useReading = (id: string) => useQuery({
  queryKey: key(id, "reading"),
  queryFn: async () => must(await supabase.from("reading_logs").select("*").eq("student_id", id).order("recorded_on", { ascending: false }).order("created_at", { ascending: false })) as ReadingLog[],
});

/** 오늘과 다가올 마감을 가까운 순으로, 그다음 지난 것을 최근 순으로 */
const byDue = (t: string) => (a: string | null, b: string | null) => {
  const x = a ?? t, y = b ?? t;
  return x >= t && y >= t ? x.localeCompare(y) : y.localeCompare(x);
};

/** 마감이 앞뒤 2주 안인 숙제와 개별 숙제 */
export const useHomework = (id: string, classIds: string[]) => useQuery({
  queryKey: [...key(id, "homework"), ...classIds],
  queryFn: async () => {
    const t = today();
    const [p, l] = await Promise.all([
      supabase.from("student_homework").select("id,class_id,title,due_date,done").eq("student_id", id).order("due_date", { ascending: false, nullsFirst: true }).limit(40),
      supabase.from("lesson_items").select("*, classes(name)").in("class_id", classIds).not("homework", "is", null)
        .gte("homework_due", addDays(t, -14)).lte("homework_due", addDays(t, 14)).order("homework_due", { ascending: false }),
    ]);
    const lessons = must(l) as (LessonItem & Named)[];
    const r = lessons.length ? must(await supabase.from("homework_records").select("*").eq("student_id", id).in("lesson_item_id", lessons.map((x) => x.id))) as HomeworkRecord[] : [];
    const cmp = byDue(t);
    return { personal: (must(p) as PersonalHw[]).sort((a, b) => cmp(a.due_date, b.due_date)), lessons: lessons.sort((a, b) => cmp(a.homework_due, b.homework_due)), done: new Map(r.map((x) => [x.lesson_item_id, x.completion])) };
  },
});
