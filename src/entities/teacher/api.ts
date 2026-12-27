import { useQuery } from "@tanstack/react-query";
import { currentTermId, must, supabase, type Tables } from "@core";

export type TeacherData = {
  teacher: Tables<"teachers"> & { rooms: { name: string } | null };
  homeroom: Pick<Tables<"classes">, "id" | "name">[];
};

export const teacherKeys = { one: (id: string, term: string) => ["teacher", id, term] as const };

/** 없는 선생님이면 null */
async function fetchTeacher(id: string, term: string): Promise<TeacherData | null> {
  const [t, h] = await Promise.all([
    supabase.from("teachers").select("*, rooms(name)").eq("id", id).maybeSingle(),
    supabase.from("classes").select("id,name").eq("homeroom_teacher_id", id).eq("term_id", term).order("sort"),
  ]);
  const teacher = must(t) as TeacherData["teacher"] | null;
  return teacher ? { teacher, homeroom: must(h) } : null;
}

export const useTeacher = (id: string, term = currentTermId()) => useQuery({ queryKey: teacherKeys.one(id, term), queryFn: () => fetchTeacher(id, term), enabled: !!id });
