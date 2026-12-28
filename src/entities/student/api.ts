import { useQuery } from "@tanstack/react-query";
import { currentTermId, fetchAll, must, supabase, type Attendance, type ClassRow, type CreditEvent, type ReadingLog, type Student } from "@core";

type Named = { classes: { name: string } | null };

/** 학생 하나에 딸린 모든 조회는 ["student", id, …]. 저장한 쪽에서 ["student", id]를 무효화하면 함께 갱신된다 */
const key = (id: string, part: string) => ["student", id, part] as const;

/** 학생이 그 학기에 듣는 반(기본 지금 학기). 학부모도 이 조회로 자녀 한 명의 반만 본다 */
export type StudentClass = Pick<ClassRow, "id" | "name" | "days">;
export async function fetchStudentClasses(id: string, term = currentTermId()) {
  const rows = must<{ classes: StudentClass | null }[]>(await supabase.from("enrollments").select("classes!inner(id,name,days,term_id)").eq("student_id", id).eq("classes.term_id", term));
  return rows.flatMap((r) => r.classes ?? []);
}
export const useStudentClasses = (id: string, term = currentTermId()) => useQuery({ queryKey: [...key(id, "classes"), term], queryFn: () => fetchStudentClasses(id, term) });

export const useStudent = (id: string, term = currentTermId()) => useQuery({
  queryKey: [...key(id, "card"), term], enabled: !!id,
  queryFn: async () => {
    const [s, classes] = await Promise.all([supabase.from("students").select("*").eq("id", id).maybeSingle(), fetchStudentClasses(id, term)]);
    const student = must<Student | null>(s);
    return student && { student, classes };
  },
});

/** 로그인한 학생 본인 또는 학부모의 자녀(볼 수 있는 학생만 온다) */
export const useMyStudents = (user: string) => useQuery({
  queryKey: ["student", "mine", user],
  queryFn: async () => must<Student[]>(await supabase.from("students").select("*").order("id")),
});

export const useAttendance = (id: string) => useQuery({
  queryKey: key(id, "attendance"),
  queryFn: async () => must(await supabase.from("attendance").select("*, classes(name)").eq("student_id", id).order("date", { ascending: false }).limit(60)) as (Attendance & Named)[],
});

export const useCredits = (id: string) => useQuery({
  queryKey: key(id, "credits"),
  queryFn: () => fetchAll<CreditEvent & { credit_reasons: { name: string } | null }>((a, b) => supabase.from("credit_events").select("*, credit_reasons(name)").eq("student_id", id).order("created_at", { ascending: false }).order("id").range(a, b)),
});

/** 크레딧 내역에 보일 사유. 지급할 때 사유 이름을 note에도 남기므로 같은 말은 한 번만 */
export const creditLabel = (reason: string | null | undefined, note: string | null) => [...new Set([reason, note].filter(Boolean))].join(", ") || "-";

export async function setStudentStatus(id: string, status: Student["status"]) {
  const { error } = await supabase.from("students").update({ status }).eq("id", id);
  return error?.message;
}

export const useReading = (id: string) => useQuery({
  queryKey: key(id, "reading"),
  queryFn: async () => must(await supabase.from("reading_logs").select("*").eq("student_id", id).order("recorded_on", { ascending: false }).order("created_at", { ascending: false }).order("id", { ascending: false })) as ReadingLog[],
});

/** 학기별 수강 반 이력(최근부터)과 그 기간의 담임(삭제한 선생님 포함, 바뀌었으면 순서대로). 끝은 반 학기 끝을 넘지 않는다 */
export type ClassStint = { id: number; class_id: string; name: string; term_id: string; started_at: string; ended_at: string | null; teachers: { id: string; name: string }[] };
type Homeroom = { teacher_id: string; started_at: string; ended_at: string | null; teachers: { name: string } | null };
type HistoryRow = Omit<ClassStint, "name" | "term_id" | "teachers"> & { classes: { name: string; term_id: string; terms: { end_date: string } | null; class_homerooms: Homeroom[] } | null };
export const useClassHistory = (id: string) => useQuery({
  queryKey: key(id, "class-history"),
  queryFn: async () => {
    const rows = must<HistoryRow[]>(await supabase.from("enrollment_history").select("id,class_id,started_at,ended_at,classes(name,term_id,terms(end_date),class_homerooms(teacher_id,started_at,ended_at,teachers(name)))")
      .eq("student_id", id).order("started_at", { ascending: false }).order("id", { ascending: false }));
    return rows.map(({ classes, ...r }): ClassStint => {
      const at = (s: string) => Date.parse(s);
      const until = Math.min(r.ended_at ? at(r.ended_at) : Infinity, classes?.terms ? at(`${classes.terms.end_date}T00:00:00+09:00`) : Infinity);
      const during = (classes?.class_homerooms ?? []).filter((h) => at(h.started_at) < until && (!h.ended_at || at(h.ended_at) > at(r.started_at)))
        .sort((a, b) => a.started_at.localeCompare(b.started_at));
      const teachers = [...new Map(during.map((h) => [h.teacher_id, { id: h.teacher_id, name: h.teachers?.name ?? h.teacher_id }])).values()];
      return { ...r, name: classes?.name ?? r.class_id, term_id: classes?.term_id ?? "", teachers };
    });
  },
});

/** 모든 학생의 이름과 상태. 검색, 교재, 원장 홈이 함께 쓴다 */
export type StudentIndexRow = Pick<Student, "id" | "name_ko" | "name_en" | "status">;
export const useStudentIndex = (staleTime = 5 * 60_000) => useQuery({
  queryKey: ["student-index"], staleTime,
  queryFn: () => fetchAll<StudentIndexRow>((a, b) => supabase.from("students").select("id,name_ko,name_en,status").order("name_ko").order("name_en").order("id").range(a, b)),
});
