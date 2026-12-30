// 모든 화면 URL을 만드는 유일한 곳. 화면 코드에 경로 문자열을 직접 쓰지 않는다.
// 정적 export라 동적 경로 대신 짧은 쿼리 경로를 쓴다 (PLAN §3.1). basePath는 next/link가 붙인다.

export type StudentTab = "overview" | "classes" | "attendance" | "homework" | "study" | "words" | "credits" | "reading" | "notes";
// 현재 반 화면(/teacher/class)의 탭 값. P2에서 /c로 옮길 때 함께 정리
export type ClassTab = "students" | "attendance" | "lessons" | "extra" | "personal" | "homework" | "study" | "words" | "scores" | "credits" | "notes";

const q = (path: string, params: Record<string, string | number | undefined>) => {
  const s = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== "")
    .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`)
    .join("&");
  return s ? `${path}?${s}` : path;
};

export const to = {
  student: (id: string, tab?: StudentTab) => q("/s", { id, tab }),
  // P2 전까지 기존 반 화면을 가리킨다
  class: (id: string, o: { term?: string; tab?: ClassTab; test?: number; lesson?: number; exam?: number; date?: string; section?: "reading" } = {}) => q("/teacher/class", { id, ...o }),
  print: (classId: string, month: string, doc?: "tracker" | "ox") => q("/print/handout", { class: classId, month, doc }),
  /** 성적표. 직원은 고르기(아무것도 없으면 모든 반), 학생과 학부모는 month까지 준 한 장 */
  report: (o: { class?: string; student?: string; month?: string } = {}) => q("/print/report", o),
  schedule: (o: { teacher?: string; class?: string; room?: string } = {}) => q("/teacher/schedule", o),
  teacher: (id: string) => q("/t", { id }),
  room: (id: string) => q("/r", { id }),
  calendar: (date?: string) => q("/calendar", { date }),
  login: () => "/login",
  teacherHome: () => "/teacher",
  classList: () => "/teacher/class",
  handouts: () => "/teacher/handouts",
  director: () => "/director",
  rooms: () => "/director/rooms",
  placement: () => "/director/classes",
  studentHome: (tab?: "record" | "words") => q("/student", { tab }),
  parentHome: () => "/parent",
  books: (o: { term?: string; class?: string; student?: string; teacher?: string; title?: string } = {}) => q("/books", o),
  /** 아무것도 없으면 직원 활동 목록 */
  learn: (o: { tab?: "grammar" | "vocab" | "history"; class?: string; assignment?: number; activity?: string; app?: "listening"; v?: number; pass?: number; /** 직원 미리보기의 설정(JSON) */ config?: string } = {}) => q("/learn", o),
  /** go: 열자마자 다음 단계 시작 */
  vocab: (test: number, o: { go?: boolean } = {}) => q("/learn/vocab", { test, go: o.go ? 1 : undefined }),
  /** 직원: 시험 없이 Day 하나를 학생 화면으로(기록 없음) */
  vocabDay: (day: number) => q("/learn/vocab", { day }),
  /** 직원 단어장. day는 Day 번호 */
  wordbook: (o: { tab?: "cards" | "history"; class?: string; book?: number; day?: number } = {}) => q("/vocab", o),
  bell: () => "/bell",
  /** 밖의 사이트: Bookr에서 매일 새벽 긁어온 책 권수 */
  bookr: () => "https://dahard1987-sketch.github.io/bookr-dashboard/",
  accounts: () => "/director/accounts",
  wordSheet: (test: number) => q("/print/words", { test }),
};

/** 미리보기 패널 대상: URL의 &peek=student:S123 */
export type PeekKind = "student" | "class" | "teacher" | "room" | "course" | "term" | "day";
export const peekParam = (kind: PeekKind, id: string | number) => `${kind}:${id}`;
export const parsePeek = (v: string | null): { kind: PeekKind; id: string } | null => {
  const i = v?.indexOf(":") ?? -1;
  return v && i > 0 ? { kind: v.slice(0, i) as PeekKind, id: v.slice(i + 1) } : null;
};
