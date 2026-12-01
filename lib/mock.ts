// 목데이터 — 모든 이름·수치는 가상(synthetic)입니다.
export type Subject = "eng" | "math" | "kor" | "sci";
export const SUBJECT_LABEL: Record<Subject, string> = { eng: "영어", math: "수학", kor: "국어", sci: "과학" };
export const DAYS = ["월", "화", "수", "목", "금", "토"] as const;

/** 목업 기준 시각: 2026-11-30(월) 16:40 */
export const NOW = { day: 0, minutes: 16 * 60 + 40, label: "11월 30일 월요일" };

export type Teacher = { id: string; name: string; subject: Subject; phone: string };
export const teachers: Teacher[] = [
  { id: "t1", name: "김서연", subject: "eng", phone: "010-2481-1093" },
  { id: "t2", name: "박준호", subject: "math", phone: "010-7720-4415" },
  { id: "t3", name: "이하늘", subject: "kor", phone: "010-3307-8821" },
  { id: "t4", name: "최민재", subject: "sci", phone: "010-9154-2290" },
];

export type Room = { id: string; name: string; seats: number; floor: number };
export const rooms: Room[] = [
  { id: "r101", name: "101호", seats: 12, floor: 1 },
  { id: "r102", name: "102호", seats: 8, floor: 1 },
  { id: "r201", name: "201호", seats: 16, floor: 2 },
  { id: "r202", name: "202호", seats: 10, floor: 2 },
  { id: "r301", name: "301호 세미나", seats: 20, floor: 3 },
];

export type Session = { id: string; classId: string; day: number; start: number; end: number; roomId: string };
export type ClassGroup = {
  id: string;
  name: string;
  subject: Subject;
  teacherId: string;
  level: string;
  grade: string;
  capacity: number;
  studentIds: string[];
  tuition: number;
};

export type Student = { id: string; name: string; grade: string; school: string; parentId: string };

const studentNames = [
  "정하윤", "강도윤", "윤서아", "임지호", "한예린", "오시우", "서지안", "신유준", "권나은", "황민서",
  "안주원", "송채원", "류건우", "전수아", "홍태민", "고은채", "문하준", "배소율", "조이안", "남궁별",
  "유다인", "노현우", "하지유", "장서진", "곽민준", "성예준", "차윤아", "구하람",
];
const schools = ["가람중", "누리중", "새빛중", "한별고"];
export const students: Student[] = studentNames.map((name, i) => ({
  id: `s${i + 1}`,
  name,
  grade: i < 18 ? `중${(i % 3) + 1}` : `고${(i % 2) + 1}`,
  school: schools[i % 4],
  parentId: `p${i + 1}`,
}));

const ids = (...n: number[]) => n.map((x) => `s${x}`);
export const classes: ClassGroup[] = [
  { id: "c1", name: "중2 영어 심화A", subject: "eng", teacherId: "t1", level: "심화", grade: "중2", capacity: 10, studentIds: ids(1, 2, 3, 4, 5, 6, 7, 8, 9), tuition: 380000 },
  { id: "c2", name: "중3 영어 내신", subject: "eng", teacherId: "t1", level: "내신", grade: "중3", capacity: 8, studentIds: ids(10, 11, 12, 13, 14, 15, 16, 17), tuition: 360000 },
  { id: "c3", name: "고1 영어 독해", subject: "eng", teacherId: "t1", level: "기본", grade: "고1", capacity: 12, studentIds: ids(19, 21, 23, 25, 27), tuition: 420000 },
  { id: "c4", name: "중2 수학 선행", subject: "math", teacherId: "t2", level: "선행", grade: "중2", capacity: 10, studentIds: ids(1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20), tuition: 400000 },
  { id: "c5", name: "고1 수학 기본", subject: "math", teacherId: "t2", level: "기본", grade: "고1", capacity: 14, studentIds: ids(19, 20, 21, 22, 23, 24, 25, 26), tuition: 440000 },
  { id: "c6", name: "중1 국어 독서", subject: "kor", teacherId: "t3", level: "기본", grade: "중1", capacity: 12, studentIds: ids(3, 5, 7, 9, 11, 13), tuition: 300000 },
  { id: "c7", name: "중3 과학 통합", subject: "sci", teacherId: "t4", level: "내신", grade: "중3", capacity: 10, studentIds: ids(1, 3, 5, 15, 17, 18, 28), tuition: 340000 },
  { id: "c8", name: "고2 수학 심화", subject: "math", teacherId: "t2", level: "심화", grade: "고2", capacity: 12, studentIds: ids(19, 20, 22, 24, 26, 27), tuition: 480000 },
  { id: "c9", name: "고1 국어 문학", subject: "kor", teacherId: "t3", level: "내신", grade: "고1", capacity: 14, studentIds: ids(19, 20, 21, 22, 23, 24, 25), tuition: 360000 },
  { id: "c10", name: "중2 과학 기본", subject: "sci", teacherId: "t4", level: "기본", grade: "중2", capacity: 12, studentIds: ids(2, 4, 6, 8, 10, 12, 14, 16, 20), tuition: 320000 },
];

