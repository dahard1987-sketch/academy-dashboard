import { useQuery } from "@tanstack/react-query";
import { fetchAll, supabase, type Tables } from "@core";

export type Account = Pick<Tables<"profiles">, "user_id" | "login_id" | "role" | "display_name" | "student_id" | "teacher_id">;

const RANK = ["director", "teacher", "student", "parent"];
/** 사람이 아닌 연동용 계정(독서 기록 자동 연동). 초기화하면 연동이 끊긴다 */
const HIDDEN = new Set(["bookr-sync"]);

/** 모든 계정(원장 화면). 역할 순서, 그 안에서 아이디 순 */
export const useAccounts = () =>
  useQuery({
    queryKey: ["accounts"],
    queryFn: () => fetchAll<Account>((a, b) => supabase.from("profiles")
      .select("user_id,login_id,role,display_name,student_id,teacher_id").order("login_id").range(a, b))
      .then((r) => r.filter((x) => !HIDDEN.has(x.login_id)).sort((x, y) => RANK.indexOf(x.role) - RANK.indexOf(y.role))),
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
  : e.message.includes("no_user") ? "없는 계정" : e.message;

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
