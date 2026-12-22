import { useQuery } from "@tanstack/react-query";
import { supabase, type Tables } from "@core";

export type TeacherData = {
  teacher: Tables<"teachers"> & { rooms: { name: string } | null };
  homeroom: Pick<Tables<"classes">, "id" | "name">[];
};

export const teacherKeys = { one: (id: string) => ["teacher", id] as const };

const must = <T,>(r: { data: T | null; error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message); return r.data as T; };

/** 없는 선생님이면 null */
async function fetchTeacher(id: string): Promise<TeacherData | null> {
  const [t, h] = await Promise.all([
    supabase.from("teachers").select("*, rooms(name)").eq("id", id).maybeSingle(),
    supabase.from("classes").select("id,name").eq("homeroom_teacher_id", id).order("sort"),
  ]);
  const teacher = must(t) as TeacherData["teacher"] | null;
  return teacher ? { teacher, homeroom: must(h) } : null;
}

export const useTeacher = (id: string) => useQuery({ queryKey: teacherKeys.one(id), queryFn: () => fetchTeacher(id), enabled: !!id });
