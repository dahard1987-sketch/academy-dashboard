import { useQuery } from "@tanstack/react-query";
import type { Student } from "@/lib/data";
import { currentTermId, must as mustRows, supabase, termRange, today, type Tables } from "@core";

export type PeekSlot = Pick<Tables<"timetable_slots">, "id" | "weekday" | "start_time" | "end_time" | "teacher_id" | "room_id"> & {
  courses: { name: string } | null; teachers: { name: string } | null;
};
export type PeekStudent = Pick<Tables<"students">, "id" | "name_ko" | "name_en" | "status">;
export type PeekLesson = Pick<Tables<"lesson_items">, "id" | "date" | "course" | "progress" | "homework" | "homework_due">;
export type ClassPeekData = {
  cls: Tables<"classes"> & { teachers: { name: string; honorific: string | null } | null; rooms: { name: string } | null };
  slots: PeekSlot[]; students: PeekStudent[]; last: PeekLesson | null; next: PeekLesson | null;
  test: Pick<Tables<"word_tests">, "id" | "date" | "range"> | null;
};

export const classKeys = { peek: (id: string) => ["class", id, "peek"] as const };

const must = <T,>(r: { data: T | null; error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message); return r.data as T; };

async function fetchPeek(id: string): Promise<ClassPeekData> {
  const t = today();
  const lessons = "id,date,course,progress,homework,homework_due";
  const [cls, slots, enr, last, next, test] = await Promise.all([
    supabase.from("classes").select("*, teachers:homeroom_teacher_id(name,honorific), rooms(name)").eq("id", id).single(),
    supabase.from("timetable_slots").select("id,weekday,start_time,end_time,teacher_id,room_id,courses(name),teachers(name)").eq("class_id", id).order("weekday").order("start_time"),
    supabase.from("enrollments").select("students(id,name_ko,name_en,status)").eq("class_id", id),
    supabase.from("lesson_items").select(lessons).eq("class_id", id).lte("date", t).order("date", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("lesson_items").select(lessons).eq("class_id", id).gt("date", t).order("date").limit(1).maybeSingle(),
    supabase.from("word_tests").select("id,date,range").eq("class_id", id).gte("date", t).order("date").limit(1).maybeSingle(),
  ]);
  const students = must(enr).map((e: { students: PeekStudent | PeekStudent[] | null }) => (Array.isArray(e.students) ? e.students[0] : e.students))
    .filter((s): s is PeekStudent => !!s).sort((a, b) => (a.name_en ?? a.name_ko).localeCompare(b.name_en ?? b.name_ko));
  return { cls: must(cls) as ClassPeekData["cls"], slots: must(slots) as unknown as PeekSlot[], students,
    last: must(last), next: must(next), test: must(test) };
}

export const useClassPeek = (id: string | undefined) =>
  useQuery({ queryKey: classKeys.peek(id ?? ""), queryFn: () => fetchPeek(id!), enabled: !!id });

export type Term = Tables<"terms">;
export const termKeys = { all: ["terms"] as const };

/** 만들어 둔 학기 목록(오래된 것부터) */
export const useTerms = () =>
  useQuery({ queryKey: termKeys.all, queryFn: async () => mustRows<Term[]>(await supabase.from("terms").select("*").order("start_date")) });

/** 고를 수 있는 학기: 만든 학기 중 지금 학기와 그 뒤(withPast면 지난 학기도). 지금 학기 행이 없어도 넣는다 */
export function pickableTerms(terms: Term[] | undefined, withPast = false): string[] {
  const cur = currentTermId(), start = (id: string) => termRange(id).start;
  const ids = new Set((terms ?? []).map((t) => t.id).filter((id) => withPast || start(id) >= start(cur)));
  ids.add(cur);
  return [...ids].sort((a, b) => start(a).localeCompare(start(b)));
}

/** 다음 학기 만들기(지금 학기 반과 시간표 복사). 이미 있으면 그 학기를 돌려준다 */
export async function createNextTerm(): Promise<string> {
  const { data, error } = await supabase.rpc("term_next");
  if (error) throw new Error(error.message);
  return data as string;
}

/** 반 화면 머리의 이전 학기 반, 다음 학기 반 */
export type ClassRef = { id: string; name: string; term_id: string };
export async function fetchTermLinks(id: string, prevId: string | null) {
  const [prev, next] = await Promise.all([
    prevId ? supabase.from("classes").select("id,name,term_id").eq("id", prevId).maybeSingle() : { data: null, error: null },
    supabase.from("classes").select("id,name,term_id").eq("prev_class_id", id).order("sort"),
  ]);
  return { prev: mustRows<ClassRef | null>(prev), next: mustRows<ClassRef[]>(next) ?? [] };
}

/** 반 명단(이름순). 담임반 표시는 이 반 수강 행의 is_homeroom으로(학기마다 다르다). 아니면 다른 반이 담임반 */
export const fetchClassStudents = (classId: string) =>
  supabase.from("enrollments").select("is_homeroom, students(*)").eq("class_id", classId)
    .then(({ data, error }) => ({ data: (data ?? []).map((r) => { const x = r as unknown as { is_homeroom: boolean; students: Student | null };
      return x.students && { ...x.students, homeroom_class_id: x.is_homeroom ? classId : null }; })
      .filter((s): s is Student => !!s).sort((a, b) => a.name_ko.localeCompare(b.name_ko, "ko")), error }));
