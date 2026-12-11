import { useQuery } from "@tanstack/react-query";
import { supabase, today, type Tables } from "@core";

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
