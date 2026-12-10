// 모든 화면 URL을 만드는 유일한 곳. 화면 코드에 경로 문자열을 직접 쓰지 않는다.
// 정적 export라 동적 경로 대신 짧은 쿼리 경로를 쓴다 (PLAN §3.1). basePath는 next/link가 붙인다.

export type StudentTab = "overview" | "classes" | "attendance" | "homework" | "words" | "credits" | "reading" | "notes" | "apps";
export type ClassTab = "lessons" | "attendance" | "homework" | "extra-homework" | "student-homework" | "words" | "credits" | "notes" | "students" | "timetable";

const q = (path: string, params: Record<string, string | number | undefined>) => {
  const s = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== "")
    .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`)
    .join("&");
  return s ? `${path}?${s}` : path;
};

export const to = {
  student: (id: string, tab?: StudentTab) => q("/s", { id, tab }),
  class: (id: string, o: { term?: string; tab?: ClassTab; test?: number } = {}) => q("/c", { id, ...o }),
  teacher: (id: string) => q("/t", { id }),
  room: (id: string) => q("/r", { id }),
  course: (id: number) => q("/course", { id }),
  term: (id: string) => q("/term", { id }),
  day: (date: string) => q("/d", { date }),
};

/** 미리보기 패널 대상: URL의 &peek=student:S123 */
export type PeekKind = "student" | "class" | "teacher" | "room" | "course" | "term" | "day";
export const peekParam = (kind: PeekKind, id: string | number) => `${kind}:${id}`;
export const parsePeek = (v: string | null): { kind: PeekKind; id: string } | null => {
  const i = v?.indexOf(":") ?? -1;
  return v && i > 0 ? { kind: v.slice(0, i) as PeekKind, id: v.slice(i + 1) } : null;
};
