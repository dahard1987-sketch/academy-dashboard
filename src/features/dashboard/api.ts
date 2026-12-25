import { useQuery } from "@tanstack/react-query";
import { addDays, currentTermId, fetchAll, must, supabase, termIdOf, today, weekdayOf, type Tables } from "@core";
import { fetchReading, fetchReadingStats } from "@features/reading";
import { wordState } from "@features/words";
import { passScore, type CalEvent, type ClassRow, type Student, type WordResult, type WordTest } from "@/lib/data";

/** 반별 오늘 현황: 인원, 출결, 오늘 마감 숙제, 최근 단어시험, 이번 주 독서 증가, 재시험 대기 */
export type ClassPulse = {
  n: number; att: number; absent: number;
  hw: { total: number; done: number; title: string } | null;
  test: { date: string; entered: number; retest: number } | null;
  readingUp: number | null; // 이번 주 평균 증가 권수
  lessons: { course: string | null; progress: string | null; homework: string | null }[]; // 오늘 진도
};
type Lesson = Pick<Tables<"lesson_items">, "id" | "class_id" | "homework" | "homework_due">;
type Enrolled = { class_id: string; student_id: string };
type Present = Enrolled & { status: string };

export const pulseKeys = { classes: (ids: string[], day: string) => ["dashboard", "pulse", day, ...ids] as const };

const fetchEnrolled = async (ids: string[]) => fetchAll<Enrolled>((a, b) => supabase.from("enrollments").select("class_id,student_id").in("class_id", ids).order("class_id").order("student_id").range(a, b));
const fetchAttendance = async (ids: string[], day: string) => fetchAll<Present>((a, b) => supabase.from("attendance").select("class_id,student_id,status").in("class_id", ids).eq("date", day).order("class_id").order("student_id").range(a, b));
/** 마감일이 휴일인 숙제는 뺀다. holiday는 마지막 날(day)이 휴일인지 */
async function fetchDue(ids: string[], from: string, day: string) {
  const [lessons, holidays] = await Promise.all([
    supabase.from("lesson_items").select("id,class_id,homework,homework_due").in("class_id", ids).not("homework", "is", null)
      .gte("homework_due", from).lte("homework_due", day).order("homework_due", { ascending: false }).order("id"),
    supabase.from("calendar_events").select("start_date,end_date").eq("kind", "holiday").lte("start_date", day).gte("end_date", from),
  ]);
  const off = must<{ start_date: string; end_date: string }[]>(holidays);
  const isOff = (d: string) => off.some((e) => e.start_date <= d && d <= e.end_date);
  return { due: must<Lesson[]>(lessons).filter((l) => !isOff(l.homework_due!)), holiday: isOff(day) };
}
const fetchTests = async (ids: string[], day: string) => must<WordTest[]>(await supabase.from("word_tests").select("*").in("class_id", ids)
  .lte("date", day).gte("date", addDays(day, -7)).order("date", { ascending: false }));
const fetchChecks = async (lessons: number[]) => (lessons.length ? fetchAll<{ lesson_item_id: number; student_id: string }>((a, b) => supabase.from("homework_records").select("lesson_item_id,student_id")
  .in("lesson_item_id", lessons).order("lesson_item_id").order("student_id").range(a, b)) : []);
/** 점수를 넣었거나 봐줌, 면제권으로 처리한 결과 */
const fetchResults = async (tests: number[]) => (tests.length ? fetchAll<WordResult>((a, b) => supabase.from("word_test_results").select("*")
  .in("test_id", tests).or("score.not.is.null,override.not.is.null").order("test_id").order("student_id").range(a, b)) : []);

async function fetchPulse(ids: string[], day: string): Promise<Record<string, ClassPulse>> {
  const [enr, att, { due }, tests, les] = await Promise.all([
    fetchEnrolled(ids), fetchAttendance(ids, day), fetchDue(ids, day, day), fetchTests(ids, day),
    supabase.from("lesson_items").select("class_id,course,progress,homework").in("class_id", ids).eq("date", day).order("id"),
  ]);
  const sids = [...new Set(enr.map((e) => e.student_id))];
  const [hw, wr, rd] = await Promise.all([fetchChecks(due.map((l) => l.id)), fetchResults(tests.map((t) => t.id)), fetchReadingStats(sids, day)]);
  const lessons = must<(ClassPulse["lessons"][number] & { class_id: string })[]>(les);
  const out: Record<string, ClassPulse> = {};
  for (const id of ids) {
    const members = new Set(enr.filter((e) => e.class_id === id).map((e) => e.student_id));
    const a = att.filter((x) => x.class_id === id && members.has(x.student_id));
    const l = due.find((x) => x.class_id === id);
    const t = tests.find((x) => x.class_id === id);
    const tr = wr.filter((r) => r.test_id === t?.id && members.has(r.student_id));
    const ups = [...members].map((sid) => rd.get(sid)?.up).filter((x) => x != null);
    out[id] = {
      n: members.size, att: a.length, absent: a.filter((x) => x.status === "absent").length,
      hw: l ? { total: members.size, done: hw.filter((h) => h.lesson_item_id === l.id && members.has(h.student_id)).length, title: l.homework ?? "" } : null,
      test: t ? { date: t.date, entered: tr.length, retest: tr.filter((r) => wordState(r, passScore(t)) === "retest").length } : null,
      lessons: lessons.filter((x) => x.class_id === id),
      readingUp: ups.length ? Math.round((ups.reduce((s, x) => s + x, 0) / ups.length) * 10) / 10 : null,
    };
  }
  return out;
}

