/**
 * 반별 월간 유인물(수업 일정 + 숙제장) 모델.
 * DB 행을 그대로 받아 화면/인쇄용 구조로만 바꾼다 — 저장하지 않고 매번 새로 만든다.
 */
import { CalEvent, ClassRow, DAYS_OF, LessonItem, Teacher, WordTest, teacherLabel, addDays, parseISO, startOfWeek, iso, weekdayOf, DAY_LABEL } from "./data";

export type Subj = "r" | "g" | "w" | "l" | "x";
export const SUBJ_LABEL: Record<Subj, string> = { r: "리딩", g: "문법", w: "라이팅", l: "리스닝", x: "" };

export type HSlot = { weekday: number; start: string; end: string; course: string; teacher_id: string | null; room_id: string | null };

export type HLesson = {
  id: number; subj: Subj; label: string; text: string;
  teacher: string | null; teacherIdx: number; room: string | null;
  homework: string | null; due: string | null;
};
export type HRow =
  | { kind: "off"; date: string; title: string; newWeek: boolean }
  | { kind: "day"; date: string; newWeek: boolean; notes: string[]; test: { label: string | null; range: string } | null | "none"; cells: HLesson[][] };
export type HCol = { title: string; time: string | null; room: string | null };
export type HHomework = { due: string; from: string; subj: Subj; label: string; teacher: string | null; teacherIdx: number; text: string };

export type Handout = {
  className: string; month: string; room: string | null; roomsInCells: boolean;
  teachers: { name: string; homeroom: boolean }[];
  books: { subj: Subj; label: string; name: string }[];
  reading: string | null;
  cols: HCol[]; rows: HRow[]; homework: HHomework[];
};

const isTestSlot = (s: HSlot) => /^단어시험/.test(s.course);

export function subjectOf(text: string): Subj {
  const t = text.toLowerCase();
  if (/grammar|문법|tapa|클리어/.test(t)) return "g";
  if (/writ|라이팅/.test(t)) return "w";
  if (/listen|듣기/.test(t)) return "l";
  if (/read|독해|wonders|bite|expert|nonfiction|insight|리딩/.test(t)) return "r";
  return "x";
}

const words = (s: string) => new Set(s.toLowerCase().split(/[^a-z가-힣]+/).filter((w) => w.length >= 3));

/** 수업 항목 ↔ 그날 시간표 칸: 과목 분류 + 단어 겹침으로 짝짓고, 남는 건 시간 순으로 */
function assign(items: LessonItem[], slots: HSlot[]): (LessonItem[])[] {
  const out: LessonItem[][] = slots.map(() => []);
  if (!slots.length) return items.length ? [items] : [];
  const pairs: { i: number; s: number; score: number }[] = [];
  items.forEach((it, i) => {
    const txt = `${it.course ?? ""} ${it.progress ?? ""}`;
    const subj = subjectOf(txt);
    const w = words(txt);
    slots.forEach((sl, s) => {
      let score = 0;
      const ss = subjectOf(sl.course);
      if (subj !== "x" && subj === ss) score += 3;
      for (const x of words(sl.course)) if (w.has(x)) score += 1;
      pairs.push({ i, s, score });
    });
  });
  pairs.sort((a, b) => b.score - a.score || a.s - b.s);
  const usedI = new Set<number>(), usedS = new Set<number>();
  for (const p of pairs) {
    if (p.score <= 0 || usedI.has(p.i) || usedS.has(p.s)) continue;
    out[p.s].push(items[p.i]); usedI.add(p.i); usedS.add(p.s);
  }
  const restS = slots.map((_, s) => s).filter((s) => !usedS.has(s));
  items.forEach((it, i) => {
    if (usedI.has(i)) return;
    const s = restS.shift() ?? slots.length - 1;
    out[s].push(it);
  });
  return out;
}

const num = (x: string) => String(Number(x));
const rng = (a: string, b?: string, sep = "-") => (b ? `${num(a)}${sep}${num(b)}` : num(a));

