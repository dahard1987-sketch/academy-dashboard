import { useQuery } from "@tanstack/react-query";
import { changed, fetchAll, must, supabase, today, type Tables, type Teacher } from "@core";

export type Account = Pick<Tables<"profiles">, "user_id" | "login_id" | "role" | "display_name" | "student_id" | "teacher_id">;

const RANK = ["director", "teacher", "student", "parent"];
/** 사람이 아닌 연동용 계정(독서 기록 자동 연동). 초기화하면 연동이 끊긴다 */
const HIDDEN = new Set(["bookr-sync"]);

/** 삭제한 선생님을 뺀 모든 계정(원장 화면). 역할 순서, 그 안에서 아이디 순 */
export const useAccounts = () =>
  useQuery({
    queryKey: ["accounts"],
    queryFn: () => fetchAll<Account & { teachers: { removed_at: string | null } | null }>((a, b) => supabase.from("profiles")
      .select("user_id,login_id,role,display_name,student_id,teacher_id,teachers(removed_at)").order("login_id").range(a, b))
      .then((r) => r.filter((x) => !HIDDEN.has(x.login_id) && !x.teachers?.removed_at).sort((x, y) => RANK.indexOf(x.role) - RANK.indexOf(y.role))),
  });

export const MIN_PW = 6;
export const WRONG = "지금 비밀번호가 다름";
/** DB private.password_ok와 같은 규칙: 6글자 이상, 72바이트 이하 */
export const pwProblem = (p: string) =>
  [...p].length < MIN_PW ? `${MIN_PW}자 이상` : new TextEncoder().encode(p).length > 72 ? "너무 김" : null;

const failText = (e: { message: string }) =>
  e.message.includes("wrong_password") ? WRONG
  : e.message.includes("password_rule") ? "규칙에 맞지 않음"
  : e.message.includes("forbidden") ? "권한 없음"
  : e.message.includes("no_user") ? "없는 계정"
  : e.message.includes("taken") ? "이미 있는 아이디"
  : e.message.includes("no_student") ? "이미 삭제됨"
  : e.message.includes("no_teacher") ? "이미 삭제됨" : e.message;

/** 본인 비밀번호 바꾸기. 실패하면 이유 글자 */
export async function changeMyPassword(oldPw: string, newPw: string) {
  const { error } = await supabase.rpc("change_my_password", { p_old: oldPw, p_new: newPw });
  return error ? failText(error) : null;
}

/** 원장: 계정 비밀번호 초기화. 그 계정의 다른 로그인은 끊긴다 */
export async function resetPassword(userId: string, newPw: string) {
  const { error } = await supabase.rpc("reset_password", { p_user: userId, p_new: newPw });
  return error ? failText(error) : null;
}

/** 읽기 쉬운 임시 비밀번호(헷갈리는 글자 0 O 1 l I 뺌) */
export function tempPassword(n = 8) {
  const abc = "abcdefghjkmnpqrstuvwxyz23456789";
  const r = crypto.getRandomValues(new Uint32Array(n));
  return Array.from(r, (v) => abc[v % abc.length]).join("");
}

export type NewTeacher = Pick<Teacher, "id" | "name" | "kind" | "room_id"> & { honorific: Teacher["honorific"] };
/** DB teacher_add와 같은 규칙 */
export const idProblem = (id: string) => (/^[a-z][a-z0-9._-]{1,19}$/.test(id) ? null : "영문 소문자로 시작, 2자 이상");

/** 원장: 선생님과 계정 추가. 삭제한 선생님과 아이디, 이름이 같으면 되살아난다 */
export async function addTeacher(t: NewTeacher, pw: string) {
  const { error } = await supabase.rpc("teacher_add", {
    p_id: t.id, p_name: t.name.trim(), p_kind: t.kind, p_room: t.room_id as string, p_honorific: t.honorific as string, p_pw: pw,
  });
  if (error) return failText(error);
  void changed.teachers();
  return null;
}

/** 원장: 선생님 삭제. 지금부터의 담임과 수업은 next에게(없으면 비움) */
export async function removeTeacher(id: string, next: string | null) {
  const { error } = await supabase.rpc("teacher_remove", { p_id: id, p_to: next as string });
  if (error) return failText(error);
  void changed.teachers();
  return null;
}

/** 원장: 학생이나 학부모의 로그인만 삭제 */
export async function removeAccount(userId: string) {
  const { error } = await supabase.rpc("account_remove", { p_user: userId });
  if (error) return failText(error);
  void changed.accounts();
  return null;
}

/** 원장: 학생, 로그인, 기록 모두 삭제. 되돌릴 수 없다 */
export async function removeStudent(id: string) {
  const { error } = await supabase.rpc("student_remove", { p_id: id });
  if (error) return failText(error);
  void changed.accounts(); void changed.roster();
  return null;
}

/** 함께 지워질 기록 수(있는 것만) */
export const useRecordCounts = (id: string | null, on: boolean) => useQuery({
  queryKey: ["student", id, "counts"], enabled: on && !!id, staleTime: 0,
  queryFn: async () => {
    const count = async (label: string, table: "attendance" | "homework_records" | "word_test_results" | "assessment_results" | "exam_answers" | "credit_events" | "counseling_notes" | "reading_logs" | "vocab_runs") => {
      const { count: n, error } = await supabase.from(table).select("*", { count: "exact", head: true }).eq("student_id", id!);
      if (error) throw new Error(error.message);
      return [label, n ?? 0] as const;
    };
    const [who, ...counts] = await Promise.all([
      supabase.from("students").select("name_ko").eq("id", id!).single(),
      count("출결", "attendance"), count("숙제", "homework_records"), count("단어시험", "word_test_results"), count("평가", "assessment_results"), count("성취도 평가", "exam_answers"),
      count("크레딧", "credit_events"), count("상담", "counseling_notes"), count("독서", "reading_logs"), count("단어 학습", "vocab_runs"),
    ]);
    return { name: must<{ name_ko: string }>(who).name_ko, counts: counts.filter(([, n]) => n > 0) };
  },
});

/** 끝나지 않은 학기에서 맡은 반(담임 여부, 수업 칸 수) */
export const useTeacherLoad = (id: string) => useQuery({
  queryKey: ["teacher", id, "load"], staleTime: 0,
  queryFn: async () => {
    type Row = { id: string; name: string; term_id: string; homeroom_teacher_id: string | null; timetable_slots: { teacher_id: string | null }[] };
    const rows = must<Row[]>(await supabase.from("classes").select("id,name,term_id,homeroom_teacher_id,terms!inner(end_date),timetable_slots(teacher_id)")
      .gt("terms.end_date", today()).order("term_id").order("sort"));
    return rows.map((c) => ({ id: c.id, name: c.name, term_id: c.term_id, homeroom: c.homeroom_teacher_id === id, slots: c.timetable_slots.filter((s) => s.teacher_id === id).length }))
      .filter((c) => c.homeroom || c.slots);
  },
});
