import { changed, supabase, type Student } from "@core";
import type { RosterRow } from "@entities/class";

const failText = (e: { code?: string; message: string }) =>
  e.message.includes("homeroom_taken") ? "그 학기 담임반이 이미 있음" : e.code === "23505" ? "이미 그 반에 있음" : e.message;

const done = (error: { code?: string; message: string } | null) => {
  void changed.roster();
  return error ? failText(error) : null;
};
/** 명단 바꾸기. 실패하면 이유 글자를 돌려준다. 이력은 DB 트리거가 남긴다 */
export const rosterActions = {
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


/** 새 학생 만들고 반에 넣기(담임반). 둘 중 하나라도 안 되면 둘 다 없던 일(032) */
export async function addStudent(classId: string, f: { name_ko: string; name_en: string; grade: string; school: string }) {
  return done((await supabase.rpc("student_add", { p_class: classId, p_name_ko: f.name_ko, p_name_en: f.name_en, p_grade: f.grade, p_school: f.school })).error);
}