/** 진도 문구를 "Ch1 U1-2" 처럼 단원 표기만 남긴다 */
export function compactProgress(raw: string): string {
  const text = raw.replace(/\s+/g, " ").trim();
  if (!text) return "";
  if (/성취도\s*평가|assessment test/i.test(text)) return "성취도 평가";
  const out: string[] = [];
  const push = (t: string, unit = false) => {
    if (out[out.length - 1] === t) return;
    if (unit && out.length) out[out.length - 1] += ",";
    out.push(t);
  };
  const re = /(chapter|ch\.?)\s*0*(\d+)|units?\.?\s*0*(\d+)(?:\s*(?:[~–-]|&)\s*0*(\d+))?|\bU\s*0*(\d+)(?:\s*[–-]\s*0*(\d+))?|module\s*(\d+)|focus\s*0*(\d+)(?:\s*[–-]\s*0*(\d+))?|\bR\s*0*(\d+)(?:\s*[–-]\s*0*(\d+))?\b|part\s*(\d+)|모의고사\s*(\d+)(?:\s*&\s*(\d+))?|\bday\s*(\d+)(?:\s*&\s*(\d+))?|\b(review)\b|\b(1st|2nd)\s*class/gi;
  for (const m of text.matchAll(re)) {
    if (m[2]) push(`Ch${num(m[2])}`, true);
    else if (m[3]) push(`U${rng(m[3], m[4], /&/.test(m[0]) ? "&" : "-")}`, !/^(Ch\d+|Review)$/.test(out[out.length - 1] ?? ""));
    else if (m[5]) push(`U${rng(m[5], m[6])}`, !/^(Ch\d+|Review)$/.test(out[out.length - 1] ?? ""));
    else if (m[7]) push(`M${m[7]}`, true);
    else if (m[8]) push(`F${rng(m[8], m[9])}`);
    else if (m[10]) push(`R${rng(m[10], m[11])}`);
    else if (m[12]) push(`Part ${m[12]}`, true);
    else if (m[13]) push(`모의고사 ${rng(m[13], m[14], "&")}`);
    else if (m[15]) push(`Day ${rng(m[15], m[16], "&")}`);
    else if (m[17]) push("Review");
    else if (m[18]) push(m[18].toLowerCase() === "1st" ? "(1/2)" : "(2/2)");
  }
  if (out.length && !out.every((t) => /^\(|^Review$/.test(t))) return out.join(" ");
  if (/christmas/i.test(text)) return "Christmas Event";
  if (/writing star/i.test(text) && !/prep|practice/i.test(text)) return "Writing Star";
  const pg = text.match(/\b(?:pp?|pages?)\.?\s*(\d+)\s*[~–-]\s*(\d+)/i);
  if (pg) return [...out, `p.${pg[1]}-${pg[2]}`].join(" ");
  if (out.length) return out.join(" ");
  const tail = text.includes(":") ? text.slice(text.indexOf(":") + 1).trim() : text;
  return tail.length > 22 ? `${tail.slice(0, 21)}…` : tail;
}

export const roomLabel = (r: string) => (/^\d+$/.test(r) ? `${r}호` : r);
export const shortDate = (s: string) => { const d = parseISO(s); return `${d.getMonth() + 1}/${d.getDate()}`; };
export const dowLabel = (s: string) => DAY_LABEL[weekdayOf(s)];

export function monthRange(month: string) {
  const [y, m] = month.split("-").map(Number);
  return { from: `${month}-01`, to: iso(new Date(y, m, 0)) };
}

export function buildHandout(input: {
  cls: ClassRow; month: string; slots: HSlot[]; items: LessonItem[]; tests: WordTest[]; events: CalEvent[]; teachers: Teacher[];
}): Handout {
  const { cls, month, items, tests, events, teachers } = input;
  const { from, to } = monthRange(month);
  const slots = input.slots.filter((s) => !isTestSlot(s)).map((s) => ({ ...s, course: s.course.replace(/\s*·\s*.*$/, "") })).sort((a, b) => a.weekday - b.weekday || a.start.localeCompare(b.start));
  const byDay = new Map<number, HSlot[]>();
  for (const s of slots) byDay.set(s.weekday, [...(byDay.get(s.weekday) ?? []), s]);
  const ncol = Math.max(1, ...[...byDay.values()].map((l) => l.length));

  // 선생님 순서: 담임 → 시간표 등장 순
  const tOrder: string[] = [];
  if (cls.homeroom_teacher_id) tOrder.push(cls.homeroom_teacher_id);
  for (const s of slots) if (s.teacher_id && !tOrder.includes(s.teacher_id)) tOrder.push(s.teacher_id);
  const tName = (id: string | null) => {
    if (!id) return null;
    const t = teachers.find((x) => x.id === id);
    return t ? teacherLabel(t) : id;
  };
  const tIdx = (id: string | null) => (id ? tOrder.indexOf(id) : -1);

  // 교실: 한 곳이면 머리줄, 교시마다 같으면 열 제목, 아니면 칸마다
  const allRooms = new Set(slots.map((s) => s.room_id).filter(Boolean) as string[]);
  const single = allRooms.size <= 1;
  const cols: HCol[] = Array.from({ length: ncol }, (_, c) => {
    const inCol = [...byDay.values()].map((l) => l[c]).filter(Boolean) as HSlot[];
    const rooms = new Set(inCol.map((s) => s.room_id).filter(Boolean));
    const times = new Set(inCol.map((s) => `${s.start}–${s.end}`));
    return {
      title: `${c + 1}교시`,
      time: times.size === 1 ? [...times][0] : null,
      room: !single && rooms.size === 1 ? [...rooms][0] as string : null,
    };
  });
  const roomsInCells = !single && cols.some((c) => !c.room);

  // 날짜: 수업 요일 + 수업 항목이 있는 날
  const dateSet = new Set<string>();
  for (let d = from; d <= to; d = addDays(d, 1)) if (DAYS_OF[cls.days].includes(weekdayOf(d))) dateSet.add(d);
  for (const it of items) dateSet.add(it.date);
  const dates = [...dateSet].filter((d) => d >= from && d <= to).sort();

  const covering = (d: string, kinds: string[]) => events.filter((e) => kinds.includes(e.kind) && e.start_date <= d && d <= e.end_date);
  const rows: HRow[] = [];
  let lastWeek = "";
  for (const date of dates) {
    const wk = startOfWeek(date);
    const newWeek = wk !== lastWeek; lastWeek = wk;
    const dayItems = items.filter((i) => i.date === date);
    const holiday = covering(date, ["holiday"])[0];
    if (holiday && dayItems.length === 0) { rows.push({ kind: "off", date, title: holiday.title, newWeek }); continue; }
    const daySlots = byDay.get(weekdayOf(date)) ?? [];
    const assigned = assign(dayItems, daySlots);
    const cells: HLesson[][] = Array.from({ length: ncol }, (_, c) => (assigned[c] ?? []).map((it) => {
      const sl = daySlots[c] ?? daySlots[daySlots.length - 1];
      const subj = subjectOf(`${it.course ?? ""} ${it.progress ?? ""}`);
      return {
        id: it.id, subj, label: SUBJ_LABEL[subj] || (it.course ?? sl?.course ?? ""),
        text: compactProgress(it.progress ?? ""),
        teacher: tName(sl?.teacher_id ?? null), teacherIdx: tIdx(sl?.teacher_id ?? null),
        room: sl?.room_id ?? null, homework: it.homework, due: it.homework_due,
      };
    }));
    // 수업 항목이 없는 교시는 시간표 과목만 보여 준다
    daySlots.forEach((sl, c) => {
      if (c < ncol && cells[c].length === 0 && dayItems.length === 0 && !holiday) {
        const subj = subjectOf(sl.course);
        cells[c].push({ id: -c - 1, subj, label: SUBJ_LABEL[subj] || "", text: sl.course, teacher: tName(sl.teacher_id), teacherIdx: tIdx(sl.teacher_id), room: sl.room_id, homework: null, due: null });
      }
    });
    const t = tests.find((x) => x.date === date);
    const noTest = covering(date, ["no_word_test"]).length > 0;
    let test: { label: string | null; range: string } | null | "none" = null;
    if (t) {
      const r = (t.range ?? "").replace(/\([^)]*\)?/g, " ").replace(/\s+/g, " ").trim();
      const m = r.match(/^(.*?):\s*(.+)$/);
      const short = (x: string) => {
        const y = x.replace(/pages?\s*(\d+)\s*[~–-]\s*(\d+)/i, "pp.$1-$2");
        if (y.length <= 14) return y;
        const c = compactProgress(y);
        return c.length <= 14 ? c.replace(/^p\./, "pp.") : `${y.slice(0, 13)}…`;
      };
      test = m ? { label: m[1].trim(), range: short(m[2].trim()) } : { label: null, range: short(r) || "단어시험" };
    } else if (noTest || tests.length) test = "none";
    const notes = [...covering(date, ["event", "exam"]).map((e) => e.title.replace(/^"|"$/g, "")), ...(holiday ? [holiday.title] : [])];
    rows.push({ kind: "day", date, newWeek, notes, test, cells });
  }

  const homework: HHomework[] = [];
  for (const r of rows) {
    if (r.kind !== "day") continue;
    r.cells.forEach((cell) => cell.forEach((l) => {
      if (l.id < 0 || !l.homework) return;
      homework.push({ due: l.due ?? r.date, from: r.date, subj: l.subj, label: l.label, teacher: l.teacher, teacherIdx: l.teacherIdx, text: l.homework });
    }));
  }
  homework.sort((a, b) => a.due.localeCompare(b.due) || a.from.localeCompare(b.from));

  const books: Handout["books"] = [];
  for (const s of slots) {
    if (books.some((b) => b.name === s.course)) continue;
    const subj = subjectOf(s.course);
    books.push({ subj, label: SUBJ_LABEL[subj] === s.course || subjectOf(s.course) !== "x" && s.course.length <= 3 ? "" : SUBJ_LABEL[subj], name: s.course });
  }

  return {
    className: cls.name, month, room: single ? [...allRooms][0] ?? cls.room_id : null, roomsInCells,
    teachers: tOrder.map((id) => ({ name: tName(id) ?? id, homeroom: id === cls.homeroom_teacher_id })),
    books: books.filter((b, i, a) => a.findIndex((x) => x.name === b.name) === i),
    reading: cls.reading_platform,
    cols, rows, homework,
  };
}
