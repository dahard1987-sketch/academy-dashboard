import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchAll, supabase } from "@core";
import type { Student } from "@/lib/data";

/** 수강 행 하나(반 명단의 한 줄) */
export type RosterRow = { class_id: string; student_id: string; is_homeroom: boolean; students: Student };
export const rosterKeys = { all: ["roster"] as const, of: (ids: string[]) => ["roster", ...ids] as const };

const fetchRoster = (ids: string[]) =>
  fetchAll<RosterRow>((a, b) => supabase.from("enrollments").select("class_id,student_id,is_homeroom,students(*)")
    .in("class_id", ids).order("class_id").order("student_id").range(a, b));

/** 여러 반의 명단 */
export const useRoster = (ids: string[]) =>
  useQuery({ queryKey: rosterKeys.of(ids), queryFn: () => fetchRoster(ids), enabled: ids.length > 0 });

const failText = (e: { code?: string; message: string }) =>
  e.message.includes("homeroom_taken") ? "그 학기 담임반이 이미 있음" : e.code === "23505" ? "이미 그 반에 있음" : e.message;

/** 명단 바꾸기. 실패하면 이유 글자를 돌려준다. 이력은 DB 트리거가 남긴다 */
export function useRosterActions() {
  const qc = useQueryClient();
  const done = (error: { code?: string; message: string } | null) => {
    // 명단이 바뀌면 반 학생 목록, 학생 화면, 검색 목록, 원장 홈도 다시 읽는다(옛 useQuery는 legacy 키)
    for (const k of [rosterKeys.all, ["student"], ["student-index"], ["legacy"]]) void qc.invalidateQueries({ queryKey: k });
    return error ? failText(error) : null;
  };
  return {
    /** 새 학기 반에 넣기. 담임 표시는 원래 수강 행에서 이어받는다 */
    place: async (classId: string, studentId: string, homeroom: boolean) =>
      done((await supabase.from("enrollments").insert({ class_id: classId, student_id: studentId, is_homeroom: homeroom })).error),
    /** 같은 학기 안에서 반 옮기기(담임 표시도 함께) */
    move: async (r: Pick<RosterRow, "class_id" | "student_id">, to: string) =>
      done((await supabase.from("enrollments").update({ class_id: to }).eq("class_id", r.class_id).eq("student_id", r.student_id)).error),
    /** 빼기 */
    remove: async (r: Pick<RosterRow, "class_id" | "student_id">) =>
      done((await supabase.from("enrollments").delete().eq("class_id", r.class_id).eq("student_id", r.student_id)).error),
    setStatus: async (sid: string, status: Student["status"]) =>
      done((await supabase.from("students").update({ status }).eq("id", sid)).error),
  };
}

/**
 * 새 학생 만들고 반에 넣기(담임반). 학생은 만들었는데 수강 추가가 실패했으면 made(만든 id)를 돌려준다.
 * 다시 누를 때 made를 주면 학생을 또 만들지 않고 수강만 넣는다. 이미 들어가 있으면 성공으로 본다.
 */
export async function addStudent(classId: string, f: { name_ko: string; name_en: string; grade: string; school: string }, made?: string): Promise<{ error?: string; made?: string }> {
  let id = made;
  if (!id) {
    const { data: last, error: e1 } = await supabase.from("students").select("id").order("id", { ascending: false }).limit(1);
    if (e1) return { error: e1.message };
    const next = `s${String(Number(last?.[0]?.id?.slice(1) ?? 0) + 1).padStart(3, "0")}`;
    const a = await supabase.from("students").insert({ id: next, name_ko: f.name_ko.trim(), name_en: f.name_en.trim() || null,
      grade: f.grade || null, school: f.school || null, status: "new", homeroom_class_id: classId });
    if (a.error) return { error: a.error.message };
    id = next;
  }
  const b = await supabase.from("enrollments").insert({ class_id: classId, student_id: id, is_homeroom: true });
  if (!b.error || (b.error.code === "23505" && !b.error.message.includes("homeroom_taken"))) return {};
  return { error: failText(b.error), made: id };
}
