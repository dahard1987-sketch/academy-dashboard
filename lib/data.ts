"use client";
import { useQuery as useRQ } from "@tanstack/react-query";
import { supabase, DAY_LABEL, currentTermId } from "@core";
export { DAY_LABEL, iso, parseISO, addDays, today, weekdayOf, mdLabel, startOfWeek, hhmm, toMin, fmtMin, useQuery } from "@core";

/* ───────── 타입 ───────── */
export type Program = "elementary" | "middle";
export type Room = { id: string; name: string; capacity: number | null };
export type Teacher = { id: string; name: string; kind: "KT" | "FT"; room_id: string | null; honorific?: "Mr." | "Ms." | null };
/** 유인물 등 대외용 표기: "Mr. Aleksei" (호칭 없으면 이름만) */
export const teacherLabel = (t: Pick<Teacher, "name" | "honorific">) => (t.honorific ? `${t.honorific} ${t.name}` : t.name);
export type ClassRow = {
  id: string; name: string; program: Program; days: "MWF" | "TTH" | "MF"; room_id: string | null;
  homeroom_teacher_id: string | null; reading_platform: "myON" | "Bookr" | null; sort: number;
  term_id: string; prev_class_id: string | null;
};
export type Slot = {
  id: number; class_id: string; weekday: number; start_time: string; end_time: string;
  course_id: number | null; teacher_id: string | null; room_id: string | null;
  courses: { name: string } | null;
};
export type StudentStatus = "active" | "new" | "moving" | "leaving" | "on_leave";
export type Student = {
  id: string; name_ko: string; name_en: string | null; grade: string | null; school: string | null;
  status: StudentStatus; note: string | null; homeroom_class_id: string | null;
};
export type CalEvent = { id: number; title: string; start_date: string; end_date: string; kind: string; audience: "all" | "staff"; note: string | null };
export type LessonItem = {
  id: number; class_id: string; date: string; lesson_no: number | null; course: string | null; progress: string | null;
  homework: string | null; homework_due: string | null; actual_progress: string | null; actual_done: boolean;
};
export type WordTest = { id: number; class_id: string; date: string; range: string | null; max_score: number | null; pass_score: number | null; effective_pass_score?: number | null };
export type WordResult = { test_id: number; student_id: string; score: number | null; retest_result: "pass" | "fail" | "unable" | null; retest_score: number | null; override?: "leniency" | "ticket" | null };
export type Attendance = { class_id: string; date: string; student_id: string; status: "present" | "late" | "early_leave" | "absent"; reason: string | null };
export type HomeworkRecord = { lesson_item_id: number; student_id: string; completion: "done" | "partial" | "none"; recorded_at: string };
export type OnehourCheck = { class_id: string; date: string; student_id: string; word: boolean; sentence: boolean; speaking: boolean };
export type ReadingLog = { id: number; student_id: string; books_total: number; recorded_on: string; created_at: string };
export type CreditReason = { id: number; class_id: string | null; name: string; points: number; icon: string | null; hidden: boolean };
export type CreditEvent = { id: number; student_id: string; class_id: string | null; reason_id: number | null; points: number; note: string | null; created_at: string };
export type Note = { id: number; student_id: string; kind: "counseling" | "note"; content: string; created_by: string | null; created_at: string };
export type Assessment = { id: number; class_id: string; date: string; title: string; max_score: number | null };
export type AssessmentResult = { assessment_id: number; student_id: string; score: number | null };

/* ───────── 표기 ───────── */
export const DAYS_OF: Record<ClassRow["days"], number[]> = { MWF: [1, 3, 5], TTH: [2, 4], MF: [1, 5] };
export const STATUS_LABEL: Record<StudentStatus, string> = { active: "재원", new: "신규", moving: "반 이동", leaving: "퇴원 예정", on_leave: "휴원" };
export const ATT_LABEL: Record<Attendance["status"], string> = { present: "출석", late: "지각", early_leave: "조퇴", absent: "결석" };
export const HW_LABEL: Record<HomeworkRecord["completion"], string> = { done: "완료", partial: "일부", none: "안 함" };
export const RETEST_LABEL = { pass: "통과", fail: "미통과", unable: "잔류불가" } as const;
export const studentName = (s: Pick<Student, "name_ko" | "name_en">) => (s.name_en ? `${s.name_ko} (${s.name_en})` : s.name_ko);


/** 단어시험 통과 기준: 직접 설정값, 없으면 만점 − ⌊만점 × 10%⌋ */
export const passScore = (t: Pick<WordTest, "max_score" | "pass_score">) =>
  t.pass_score ?? (t.max_score != null ? t.max_score - Math.floor(t.max_score * 0.1) : null);

/* ───────── 조회 훅 ───────── */
/** 기준 정보(반·선생님·교실) — 화면 어디서나 쓰므로 한 번만 불러 캐시. 반은 그 학기 반만(기본 오늘 학기) */
type Base = { term: string; classes: ClassRow[]; teachers: Teacher[]; rooms: Room[] };
const baseCache = new Map<string, Promise<Base>>();
export function loadBase(term = currentTermId()): Promise<Base> {
  let p = baseCache.get(term);
  if (!p) {
    p = Promise.all([
      supabase.from("classes").select("*").eq("term_id", term).order("sort"),
      supabase.from("teachers").select("*").order("name"),
      supabase.from("rooms").select("*").order("id"),
    ]).then(([c, t, r]) => {
      const e = c.error ?? t.error ?? r.error;
      // 실패를 빈 반 목록으로 돌려주면 "반 없음"으로 보인다. 던져서 react-query가 다시 시도하게 한다
      if (e) { baseCache.delete(term); throw new Error(e.message); }
      return { term, classes: (c.data ?? []) as ClassRow[], teachers: (t.data ?? []) as Teacher[], rooms: (r.data ?? []) as Room[] };
    });
    baseCache.set(term, p);
  }
  return p;
}
/** 반 목록이 바뀐 뒤(새 학기 만들기) 다시 읽게 한다 */
export const dropBase = () => baseCache.clear();
export function useBase(term?: string) {
  const t = term ?? currentTermId();
  return useRQ({ queryKey: ["base", t], queryFn: () => loadBase(t), staleTime: Infinity }).data ?? null;
}
/** 반 하나가 속한 학기의 기준 정보. 지난 학기나 다음 학기 반을 링크로 열 때 쓴다 */
export function useBaseFor(classId?: string | null) {
  const cur = useBase();
  const known = !classId || !cur || cur.classes.some((c) => c.id === classId);
  const term = useRQ({
    queryKey: ["class-term", classId], enabled: !known, staleTime: Infinity,
    queryFn: async () => (await supabase.from("classes").select("term_id").eq("id", classId!).maybeSingle()).data?.term_id ?? null,
  }).data;
  const other = useBase(term ?? undefined);
  return known ? cur : term === undefined ? null : term === null ? cur : other;
}

export const SLOT_SELECT = "id,class_id,weekday,start_time,end_time,course_id,teacher_id,room_id,courses(name)";
