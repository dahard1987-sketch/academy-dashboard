/**
 * 반별 월간 유인물(수업 일정 + 숙제장) 모델.
 * DB 행을 그대로 받아 화면과 인쇄용 구조로만 바꾼다. 저장하지 않고 매번 새로 만든다.
 */
import { DAY_LABEL, iso, parseISO, weekdayOf, type ClassRow } from "@core";

export type Subj = "r" | "g" | "w" | "l" | "v" | "x";
export const SUBJ_LABEL: Record<Subj, string> = { r: "리딩", g: "문법", w: "라이팅", l: "리스닝", v: "단어", x: "" };
export const SUBJ_ORDER: Subj[] = ["r", "g", "w", "l", "v", "x"];

/** 숙제 문구 안의 원아워 로고 자리 */
export const ONEHOUR = "{1hour}";
/** 매달 독서 목표(권) */
export const READING_GOAL = 20;

export type HSlot = { weekday: number; start: string; end: string; course: string; textbook?: string | null; teacher_id: string | null; room_id: string | null };

export type HLesson = {
  id: number; subj: Subj; label: string; text: string; sub: string | null;
  teacher: string | null; teacherIdx: number; room: string | null;
  homework: string | null; due: string | null;
};
export type HRow = { date: string; newWeek: boolean; notes: string[]; test: { parts: { label: string | null; range: string }[] } | null | "none"; cells: HLesson[][] };
export type HCol = { title: string; room: string | null };
export type HHomework = { due: string; from: string; subj: Subj; label: string; teacher: string | null; teacherIdx: number; text: string; unit: string | null };

export type Handout = {
  classId: string; className: string; month: string; room: string | null; roomsInCells: boolean;
  teachers: { name: string; homeroom: boolean }[];
  books: { subj: Subj; label: string; name: string }[];
  reading: ClassRow["reading_platform"]; hasTests: boolean;
  cols: HCol[]; rows: HRow[]; homework: HHomework[];
};

export const roomLabel = (r: string) => (/^\d+$/.test(r) ? `${r}호` : r);
export const shortDate = (s: string) => { const d = parseISO(s); return `${d.getMonth() + 1}/${d.getDate()}`; };
export const dowLabel = (s: string) => DAY_LABEL[weekdayOf(s)];

export function monthRange(month: string) {
  const [y, m] = month.split("-").map(Number);
  return { from: `${month}-01`, to: iso(new Date(y, m, 0)) };
}
