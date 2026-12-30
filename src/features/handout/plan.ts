/** 한 장짜리 수업 계획표: 날짜마다 교재와 범위, 단어시험, 숙제. 순서와 과목은 build.ts가 정한 것을 쓴다 */
import { DAYS_OF, addDays, startOfWeek, teacherLabel, weekdayOf, type CalEvent, type ClassRow, type LessonItem, type Tables, type Teacher, type WordTest } from "@core";
import { ONEHOUR, type Handout, type Subj } from "./model";
import { isEventText, lessonText, subjectOf, testParts, tidyHomework, tidyPages } from "./text";

export type BookUse = Pick<Tables<"textbook_uses">, "title" | "start_date" | "end_date" | "note" | "vocab_book_id">;
export type PItem = { id: number; subj: Subj; title: string | null; cover: string | null; text: string; pages: string | null; badge: boolean };
export type PTest = { ranges: { label: string | null; range: string }[]; book: string | null; verbs: { round: string; range: string } | null };
export type PRow = { date: string; newWeek: boolean; off: boolean; notes: string[]; items: PItem[]; test: PTest | "none" | null; homework: { subj: Subj; text: string; due: string | null }[] };
export type Plan = { /** 중등 반(로고를 넣는다) */ middle: boolean; level: string | null; name: string; days: string; teacher: string | null; hasTests: boolean; hasCovers: boolean; rows: PRow[] };

const DAY_TEXT: Record<ClassRow["days"], string> = { MWF: "월수금", TTH: "화목", MF: "월금" };
const on = (u: BookUse, d: string) => u.start_date <= d && (!u.end_date || d <= u.end_date);
const vocab = (u: BookUse) => !!u.vocab_book_id || subjectOf(u.note || u.title) === "v";
/** 메모에 과목이 있으면 그것으로. "독해 숙제"처럼 숙제로만 쓰는 교재는 수업 교재가 아니다 */
const useSubj = (u: BookUse): Subj | null => (/숙제/.test(u.note ?? "") ? null : subjectOf(u.note ?? "") !== "x" ? subjectOf(u.note ?? "") : subjectOf(u.title));
const wordsOf = (s: string) => s.toLowerCase().split(/[\s():,]+/).filter(Boolean);

/** 진도 앞머리가 교재 이름과 이어지는 낱말 수가 많은 것, 같으면 시간표 교재, 그다음은 나중에 시작한 것 */
function bookFor(uses: BookUse[], subj: Subj, date: string, progress: string, slot: string | null) {
  const said = wordsOf(progress), hit = (title: string) => { const w = wordsOf(title), n = said.findIndex((x) => !w.includes(x)); return n < 0 ? said.length : n; };
  const best = uses.filter((u) => on(u, date) && !vocab(u) && useSubj(u) === subj)
    .sort((a, b) => hit(b.title) - hit(a.title) || Number(b.title === slot) - Number(a.title === slot) || b.start_date.localeCompare(a.start_date))[0]?.title;
  // 이력에 없는 시간표 교재는 진도가 그 이름을 더 분명히 적었을 때만. 이력에 있으면(끝났거나 숙제용) 이력을 따른다
  const spare = slot && !uses.some((u) => u.title === slot) ? slot : undefined;
  return best && !(spare && hit(spare) > hit(best)) ? best : spare;
}

/** "클리어 3 Ch. 9 U3-4 pp. 122-133" → 교재 이름은 위에 따로 있으니 빼고, 쪽수는 흐리게 */
function placeOf(raw: string, title: string | null): { text: string; pages: string | null } {
  let s = tidyPages(raw.replace(/\s+/g, " ").trim());
  const known = new Set(wordsOf(title ?? ""));
  const w = s.split(" ");
  while (w.length > 1 && known.has(w[0].toLowerCase().replace(/[:,]$/, "")) && !/^(모의고사|unit|review|ch)/i.test(w[0])) w.shift();
  s = tidyPlace(w.join(" ")).replace(/모의고사 (\d+)(?:\s*[&-]\s*(\d+))?(?![\d회&-])/g, (_, a: string, b?: string) => `모의고사 ${b ? `${a}-${b}` : a}회`);
  const exam = s.match(/^(\S+ (?:중간|기말)) (.+)$/); // 내신 기출: 학기와 시험은 진하게, 교과서는 흐리게
  if (exam) return { text: exam[1], pages: exam[2] };
  if (/^pp?\./.test(s)) return { text: s, pages: null }; // 쪽수만 있으면 그것이 곧 범위
  const p = s.match(/^(.+?),?\s*(pp?\.\d+(?:-\d+)?(?:,\s*(?:pp?\.)?\d+(?:-\d+)?)*(?:\([^)]*\))?)$/);
  return p ? { text: p[1], pages: p[2] } : { text: s, pages: null };
}
const tidyPlace = (s: string) => s
  .replace(/\bCh\.\s*/g, "Ch ").replace(/\bUnits?\.\s*/gi, "Unit ").replace(/\bU\s?(\d)/g, "Unit $1").replace(/\b(Unit \d+)\.\s*/g, "$1 ")
  .replace(/\bp\.\s*(\d+-\d+)/g, "pp.$1").replace(/\b(pp?)\.\s+/g, "$1.").replace(/\s+\/\s*|\s*\/\s+/g, ", ").trim();

