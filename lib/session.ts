// 목업 로그인 상태. 서버가 없으므로 브라우저 저장소에 역할만 기억한다.
export type Role = "teacher" | "student" | "parent" | "director";
const KEY = "hagwonplan-role";
const ROLES: Role[] = ["teacher", "student", "parent", "director"];

export function getRole(): Role | null {
  try {
    const v = localStorage.getItem(KEY);
    return ROLES.includes(v as Role) ? (v as Role) : null;
  } catch {
    return null;
  }
}

export function setRole(role: Role) {
  try {
    localStorage.setItem(KEY, role);
  } catch {
    /* 저장소를 못 쓰면 이번 이동에서만 유지된다 */
  }
}

export function clearRole() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* noop */
  }
}
