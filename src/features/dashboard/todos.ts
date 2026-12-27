import { useQuery } from "@tanstack/react-query";
import { mdLabel, to, toMin, weekdayOf } from "@core";
import { DAYS_OF, type ClassRow } from "@/lib/data";
import { fetchTodoData, type TodoData } from "./api";

export type Todo = { key: string; tone: "warning" | "note"; title: string; detail: string; href: string };

/** 오늘 첫 수업이 시작됐는지(시간표가 없으면 시작된 것으로 본다) */
const startedOf = (id: string, slots: { class_id: string; start_time: string }[], nowMin: number) => {
  const starts = slots.filter((s) => s.class_id === id).map((s) => toMin(s.start_time));
  return !starts.length || nowMin >= Math.min(...starts);
};
/** 오늘 출결을 넣을 때가 된 반인지: 수업 요일이고, 휴일이 아니고, 첫 수업이 시작됐다. 강사 할 일과 원장 홈이 함께 쓴다 */
export const attendanceDue = (c: Pick<ClassRow, "id" | "days">, wd: number, o: { slots: { class_id: string; start_time: string }[]; holiday: boolean; nowMin: number }) =>
  DAYS_OF[c.days].includes(wd) && !o.holiday && startedOf(c.id, o.slots, o.nowMin);

/** 담임반에서 지금 비어 있는 기록. nowMin(분)이 지나야 할 일이 되는 것이 있어 볼 때마다 고른다 */
export function todosOf(d: TodoData, day: string, nowMin: number): Todo[] {
  const wd = weekdayOf(day);
  const out: Todo[] = [];
  for (const c of d.classes) {
    const members = new Set(d.enrolled.filter((e) => e.class_id === c.id).map((e) => e.student_id));
    const n = members.size;
    if (!n) continue;
    /** 지금 이 반인 학생 가운데 기록이 있는 사람 수 */
    const count = (rows: { student_id: string }[]) => new Set(rows.map((r) => r.student_id).filter((id) => members.has(id))).size;
    const started = startedOf(c.id, d.slots, nowMin);

    if (attendanceDue(c, wd, { slots: d.slots, holiday: d.holiday, nowMin })) {
      const k = count(d.attendance.filter((a) => a.class_id === c.id));
      if (k < n) out.push({ key: `att-${c.id}`, tone: "warning", title: `${c.name} 오늘 출결 ${k}/${n}`, detail: "출석 체크 미완료", href: to.class(c.id, { tab: "attendance" }) });
    }
    // 오늘 마감은 수업이 시작된 뒤에 알린다. 마감일이 휴일인 숙제는 조회에서 빠져 있다
    const l = d.due.find((x) => x.class_id === c.id && (x.homework_due! < day || started) && count(d.checks.filter((h) => h.lesson_item_id === x.id)) < n);
    if (l) out.push({ key: `hw-${l.id}`, tone: "warning", title: `${c.name} 교재 숙제 미입력`, detail: `${mdLabel(l.homework_due!)} 마감, ${l.homework}`, href: to.class(c.id, { tab: "lessons", lesson: l.id }) });
    const w = d.tests.find((x) => x.class_id === c.id && count(d.results.filter((r) => r.test_id === x.id)) < n);
    if (w) out.push({ key: `wt-${w.id}`, tone: "warning", title: `${c.name} 단어시험 결과 미입력`, detail: [mdLabel(w.date), w.range].filter(Boolean).join(", "), href: to.class(c.id, { tab: "words", test: w.id }) });
    if (wd === 5 && c.reading_platform && !d.holiday) {
      const k = count(d.reading);
      if (k < n) out.push({ key: `rd-${c.id}`, tone: "note", title: `${c.name} 금요일 확인`, detail: `독서(${c.reading_platform}) 권수 갱신 ${k}/${n}`, href: to.class(c.id, { tab: "homework", section: "reading" }) });
    }
  }
  return out;
}

export const useTodos = (tid: string | null, day: string) =>
  useQuery({ queryKey: ["dashboard", "todos", tid, day], queryFn: async () => (tid ? fetchTodoData(tid, day) : null) });
