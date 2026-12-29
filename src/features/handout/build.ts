import { DAYS_OF, addDays, startOfWeek, weekdayOf, type CalEvent, type ClassRow, type LessonItem, type WordTest } from "@core";
import { SUBJ_LABEL, type HHomework, type HLesson, type HRow, type HSlot, type Handout, type Subj } from "./model";
import { isEventText, lessonText, subjectOf, tidyHomework, unitOf } from "./text";

const subjOf = (it: LessonItem): Subj => { const c = it.course ? subjectOf(it.course) : "x"; return c !== "x" ? c : subjectOf(it.progress ?? ""); };
const isTestSlot = (s: HSlot) => /^단어시험/.test(s.course);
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

export function buildHandout(input: {
  cls: ClassRow; month: string; range: { from: string; to: string }; slots: HSlot[]; items: LessonItem[]; tests: WordTest[]; events: CalEvent[];
  /** 지난달 수업 중 숙제 마감이 이번 달인 것 */
  carry?: LessonItem[];
  /** 이 달 뒤의 수업. 두 달이 같은 기록으로 마감을 찾는다 */
  later?: LessonItem[];
}): Handout {
  const { cls, month, items, tests, events } = input;
  const { from, to } = input.range;
  const slots = input.slots.filter((s) => !isTestSlot(s)).map((s) => ({ ...s, course: s.course.replace(/\s*·\s*.*$/, "") })).sort((a, b) => a.weekday - b.weekday || a.start.localeCompare(b.start));
  const byDay = new Map<number, HSlot[]>();
  for (const s of slots) byDay.set(s.weekday, [...(byDay.get(s.weekday) ?? []), s]);
  const ncol = Math.max(1, ...[...byDay.values()].map((l) => l.length));

  const allRooms = new Set(slots.map((s) => s.room_id).filter(Boolean));

  // 휴일이면 수업이 없는 날 — 행을 만들지 않는다
  const holidayOn = (d: string) => events.some((e) => e.kind === "holiday" && e.start_date <= d && d <= e.end_date);
  const dateSet = new Set<string>(items.filter((i) => i.date >= from && i.date <= to).map((i) => i.date));
  for (let d = from; d <= to; d = addDays(d, 1)) if (DAYS_OF[cls.days].includes(weekdayOf(d)) && !holidayOn(d)) dateSet.add(d);
  const dates = [...dateSet].sort();

  const lastTest = tests.reduce((m, t) => (t.date > m ? t.date : m), "");
  const rows: HRow[] = [];
  let lastWeek = "";
  for (const date of dates) {
    const wk = startOfWeek(date);
    const newWeek = wk !== lastWeek; lastWeek = wk;
    const dayItems = items.filter((i) => i.date === date);
    const daySlots = byDay.get(weekdayOf(date)) ?? [];
    const assigned = assign(dayItems, daySlots);
    const cells: HLesson[][] = Array.from({ length: ncol }, (_, c) => (assigned[c] ?? []).map((it) => {
      const sl = daySlots[c] ?? daySlots[daySlots.length - 1];
      const subj = subjOf(it);
      const { title, sub } = lessonText(it.progress ?? it.course ?? "");
      const event = subj === "x" && isEventText(title);
      return {
        id: it.id, subj: event ? "x" : subj, label: SUBJ_LABEL[subj],
        text: title, sub, book: (sl && subjectOf(sl.course) === subj ? sl : slots.find((s) => subjectOf(s.course) === subj))?.textbook ?? null, homework: tidyHomework(it.homework), due: it.homework_due,
      };
    }));
    // 수업 항목이 없는 교시는 시간표 과목만 보여 준다
    daySlots.forEach((sl, c) => {
      if (c < ncol && cells[c].length === 0 && dayItems.length === 0) {
        const subj = subjectOf(sl.course);
        cells[c].push({ id: -c - 1, subj, label: SUBJ_LABEL[subj], text: sl.course, sub: null, book: sl.textbook ?? null, homework: null, due: null });
      }
    });
    const t = tests.find((x) => x.date === date && !/^\s*없음\s*$/.test(x.range ?? ""));
    const noTest = events.some((e) => e.kind === "no_word_test" && e.start_date <= date && date <= e.end_date);
    let test: HRow["test"] = null;
    if (t && !noTest) {
      test = "yes";
    } else if (noTest || date <= lastTest) test = "none"; // 아직 안 적은 날은 비워 둔다
    const notes = events.filter((e) => e.kind === "exam" && e.start_date <= date && date <= e.end_date).map((e) => e.title.replace(/^"|"$/g, ""));
    rows.push({ date, newWeek, notes, test, cells });
  }

  // 숙제 마감 = 수업에 적은 마감일(있으면 그대로, 학생 화면과 OX표와 같게). 없으면 같은 과목의 다음 수업일(이번 달에 없으면 시간표로 찾는다)
  const known = new Map<string, Set<Subj>>();
  for (const it of [...(input.carry ?? []), ...items, ...(input.later ?? [])]) known.set(it.date, (known.get(it.date) ?? new Set<Subj>()).add(subjOf(it)));
  const nextClass = (date: string, subj: Subj): string | null => {
    for (let d = addDays(date, 1), n = 0; n < 35; d = addDays(d, 1), n++) {
      const has = known.get(d);
      if (has ? has.has(subj) : !holidayOn(d) && DAYS_OF[cls.days].includes(weekdayOf(d)) && (byDay.get(weekdayOf(d)) ?? []).some((s) => subjectOf(s.course) === subj)) return d;
    }
    return null;
  };
  const homework: HHomework[] = [];
  for (const r of rows) {
    r.cells.forEach((cell) => cell.forEach((l) => {
      if (l.id < 0 || !l.homework) return;
      if (!l.due && l.subj !== "x") l.due = nextClass(r.date, l.subj);
      homework.push({ due: l.due ?? r.date, from: r.date, subj: l.subj, label: l.label || "기타", text: l.homework, unit: trackerUnit(l) });
    }));
  }
  for (const it of input.carry ?? []) {
    if (!it.homework) continue;
    const subj = subjOf(it), due = it.homework_due ?? (subj === "x" ? null : nextClass(it.date, subj));
    if (!due || due < from || due > to) continue;
    const text = tidyHomework(it.homework);
    if (!text) continue;
    const { title, sub } = lessonText(it.progress ?? it.course ?? "");
    const l: HLesson = { id: it.id, subj, label: SUBJ_LABEL[subj], text: title, sub, book: null, homework: text, due };
    homework.push({ due, from: it.date, subj, label: l.label || "기타", text, unit: trackerUnit(l) });
  }
  homework.sort((a, b) => a.due.localeCompare(b.due) || a.from.localeCompare(b.from));

  return {
    classId: cls.id, className: cls.name, month, from, to, room: allRooms.size <= 1 ? [...allRooms][0] ?? cls.room_id : null,
    reading: cls.reading_platform, rows, homework,
  };
}

/** 트래커 칸 아래 작은 표기: Ch.1 / Review / U1 / pp. 5-7 */
function trackerUnit(l: HLesson): string | null {
  const ch = l.text.match(/\bCh\.\s*(\d+)/);
  if (ch) return `Ch.${ch[1]}`;
  if (/\breview\b/i.test(l.text)) return "Review";
  const u = unitOf(l.text);
  if (u) return u;
  const pg = l.homework?.match(/pp\. \d+-\d+|p\. \d+/);
  if (pg) return pg[0];
  return l.sub;
}