export const usePulse = (ids: string[], day = today()) =>
  useQuery({ queryKey: pulseKeys.classes(ids, day), queryFn: () => fetchPulse(ids, day), enabled: ids.length > 0 });

/** 담임반 할 일을 고르는 데 쓰는 자료. 하나라도 읽지 못하면 실패로 본다(빈 목록과 구분) */
export async function fetchTodoData(tid: string, day: string) {
  const classes = must<ClassRow[]>(await supabase.from("classes").select("*").eq("homeroom_teacher_id", tid).eq("term_id", termIdOf(day)).order("sort"));
  const ids = classes.map((c) => c.id);
  if (!ids.length) return null;
  const friday = weekdayOf(day) === 5;
  const [enrolled, attendance, { due, holiday }, tests, slots] = await Promise.all([
    fetchEnrolled(ids), fetchAttendance(ids, day), fetchDue(ids, addDays(day, -14), day), fetchTests(ids, day),
    supabase.from("timetable_slots").select("class_id,start_time").in("class_id", ids).eq("weekday", weekdayOf(day)),
  ]);
  const sids = [...new Set(enrolled.map((e) => e.student_id))];
  const [checks, results, reading] = await Promise.all([fetchChecks(due.map((l) => l.id)), fetchResults(tests.map((t) => t.id)), friday && sids.length ? fetchReading(sids, day) : []]);
  return {
    classes, enrolled, attendance, due, tests, checks, results, reading: reading.filter((r) => r.recorded_on === day),
    slots: must<{ class_id: string; start_time: string }[]>(slots), holiday,
  };
}
export type TodoData = NonNullable<Awaited<ReturnType<typeof fetchTodoData>>>;

const rowsOf = async <T,>(run: () => Promise<T[]>): Promise<{ data: T[] | null; error: { message: string } | null }> => {
  try { return { data: await run(), error: null }; } catch (e) { return { data: null, error: { message: (e as Error).message } }; }
};
export const listDirectorStudents = () =>
  rowsOf(() => fetchAll<Student>((a, b) => supabase.from("students").select("*").order("id").range(a, b)));

/** 지금 학기 반(classIds)의 명단만 */
export const listDirectorEnrollments = (classIds: string[]) =>
  rowsOf(() => fetchAll<{ class_id: string; student_id: string; is_homeroom: boolean }>((a, b) =>
    supabase.from("enrollments").select("class_id,student_id,is_homeroom").in("class_id", classIds).order("class_id").order("student_id").range(a, b)));

export const listDirectorEvents = (from: string, through: string) =>
  supabase.from("calendar_events").select("*").lte("start_date", through).gte("end_date", from)
    .in("kind", ["holiday", "exam", "event", "session", "consultation"]).order("start_date").returns<CalEvent[]>();

export const listTeacherEvents = (from: string, through: string) =>
  supabase.from("calendar_events").select("*")
    .lte("start_date", through).gte("end_date", from).not("kind", "in", "(lesson_no,weekly_focus)").order("start_date").returns<CalEvent[]>();

export const listHomeStudents = () =>
  supabase.from("students").select("*").order("id").returns<Student[]>();

export const listHomeEnrollments = (studentId: string, term: string) =>
  supabase.from("enrollments").select("class_id,classes!inner(term_id)").eq("student_id", studentId).eq("classes.term_id", term);

export const listHomeEvents = (from: string, through: string) =>
  supabase.from("calendar_events").select("*").gte("end_date", from).lte("start_date", through).order("start_date").returns<CalEvent[]>();

export const listHandoutEvents = (from: string, through: string) =>
  supabase.from("calendar_events").select("*").or("audience.eq.all,kind.eq.holiday").lte("start_date", through).gte("end_date", from).returns<CalEvent[]>();

export const listHandoutEnrollments = (classId: string) =>
  supabase.from("enrollments").select("students(id,name_ko,name_en,status)").eq("class_id", classId);

type S = { teacher_id: string | null; room_id: string | null; class_id: string; start_time: string; end_time: string };

/** 오늘 요일 전체 강사 시간표 */
export function useTodaySlots(wd: number) {
  return useQuery({
    queryKey: ["dashboard", "staff-slots", wd, currentTermId()],
    queryFn: async () => {
      const { data, error } = await supabase.from("timetable_slots").select("teacher_id,room_id,class_id,start_time,end_time,classes!inner(term_id)").eq("weekday", wd).eq("classes.term_id", currentTermId());
      if (error) throw error;
      return (data ?? []) as S[];
    },
  });
}
