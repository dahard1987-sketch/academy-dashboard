/**
 * 반별 월간 유인물(수업 일정 + 숙제장) 모델.
 * DB 행을 그대로 받아 화면/인쇄용 구조로만 바꾼다 — 저장하지 않고 매번 새로 만든다.
 */
import { CalEvent, ClassRow, DAYS_OF, LessonItem, Teacher, WordTest, teacherLabel, addDays, parseISO, startOfWeek, iso, weekdayOf, DAY_LABEL } from "./data";

export type Subj = "r" | "g" | "w" | "l" | "v" | "x";
export const SUBJ_LABEL: Record<Subj, string> = { r: "리딩", g: "문법", w: "라이팅", l: "리스닝", v: "단어", x: "" };
const SUBJ_ORDER: Subj[] = ["r", "g", "w", "l", "v", "x"];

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

const isTestSlot = (s: HSlot) => /^단어시험/.test(s.course);

export function subjectOf(text: string): Subj {
  const t = text.toLowerCase();
  if (/grammar|문법|tapa|클리어/.test(t)) return "g";
  if (/writ|라이팅/.test(t)) return "w";
  if (/listen|듣기/.test(t)) return "l";
  if (/voca|단어/.test(t)) return "v";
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

export const roomLabel = (r: string) => (/^\d+$/.test(r) ? `${r}호` : r);
export const shortDate = (s: string) => { const d = parseISO(s); return `${d.getMonth() + 1}/${d.getDate()}`; };
export const dowLabel = (s: string) => DAY_LABEL[weekdayOf(s)];

export function monthRange(month: string) {
  const [y, m] = month.split("-").map(Number);
  return { from: `${month}-01`, to: iso(new Date(y, m, 0)) };
}


/* ───────── 문구 다듬기 (표시용 — DB 값은 그대로 둔다) ───────── */
const PAGES_RE = /\b(?:pp?\.?|pages?)\s*(\d+)\s*[~–-]\s*(?:pp?\.?\s*)?(\d+)/i;

/** "P.6-11", "P.7~P.17", "pages 1~2" → "pp. 6-11" */
export function tidyPages(s: string): string {
  return s
    .replace(new RegExp(PAGES_RE.source, "gi"), "pp. $1-$2")
    .replace(/\b[Pp]\.\s*(\d+)\b/g, "p. $1")
    .replace(/(\d+)\s*~\s*(\d+)/g, "$1-$2");
}

const isEventText = (t: string) => /event|christmas|market|halloween|행사|no class|휴강/i.test(t);

/** 진도 → 제목 + 회색 보조(쪽수) */
export function lessonText(progress: string): { title: string; sub: string | null } {
  const lines = progress.split(/\n/).map((l) => l.replace(/\s+/g, " ").trim()).filter((l) => l && !/단원\s*범위/.test(l));
  let p = lines.join("\n");
  // 쪽수가 하나면 회색 보조로 빼고, 여러 개면 제자리에 둔다
  const all = p.match(new RegExp(PAGES_RE.source, "gi")) ?? [];
  // 끝에 붙은 쪽수 하나(뒤따르는 ", 86-87" 포함)만 회색 보조로 뺀다. 괄호 안·여러 개면 제자리
  const END_RE = new RegExp(`\\s*${PAGES_RE.source}((?:\\s*,\\s*\\d+\\s*[~–-]\\s*\\d+)*)\\s*$`, "i");
  const pg = all.length === 1 ? p.match(END_RE) : null;
  const sub = pg ? `pp. ${pg[1]}-${pg[2]}${pg[3].replace(/\s*,\s*/g, ", ").replace(/\s*[~–-]\s*/g, "-")}` : null;
  if (pg) p = p.slice(0, pg.index);
  else p = tidyPages(p);
  // 위치(챕터·유닛·레슨·쪽수)만 남긴다: 따옴표 제목·단원 제목·교재명 접두어는 지운다
  let title = p.replace(/[“"][^”"\n]*[”"]/g, " ").replace(/[“”"]/g, "")
    .replace(/^(grammar|writing|listening|reading)\b\s*:?\s*(?=\S)(?!star\b)/i, "")
    .replace(/\b\d{2,3}-\d\b\s*:?/g, "")
    .replace(/\s*\bFocus\s*\d+(?:\s*[-~–]\s*\d+)?/gi, "")
    .replace(/\bchapter\s*0*(\d+)/gi, "Ch. $1").replace(/\bCh\.\s*0*(\d+)/g, "Ch. $1")
    .replace(/\b(units?)\s*0*(\d+)\s*(?:~|&|–|-)\s*0*(\d+)/gi, (_, u: string, a: string, b: string) => `${u[0].toUpperCase()}${u.slice(1).toLowerCase()} ${a}-${b}`)
    .replace(/\bunit\.?\s*0*(\d+)(?!-)/gi, "Unit $1")
    .replace(/\s*[-–]?\s*\(?\s*1st\s*class\s*\)?/gi, " (1/2)")
    .replace(/\s*[-–]?\s*\(?\s*2nd\s*class\s*\)?/gi, " (2/2)")
    .replace(/(\d+)\s*[~–]\s*(\d+)/g, "$1-$2")
    .replace(/\b([A-Za-z]{1,6}\.?\s?)0+(\d)/g, "$1$2")
    .replace(/(\d)-0+(\d)/g, "$1-$2")
    // "Read It! : Unit 1" → "Unit 1"
    .replace(/^[^:\n]*?:\s*(?=(?:Units?|Ch\.|U\d))/i, "")
    .replace(/^(?:read it!|[A-Z][\w!]*(?:\s+[A-Z\d][\w!]*)*)\s+(?=Units? \d)/, "")
    // "Ch. 1 진행시제 Unit 1-2" → "Ch. 1 Unit 1-2"
    .replace(/(Ch\. \d+)\s+[가-힣][가-힣·\s]*?(?=\s+Unit|\s*\(|\s*$)/g, "$1")
    // "Unit 1 All about Me" / "Unit 2. Must Try" → "Unit 1"
    .replace(/((?:Units?|Module) \d+(?:-\d+)?)[.,:]?\s+(?!Review\b|Test\b|R\d|\(|&|\+|pp?\.|\/)[A-Za-z][^()\n]*$/i, "$1");
  title = title.split("\n").map((l) => l.replace(/\s*,(\s*,)+/g, ",").replace(/\s+:\s+/g, " ").replace(/[\s,·:]+$/, "").replace(/\s{2,}/g, " ").trim()).filter(Boolean).join("\n");
  // 교재명만 남았으면(예: "Bricks Listening Beginner + Review") 지운다
  const bare = title.replace(/\s*\+\s*Review$/i, "");
  if (sub && /^[A-Z][\w!]*(?:\s+[A-Z\d][\w!]*)*$/.test(bare) && !/\b(Units?|Ch|Module|Review|Part|Assessment|Test|Star)\b/.test(bare)) {
    title = /Review$/i.test(title) ? "Review" : "";
  }
  if (!title && sub) return { title: sub, sub: null };
  return { title: title || progress.trim(), sub };
}

/** 숙제 문구 정리. 원아워는 로고 자리 표시로 바꾼다 */
export function tidyHomework(raw: string | null): string | null {
  if (!raw) return null;
  let t = raw.replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();
  if (!t || /^(없음|none|-)$/i.test(t)) return null;
  t = tidyPages(t)
    .replace(/\s*선생님이\s*말해오는\s*페이지까지\s*풀기/g, " (선생님이 지정한 페이지)")
    .replace(/선생님이\s*추가로\s*내준\s*숙제(?:\s*있으면\s*하기)?/g, "지정 숙제")
    .replace(/\s*있으면\s*하기/g, "")
    .replace(/원아워|\b1\s*hour\b/gi, ONEHOUR);
  return shortHomework(t);
}

/** 숙제를 한 줄에 들어가게 줄인다: Workbook→WB, Bright Book→BB, Unit 5→U5, R03-04→R3-4 */
export function shortHomework(t: string): string {
  return t
    .replace(/\b(?:work\s*book|wb)\b\.?\s*:?\s*/gi, "WB ")
    .replace(/워크북\s*:?\s*/g, "WB ")
    .replace(/\bbright\s*book\b\s*:?\s*|브라이트\s*북\s*:?\s*/gi, "BB ")
    .replace(/\bpractice\s*book\b\s*:?\s*/gi, "PB ")
    .replace(/\bstudent\s*book\b\s*:?\s*/gi, "SB ")
    .replace(/\bu(?:nits?|int)\.?\s*(\d+(?:\s*[-~]\s*\d+)?)\.?/gi, (_, n: string) => `U${n.replace(/\s|~/g, (c) => (c === "~" ? "-" : ""))}`)
    .replace(/\bWB (\d+)\.?(?=\s)/g, "WB U$1")
    .replace(/\bU(\d+)\s*&\s*(\d+)\b/g, "U$1-$2")
    .replace(/\bR\s*0*(\d+)(?:\s*-\s*0*(\d+))?/g, (_, a: string, b?: string) => (b ? `R${a}-${b}` : `R${a}`))
    .replace(/\bpages?\s+/gi, "p. ")
    .replace(/\s*\(선생님이 지정한 페이지\)/g, " (지정 페이지)")
    .replace(/소리 내어 읽고 부모님 사인/g, "읽고 부모님 사인")
    .replace(/듣기\s*실전\s*모의고사/g, "모의고사")
    .replace(/\bFinal (Draft|Writing)\b/g, "Final $1")
    .replace(/\s*,\s*/g, ", ")
    .replace(/\s+\/\s*|\s*\/\s+/g, " / ")
    .replace(/ {2,}/g, " ")
    .trim();
}

/** 쉼표·슬래시로 나누되 괄호 안은 건드리지 않는다 */
function splitParts(t: string): string[] {
  const out: string[] = []; let depth = 0, cur = "";
  for (const ch of t) {
    if (ch === "(") depth++;
    if (ch === ")") depth = Math.max(0, depth - 1);
    if (depth === 0 && (ch === "," || ch === "/" || ch === "\n")) { out.push(cur.trim()); cur = ""; } else cur += ch;
  }
  out.push(cur.trim());
  return out.filter(Boolean);
}
const isBB = (s: string) => /브라이트\s*북|bright\s*book|\bBB\b/i.test(s);
const unitOf = (s: string) => {
  const m = s.match(/\b(?:units?|U)\s*(\d+(?:\s*-\s*\d+)?)/i);
  return m ? `U${m[1].replace(/\s/g, "")}` : null;
};

/* ───────── 유인물 ───────── */
/** 단어시험 범위 → [{교재, 범위}] — 칸 안에서 줄바꿈 없이 짧게 */
export function testParts(raw: string): { label: string | null; range: string }[] {
  const r = raw.replace(/\([^)]*\)?/g, " ").replace(/\*/g, "").replace(/\s+/g, " ").trim();
  const parts = r.split(/\s*\/\s*/).filter(Boolean).map((p) => {
    const idx = p.search(/:|\b(?:pages?|pp?\.)\s*:?\s*\d|\bday\s*\d/i);
    let label: string | null = idx > 0 ? p.slice(0, idx).replace(/[\s:]+$/, "") : null;
    let rest = (idx >= 0 ? p.slice(idx) : p).replace(/^:\s*/, "");
    if (label) label = label.replace(/vocab(?:ulary|\.)?\s*book/i, "Voca").replace(/vocabulary/i, "Voca").replace(/\s{2,}/g, " ").trim() || null;
    rest = rest.replace(/\bpages?\s*:?\s*/gi, "p. ").replace(/\s*\band\s*(?:p\.\s*)?/gi, ", ");
    rest = tidyPages(rest).replace(/^p\. (\d+),/, "pp. $1,").replace(/\bday\s*(\d+)\s*[&,~-]\s*(\d+)/i, "Day $1&$2");
    if (rest.length > 14) {
      const m = rest.match(/pp?\. [\d,\- ]+\d/);
      rest = m ? m[0] : `${rest.slice(0, 13)}…`;
    }
    const day = rest.match(/^Day (\d+&\d+)$/);
    if (day && !label) return { label: "Day", range: day[1] };
    return { label, range: rest.trim() };
  });
  return parts.length ? parts : [{ label: null, range: "단어시험" }];
}

export function buildHandout(input: {
  cls: ClassRow; month: string; slots: HSlot[]; items: LessonItem[]; tests: WordTest[]; events: CalEvent[]; teachers: Teacher[];
  /** 지난달 수업 중 숙제 마감이 이번 달인 것 */
  carry?: LessonItem[];
}): Handout {
  const { cls, month, items, tests, events, teachers } = input;
  const { from, to } = monthRange(month);
  const slots = input.slots.filter((s) => !isTestSlot(s)).map((s) => ({ ...s, course: s.course.replace(/\s*·\s*.*$/, "") })).sort((a, b) => a.weekday - b.weekday || a.start.localeCompare(b.start));
  const byDay = new Map<number, HSlot[]>();
  for (const s of slots) byDay.set(s.weekday, [...(byDay.get(s.weekday) ?? []), s]);
  const ncol = Math.max(1, ...[...byDay.values()].map((l) => l.length));

  const tName = (id: string | null) => {
    if (!id) return null;
    const t = teachers.find((x) => x.id === id);
    return t ? teacherLabel(t) : id;
  };
  const tOrder: string[] = [];
  if (cls.homeroom_teacher_id) tOrder.push(cls.homeroom_teacher_id);
  const tIdx = (id: string | null) => {
    if (!id) return -1;
    if (!tOrder.includes(id)) tOrder.push(id);
    return tOrder.indexOf(id);
  };

  // 교실: 한 곳이면 머리줄, 교시마다 같으면 열 제목, 아니면 칸마다
  const allRooms = new Set(slots.map((s) => s.room_id).filter(Boolean) as string[]);
  const single = allRooms.size <= 1;
  const cols: HCol[] = Array.from({ length: ncol }, (_, c) => {
    const inCol = [...byDay.values()].map((l) => l[c]).filter(Boolean) as HSlot[];
    const rooms = new Set(inCol.map((s) => s.room_id).filter(Boolean));
    return { title: `${c + 1}교시`, room: !single && rooms.size === 1 ? [...rooms][0] as string : null };
  });
  const roomsInCells = !single && cols.some((c) => !c.room);

  // 휴일이면 수업이 없는 날 — 행을 만들지 않는다
  const holidayOn = (d: string) => events.some((e) => e.kind === "holiday" && e.start_date <= d && d <= e.end_date);
  const dateSet = new Set<string>(items.filter((i) => i.date >= from && i.date <= to).map((i) => i.date));
  for (let d = from; d <= to; d = addDays(d, 1)) if (DAYS_OF[cls.days].includes(weekdayOf(d)) && !holidayOn(d)) dateSet.add(d);
  const dates = [...dateSet].sort();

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
      const fromCourse = it.course ? subjectOf(it.course) : "x";
      const subj = fromCourse !== "x" ? fromCourse : subjectOf(it.progress ?? "");
      const { title, sub } = lessonText(it.progress ?? it.course ?? "");
      const event = subj === "x" && isEventText(title);
      const tid = event ? null : sl?.teacher_id ?? null;
      return {
        id: it.id, subj: event ? "x" : subj, label: SUBJ_LABEL[subj],
        text: title, sub, teacher: tName(tid), teacherIdx: tIdx(tid),
        room: sl?.room_id ?? null, homework: tidyHomework(it.homework), due: it.homework_due,
      };
    }));
    // 수업 항목이 없는 교시는 시간표 과목만 보여 준다
    daySlots.forEach((sl, c) => {
      if (c < ncol && cells[c].length === 0 && dayItems.length === 0) {
        const subj = subjectOf(sl.course);
        cells[c].push({ id: -c - 1, subj, label: SUBJ_LABEL[subj], text: sl.course, sub: null, teacher: tName(sl.teacher_id), teacherIdx: tIdx(sl.teacher_id), room: sl.room_id, homework: null, due: null });
      }
    });
    const t = tests.find((x) => x.date === date && !/^\s*없음\s*$/.test(x.range ?? ""));
    const noTest = events.some((e) => e.kind === "no_word_test" && e.start_date <= date && date <= e.end_date);
    let test: HRow["test"] = null;
    if (t && !noTest) {
      test = { parts: testParts(t.range ?? "") };
    } else if (tests.length) test = "none";
    const notes = events.filter((e) => e.kind === "exam" && e.start_date <= date && date <= e.end_date).map((e) => e.title.replace(/^"|"$/g, ""));
    rows.push({ date, newWeek, notes, test, cells });
  }

  // 숙제 마감 = 수업에 적은 마감일(있으면 그대로, 학생 화면과 OX표와 같게). 없으면 같은 과목의 다음 수업일(이번 달에 없으면 시간표로 찾는다)
  const lessonsOn = rows.map((r) => ({ date: r.date, subj: new Set(r.cells.flat().filter((l) => l.id >= 0).map((l) => l.subj)) }));
  const nextClass = (date: string, subj: Subj): string | null => {
    const hit = lessonsOn.find((r) => r.date > date && r.subj.has(subj));
    if (hit) return hit.date;
    for (let d = addDays(to > date ? to : date, 1), n = 0; n < 21; d = addDays(d, 1), n++) {
      if (holidayOn(d) || !DAYS_OF[cls.days].includes(weekdayOf(d))) continue;
      if ((byDay.get(weekdayOf(d)) ?? []).some((s) => subjectOf(s.course) === subj)) return d;
    }
    return null;
  };
  const homework: HHomework[] = [];
  for (const r of rows) {
    r.cells.forEach((cell) => cell.forEach((l) => {
      if (l.id < 0 || !l.homework) return;
      if (!l.due && l.subj !== "x") l.due = nextClass(r.date, l.subj);
      homework.push({ due: l.due ?? r.date, from: r.date, subj: l.subj, label: l.label || "기타", teacher: l.teacher, teacherIdx: l.teacherIdx, text: l.homework, unit: trackerUnit(l) });
    }));
  }
  for (const it of input.carry ?? []) {
    if (!it.homework || !it.homework_due || it.homework_due < from || it.homework_due > to) continue;
    const fromCourse = it.course ? subjectOf(it.course) : "x";
    const subj = fromCourse !== "x" ? fromCourse : subjectOf(it.progress ?? "");
    const text = tidyHomework(it.homework);
    if (!text) continue;
    const { title, sub } = lessonText(it.progress ?? it.course ?? "");
    const l: HLesson = { id: it.id, subj, label: SUBJ_LABEL[subj], text: title, sub, teacher: null, teacherIdx: -1, room: null, homework: text, due: it.homework_due };
    homework.push({ due: it.homework_due, from: it.date, subj, label: l.label || "기타", teacher: null, teacherIdx: -1, text, unit: trackerUnit(l) });
  }
  homework.sort((a, b) => a.due.localeCompare(b.due) || a.from.localeCompare(b.from));

  // 교재: 시간표 교재 + 단어시험 교재
  const books: Handout["books"] = [];
  for (const s of slots) {
    const name = (s.textbook || s.course).replace(/\bread it!/gi, "Read It!");
    if (books.some((b) => b.name === name)) continue;
    const subj = subjectOf(s.course);
    books.push({ subj, label: SUBJ_LABEL[subj], name });
  }
  const vb = tests.map((t) => t.range?.match(/^(.*?):/)?.[1].trim()).find(Boolean);
  if (vb && !books.some((b) => b.name === vb)) books.push({ subj: "v", label: SUBJ_LABEL.v, name: vb });
  books.sort((a, b) => SUBJ_ORDER.indexOf(a.subj) - SUBJ_ORDER.indexOf(b.subj));

  return {
    classId: cls.id, className: cls.name, month, room: single ? [...allRooms][0] ?? cls.room_id : null, roomsInCells,
    teachers: tOrder.map((id) => ({ name: tName(id) ?? id, homeroom: id === cls.homeroom_teacher_id })),
    books, reading: cls.reading_platform, hasTests: tests.some((t) => !/^\s*없음\s*$/.test(t.range ?? "")),
    cols, rows, homework,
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

/* ───────── 트래커 ───────── */
export type TCol = { due: string; subj: Subj; label: string; unit: string | null; groupStart: boolean };
export type Tracker = { cols: TCol[]; groups: { due: string; span: number }[] };

/** 이번 달 안에 마감인 숙제를 마감일별 칸으로. 브라이트북은 따로 한 칸, 원아워는 칸을 만들지 않는다 */
export function buildTracker(h: Handout): Tracker {
  const { to } = monthRange(h.month);
  const cols: TCol[] = [];
  for (const w of h.homework) {
    if (w.due > to) continue;
    const parts = splitParts(w.text);
    const bb = parts.find(isBB);
    const rest = parts.filter((p) => !isBB(p) && p.replace(ONEHOUR, "").trim());
    if (rest.length) cols.push({ due: w.due, subj: w.subj, label: w.label, unit: w.unit, groupStart: false });
    if (bb) cols.push({ due: w.due, subj: w.subj, label: "BB", unit: unitOf(bb) ?? w.unit, groupStart: false });
  }
  cols.forEach((c, i) => { c.groupStart = i === 0 || cols[i - 1].due !== c.due; });
  const groups: Tracker["groups"] = [];
  for (const c of cols) {
    const g = groups[groups.length - 1];
    if (g && g.due === c.due) g.span++; else groups.push({ due: c.due, span: 1 });
  }
  return { cols, groups };
}