function homeworkOf(raw: string | null, short: boolean): string[] {
  const t = short ? tidyHomework(raw) : tidyHomework(raw) && tidyPages(raw!).replace(/원아워|\b1\s*hour\b/gi, ONEHOUR);
  const out: string[] = [];
  for (const p of (t ?? "").split(/\s+\/\s*|\s*\/\s+|\n+/).map((x) => tidyPlace(x.trim())).filter(Boolean)) {
    // "Workbook Unit 8 R27 / Unit 9 R28"은 한 숙제
    if (out.length && /^(Unit \d|U\d)/.test(p)) out[out.length - 1] += `, ${p}`; else out.push(p);
  }
  return out;
}

function testOf(t: WordTest, uses: BookUse[]): PTest {
  const parts = (t.range ?? "").split(/\s*\/\s*/).map((x) => x.trim()).filter(Boolean);
  // "불규칙 2회"는 한 회 7개씩. 범위를 직접 적었으면 그대로
  const VERB = /^불규칙(?:\s*동사)?\s*(?:(\d+)회)?\s*\(?(V\d+(?:\s*[-~]\s*V?\d+)?)?\)?$/i, verb = parts.map((x) => x.match(VERB)).find(Boolean), round = Number(verb?.[1]) || 0;
  const v = (n: number) => `V${String(n).padStart(3, "0")}`;
  const ranges = parts.filter((x) => !VERB.test(x)).flatMap((x) => {
    const d = x.match(/^(?:(.+?)\s*:?\s*)?\bDay\s*0*(\d+)(?:\s*([&,~-])+\s*0*(\d+))?$/i);
    // "33 & 34"는 33-34, "1 & 3"은 1, 3
    return d ? [{ label: d[1] ?? null, range: `Day ${d[2]}${d[4] ? `${/[&,]/.test(d[3]) && Number(d[4]) !== Number(d[2]) + 1 ? ", " : "-"}${d[4]}` : ""}` }] : testParts(x).map((p) => ({ ...p, range: tidyPlace(p.range) }));
  });
  const book = uses.find((u) => on(u, t.date) && vocab(u))?.title.replace(/\s*\([^)]*개정[^)]*\)/, "") ?? null;
  return { ranges, book, verbs: verb ? { round: round ? `불규칙 ${round}회` : "불규칙", range: verb[2]?.replace(/\s/g, "").replace("~", "-") ?? (round ? `${v(round * 7 - 6)}-${v(round * 7)}` : "") } : null };
}

export function buildPlan(o: { h: Handout; cls: ClassRow; items: LessonItem[]; tests: WordTest[]; events: CalEvent[]; teachers: Teacher[]; uses: BookUse[]; covers: Map<string, string> }): Plan {
  const { h, cls, uses } = o, short = cls.program !== "middle";
  const raw = new Map(o.items.map((i) => [i.id, i])), test = new Map(o.tests.map((t) => [t.date, t]));
  const holiday = (d: string) => o.events.some((e) => e.kind === "holiday" && e.start_date <= d && d <= e.end_date);
  /** 다음 수업일. 마감이 그날이 아니면 숙제에 날짜를 붙인다 */
  const next = (date: string) => {
    const r = h.rows.find((x) => x.date > date);
    if (r) return r.date;
    let d = addDays(date, 1);
    for (let n = 0; n < 21 && (holiday(d) || !DAYS_OF[cls.days].includes(weekdayOf(d))); n++) d = addDays(d, 1);
    return d;
  };
  const rows: PRow[] = h.rows.map((r) => ({
    date: r.date, newWeek: false, off: false, notes: r.notes,
    test: r.test && r.test !== "none" && test.has(r.date) ? testOf(test.get(r.date)!, uses) : r.test === "none" ? "none" : null,
    items: r.cells.flat().map((l) => {
      const it = raw.get(l.id), src = it?.progress ?? "";
      const event = !!it && isEventText(src || it.course || "");
      const title = event ? null : bookFor(uses, l.subj, r.date, src, l.book) ?? (it ? it.course : l.text);
      const neat = short ? lessonText(src) : null;
      const place = placeOf(event ? src || it!.course! : neat ? [neat.title, neat.sub].filter(Boolean).join(" ") : src, short ? null : title);
      return { id: l.id, subj: event ? "x" : l.subj, title, cover: (title && o.covers.get(title)) || null, ...place, badge: /평가|텀테스트/.test(place.text) };
    }),
    homework: r.cells.flat().flatMap((l) => homeworkOf(raw.get(l.id)?.homework ?? null, short).map((text) => { const due = l.due; return { subj: l.subj, text, due: due && due !== next(r.date) ? due : null }; })),
  }));
  const have = new Set(rows.map((r) => r.date));
  for (let d = h.from; d <= h.to; d = addDays(d, 1)) if (!have.has(d) && DAYS_OF[cls.days].includes(weekdayOf(d))) rows.push({ date: d, newWeek: false, off: true, notes: [], items: [], test: null, homework: [] });
  rows.sort((a, b) => a.date.localeCompare(b.date));
  // 앞뒤로 붙은 휴원은 이 달 수업이 아니다
  while (rows[0]?.off) rows.shift();
  while (rows.at(-1)?.off) rows.pop();
  rows.forEach((r, i) => { r.newWeek = i > 0 && startOfWeek(r.date) !== startOfWeek(rows[i - 1].date); });
  const t = o.teachers.find((x) => x.id === cls.homeroom_teacher_id);
  return {
    middle: !short, level: cls.name.match(/_(L\d)(?:_|$)/)?.[1] ?? null, name: cls.name, days: DAY_TEXT[cls.days], teacher: t ? teacherLabel(t) : null,
    hasTests: rows.some((r) => r.test && r.test !== "none"), hasCovers: rows.some((r) => r.items.some((i) => i.cover)), rows,
  };
}