let sid = 0;
const s = (classId: string, day: number, start: string, end: string, roomId: string): Session => {
  const m = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  return { id: `x${++sid}`, classId, day, start: m(start), end: m(end), roomId };
};
export const sessions: Session[] = [
  s("c1", 0, "16:00", "17:30", "r101"), s("c1", 2, "16:00", "17:30", "r101"), s("c1", 4, "16:00", "17:30", "r101"),
  s("c2", 0, "18:00", "19:30", "r102"), s("c2", 3, "18:00", "19:30", "r102"),
  s("c3", 1, "19:00", "21:00", "r201"), s("c3", 3, "19:40", "21:40", "r201"), s("c3", 5, "10:00", "12:00", "r201"),
  s("c4", 0, "18:00", "19:30", "r201"), s("c4", 2, "18:00", "19:30", "r201"), s("c4", 4, "18:00", "19:30", "r202"),
  s("c5", 1, "17:00", "19:00", "r301"), s("c5", 3, "17:00", "19:00", "r301"), s("c5", 5, "13:00", "15:00", "r301"),
  s("c6", 0, "15:30", "17:00", "r202"), s("c6", 3, "15:00", "16:30", "r202"),
  s("c7", 1, "16:00", "17:30", "r202"), s("c7", 4, "16:30", "18:00", "r101"), s("c7", 2, "18:30", "20:00", "r101"),
  s("c2", 2, "18:00", "19:30", "r102"), s("c6", 1, "15:00", "16:30", "r102"), s("c6", 5, "10:00", "12:00", "r101"),
  s("c5", 0, "19:00", "21:00", "r202"),
  s("c8", 1, "19:30", "21:30", "r202"), s("c8", 3, "19:30", "21:30", "r202"), s("c8", 4, "19:40", "21:40", "r201"), s("c8", 5, "09:30", "12:30", "r202"),
  s("c9", 0, "19:40", "21:40", "r301"), s("c9", 2, "19:40", "21:40", "r301"), s("c9", 4, "20:00", "22:00", "r102"), s("c9", 5, "13:00", "15:00", "r201"),
  s("c10", 0, "15:00", "16:50", "r201"), s("c10", 2, "14:30", "16:00", "r102"), s("c10", 4, "14:30", "16:00", "r202"),
];

export type Attendance = "present" | "late" | "absent" | "none";
/** 반 상세용: 최근 6회 출결 (결정적 의사난수) */
export function attendanceFor(studentId: string, classId: string): Attendance[] {
  const seed = [...(studentId + classId)].reduce((a, c) => a + c.charCodeAt(0), 0);
  return Array.from({ length: 6 }, (_, i) => {
    const v = (seed * (i + 7)) % 23;
    return v === 0 ? "absent" : v < 3 ? "late" : "present";
  });
}

export type Homework = { id: string; classId: string; title: string; due: string; done: boolean };
export const homework: Homework[] = [
  { id: "h1", classId: "c1", title: "Unit 7 독해 워크북 p.84–91", due: "12월 2일(수)", done: false },
  { id: "h2", classId: "c4", title: "일차함수 그래프 유형 30문항", due: "12월 2일(수)", done: true },
  { id: "h3", classId: "c7", title: "전기회로 실험 보고서", due: "12월 4일(금)", done: false },
];

export type Notice = { id: string; title: string; date: string; tag: "일정" | "안내" | "시험" };
export const notices: Notice[] = [
  { id: "n1", title: "12월 기말 대비 특강 시간표 확정", date: "11.28", tag: "시험" },
  { id: "n2", title: "12/25(금) 성탄절 휴강, 보강은 12/26(토)", date: "11.26", tag: "일정" },
  { id: "n3", title: "겨울방학 집중반 수강 신청 안내", date: "11.24", tag: "안내" },
];

/** 원장 KPI — 최근 6개월 */
export const months = ["6월", "7월", "8월", "9월", "10월", "11월"];
export const kpi = {
  enrolled: [118, 124, 131, 129, 136, 142],
  attendance: [94.1, 92.8, 90.2, 93.5, 94.0, 93.2],
  revenue: [4410, 4630, 4980, 4890, 5160, 5390], // 만원
  churn: [3, 5, 2, 6, 3, 2],
};

/* ───── helpers ───── */
export const fmt = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
export const byId = <T extends { id: string }>(arr: T[], id: string) => arr.find((x) => x.id === id)!;
export const classOf = (id: string) => byId(classes, id);
export const roomOf = (id: string) => byId(rooms, id);
export const teacherOf = (id: string) => byId(teachers, id);
export const studentOf = (id: string) => byId(students, id);

export function findConflicts(list: Session[]) {
  const out = new Set<string>();
  for (const a of list)
    for (const b of list)
      if (a.id !== b.id && a.day === b.day && a.roomId === b.roomId && a.start < b.end && b.start < a.end) out.add(a.id);
  return out;
}

export function roomOccupancy(roomId: string, day: number) {
  const open = day === 5 ? 9 * 60 : 14 * 60;
  const close = day === 5 ? 17 * 60 : 22 * 60;
  // 겹치는 수업은 한 번만 센다(구간 합집합)
  const iv = sessions
    .filter((x) => x.roomId === roomId && x.day === day)
    .map((x) => [Math.max(x.start, open), Math.min(x.end, close)] as const)
    .filter(([a, b]) => b > a)
    .sort((a, b) => a[0] - b[0]);
  let used = 0, cur: [number, number] | null = null;
  for (const [a, b] of iv) {
    if (!cur || a > cur[1]) { if (cur) used += cur[1] - cur[0]; cur = [a, b]; }
    else cur[1] = Math.max(cur[1], b);
  }
  if (cur) used += cur[1] - cur[0];
  return Math.round((used / (close - open)) * 100);
}

export const ME_TEACHER = "t1";
export const ME_STUDENT = "s1"; // 정하윤
