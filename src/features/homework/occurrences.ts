import { DAY_LABEL, addDays, mdLabel, weekdayOf } from "@core";
import { DAYS_OF, type CalEvent, type ClassRow } from "@/lib/data";

export type HwRule = {
  id: number; class_id: string; title: string;
  kind: "weekday" | "course" | "word_test" | "every_lesson" | "dates";
  weekdays: number[] | null; course: string | null; dates: string[] | null;
  start_date: string; end_date: string | null;
};
export type HwCheck = { rule_id: number; date: string; student_id: string; done: boolean };
export type HwSlot = { class_id: string; weekday: number; courses: { name: string } | null };
/** 날짜 계산에 쓰는 자료. 선생님과 학생 화면이 같은 것을 넣어야 날짜가 같다 */
export type HwContext = {
  days: Map<string, ClassRow["days"]>; slots: HwSlot[]; tests: { class_id: string; date: string }[];
  holidays: Pick<CalEvent, "start_date" | "end_date">[];
};

export const KIND_LABEL: Record<HwRule["kind"], string> = {
  weekday: "요일마다", course: "과목 수업일마다", word_test: "단어시험일마다", every_lesson: "매 수업마다", dates: "날짜 고르기",
};

export const isHoliday = (holidays: HwContext["holidays"], d: string) => holidays.some((e) => e.start_date <= d && d <= e.end_date);

/** 규칙이 걸리는 날짜. 휴일에는 어떤 숙제도 걸리지 않는다 */
function occurrences(r: HwRule, from: string, to: string, c: HwContext) {
  const lo = r.start_date > from ? r.start_date : from;
  const hi = r.end_date && r.end_date < to ? r.end_date : to;
  const within = (d: string) => d >= lo && d <= hi && !isHoliday(c.holidays, d);
  if (r.kind === "word_test") return c.tests.filter((t) => t.class_id === r.class_id).map((t) => t.date).filter(within);
  if (r.kind === "dates") return (r.dates ?? []).filter(within);
  const course = (r.course ?? "").trim().toLowerCase();
  const classDays = c.days.get(r.class_id);
  const days = r.kind === "weekday" ? r.weekdays ?? []
    : r.kind === "every_lesson" ? (classDays ? DAYS_OF[classDays] : [])
    : c.slots.filter((s) => s.class_id === r.class_id && (s.courses?.name ?? "").toLowerCase().includes(course)).map((s) => s.weekday);
  const out: string[] = [];
  for (let d = lo; d <= hi; d = addDays(d, 1)) if (days.includes(weekdayOf(d)) && within(d)) out.push(d);
  return out;
}

/** 날짜별 반 숙제. 규칙, 시간표, 휴일이 바뀌어 계산에서 빠진 날도 체크 기록이 있으면 남긴다 */
export function homeworkDays(rules: HwRule[], checks: Pick<HwCheck, "rule_id" | "date">[], from: string, to: string, c: HwContext) {
  const m = new Map<string, HwRule[]>();
  for (const r of rules) {
    const dates = new Set([...occurrences(r, from, to, c), ...checks.filter((x) => x.rule_id === r.id).map((x) => x.date)]);
    for (const d of dates) m.set(d, [...(m.get(d) ?? []), r]);
  }
  return m;
}

export const describe = (r: HwRule) =>
  r.kind === "weekday" ? `매주 ${(r.weekdays ?? []).map((w) => DAY_LABEL[w]).join(", ")}`
  : r.kind === "course" ? `${r.course} 수업일마다`
  : r.kind === "dates" ? (r.dates ?? []).map(mdLabel).join(", ")
  : KIND_LABEL[r.kind];
