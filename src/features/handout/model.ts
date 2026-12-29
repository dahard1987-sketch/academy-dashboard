/**
 * 반별 월간 유인물(수업 일정 + 숙제장) 모델.
 * DB 행을 그대로 받아 화면과 인쇄용 구조로만 바꾼다. 저장하지 않고 매번 새로 만든다.
 */
import { DAY_LABEL, addDays, parseISO, startOfWeek, weekdayOf, type CalEvent, type ClassRow } from "@core";

export type Subj = "r" | "g" | "w" | "l" | "v" | "e" | "x";
export const SUBJ_LABEL: Record<Subj, string> = { r: "리딩", g: "문법", w: "라이팅", l: "리스닝", v: "단어", e: "내신", x: "" };

/** 숙제 문구 안의 원아워 로고 자리 */
export const ONEHOUR = "{1hour}";
/** 매달 독서 목표(권) */
export const READING_GOAL = 20;

export type HSlot = { weekday: number; start: string; end: string; course: string; textbook?: string | null; teacher_id: string | null; room_id: string | null };

export type HLesson = {
  id: number; subj: Subj; label: string; text: string; sub: string | null;
  /** 시간표에 적힌 교재 */
  book: string | null;
  homework: string | null; due: string | null;
};
export type HRow = { date: string; newWeek: boolean; notes: string[]; test: "yes" | "none" | null; cells: HLesson[][] };
export type HHomework = { due: string; from: string; subj: Subj; label: string; text: string; unit: string | null };

export type Handout = {
  classId: string; className: string; month: string; from: string; to: string; room: string | null;
  reading: ClassRow["reading_platform"];
  rows: HRow[]; homework: HHomework[];
};

export const roomLabel = (r: string) => (/^\d+$/.test(r) ? `${r}호` : r);
export const shortDate = (s: string) => { const d = parseISO(s); return `${d.getMonth() + 1}/${d.getDate()}`; };
export const dowLabel = (s: string) => DAY_LABEL[weekdayOf(s)];

export const monthText = (m: string) => `${Number(m.slice(5))}월`;
export const nextMonth = (m: string) => addDays(`${m}-28`, 7).slice(0, 7);

/**
 * 그 달 계획표의 첫날과 끝날. 1일이 든 주에 학원 세션이 먼저 시작하면(예: 12/29) 그날부터 이 달이다.
 * 2D는 화목 반, 3D는 월수금과 월금 반.
 */
export function planRange(month: string, days: ClassRow["days"], events: CalEvent[]) {
  const start = (m: string) => {
    const first = `${m}-01`, week = startOfWeek(first), kind = days === "TTH" ? "2D" : "3D";
    return events.find((e) => e.kind === "session" && e.title.startsWith(kind) && /starts/i.test(e.title) && week <= e.start_date && e.start_date < first)?.start_date ?? first;
  };
  return { from: start(month), to: addDays(start(nextMonth(month)), -1) };
}
