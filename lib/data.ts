"use client";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "./supabase";

/* ───────── 타입 ───────── */
export type Program = "elementary" | "middle";
export type Room = { id: string; name: string; capacity: number | null };
export type Teacher = { id: string; name: string; kind: "KT" | "FT"; room_id: string | null; honorific?: "Mr." | "Ms." | null };
/** 유인물 등 대외용 표기: "Mr. Aleksei" (호칭 없으면 이름만) */
export const teacherLabel = (t: Pick<Teacher, "name" | "honorific">) => (t.honorific ? `${t.honorific} ${t.name}` : t.name);
export type ClassRow = {
  id: string; name: string; program: Program; days: "MWF" | "TTH" | "MF"; room_id: string | null;
  homeroom_teacher_id: string | null; reading_platform: "myON" | "Bookr" | null; sort: number;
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
export type WordResult = { test_id: number; student_id: string; score: number | null; retest_result: "pass" | "fail" | "unable" | null; retest_score: number | null };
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
export const DAY_LABEL = ["일", "월", "화", "수", "목", "금", "토"];
export const DAYS_OF: Record<ClassRow["days"], number[]> = { MWF: [1, 3, 5], TTH: [2, 4], MF: [1, 5] };
export const STATUS_LABEL: Record<StudentStatus, string> = { active: "재원", new: "신규", moving: "반 이동", leaving: "퇴원 예정", on_leave: "휴원" };
export const ATT_LABEL: Record<Attendance["status"], string> = { present: "출석", late: "지각", early_leave: "조퇴", absent: "결석" };
export const HW_LABEL: Record<HomeworkRecord["completion"], string> = { done: "완료", partial: "일부", none: "안 함" };
export const RETEST_LABEL = { pass: "통과", fail: "미통과", unable: "잔류불가" } as const;
export const hhmm = (t: string) => t.slice(0, 5);
export const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
export const fmtMin = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
export const studentName = (s: Pick<Student, "name_ko" | "name_en">) => (s.name_en ? `${s.name_ko} (${s.name_en})` : s.name_ko);

/** 로컬 날짜 YYYY-MM-DD */
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const parseISO = (s: string) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
export const addDays = (s: string, n: number) => { const d = parseISO(s); d.setDate(d.getDate() + n); return iso(d); };
export const today = () => iso(new Date());
export const weekdayOf = (s: string) => parseISO(s).getDay();
export const mdLabel = (s: string) => { const d = parseISO(s); return `${d.getMonth() + 1}/${d.getDate()}(${DAY_LABEL[d.getDay()]})`; };
export const startOfWeek = (s: string) => addDays(s, -((weekdayOf(s) + 6) % 7)); // 월요일

/** 단어시험 통과 기준: 직접 설정값, 없으면 만점 − ⌊만점 × 10%⌋ */
export const passScore = (t: Pick<WordTest, "max_score" | "pass_score">) =>
  t.pass_score ?? (t.max_score != null ? t.max_score - Math.floor(t.max_score * 0.1) : null);

/* ───────── 조회 훅 ───────── */
export function useQuery<T>(fn: () => PromiseLike<{ data: T | null; error: { message: string } | null }>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(fn, deps);
  useEffect(() => {
    let alive = true;
    setLoading(true);
    Promise.resolve(run()).then(({ data, error }) => {
      if (!alive) return;
      setData(data); setError(error?.message ?? null); setLoading(false);
    });
    return () => { alive = false; };
  }, [run, tick]);
  return { data, error, loading, reload: () => setTick((t) => t + 1), setData };
}

/** 기준 정보(반·선생님·교실) — 화면 어디서나 쓰므로 한 번만 불러 캐시 */
type Base = { classes: ClassRow[]; teachers: Teacher[]; rooms: Room[] };
let baseCache: Promise<Base> | null = null;
export function loadBase(): Promise<Base> {
  if (!baseCache) {
    baseCache = Promise.all([
      supabase.from("classes").select("*").order("sort"),
      supabase.from("teachers").select("*").order("name"),
      supabase.from("rooms").select("*").order("id"),
    ]).then(([c, t, r]) => ({ classes: (c.data ?? []) as ClassRow[], teachers: (t.data ?? []) as Teacher[], rooms: (r.data ?? []) as Room[] }));
  }
  return baseCache;
}
export function useBase() {
  const [base, setBase] = useState<Base | null>(null);
  useEffect(() => { loadBase().then(setBase); }, []);
  return base;
}

export const SLOT_SELECT = "id,class_id,weekday,start_time,end_time,course_id,teacher_id,room_id,courses(name)";
