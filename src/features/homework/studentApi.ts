import { addDays, currentTermId, must, supabase } from "@core";
import type { ClassRow, HomeworkRecord, LessonItem } from "@/lib/data";
import { fetchSchedule, type Completion, type PersonalHw } from "./api";
import { homeworkDays, type HwCheck } from "./occurrences";

/** 학생 화면의 숙제 한 줄. date는 마감일(교재 숙제에 마감이 없으면 수업일), class_id는 선생님 링크가 갈 반 */
export type StudentHw = { kind: "lesson" | "class" | "personal"; id: number; date: string | null; title: string; class_id?: string; sub: string; status?: Completion };

/**
 * 학생 한 명의 앞뒤 2주 숙제. 안 끝난 개별 숙제는 날짜와 관계없이 넣는다.
 * 학부모는 모든 자녀의 반을 읽을 수 있으므로 이 학생이 지금 듣는 반으로 직접 좁힌다.
 */
export async function fetchStudentHomework(id: string, t: string): Promise<StudentHw[]> {
  const from = addDays(t, -14), to = addDays(t, 14);
  const [enr, own] = await Promise.all([
    supabase.from("enrollments").select("classes!inner(id,name,days,term_id)").eq("student_id", id).eq("classes.term_id", currentTermId()),
    supabase.from("student_homework").select("*").eq("student_id", id)
      .or(`done.eq.false,and(due_date.gte.${from},due_date.lte.${to}),and(due_date.is.null,done_at.gte.${from})`).order("id"),
  ]);
  const classes = must<{ classes: Pick<ClassRow, "id" | "name" | "days"> | null }[]>(enr).flatMap((e) => e.classes ?? []);
  const ids = classes.map((c) => c.id);
  const name = new Map(classes.map((c) => [c.id, c.name]));
  const out: StudentHw[] = must<PersonalHw[]>(own).map((h) => ({
    kind: "personal", id: h.id, date: h.due_date, title: h.title, sub: "개별 숙제", status: h.done ? "done" : undefined,
    class_id: h.class_id && ids.includes(h.class_id) ? h.class_id : ids[0],
  }));
  if (ids.length) {
    const [lessons, schedule] = await Promise.all([
      supabase.from("lesson_items").select("*").in("class_id", ids).not("homework", "is", null)
        .or(`and(homework_due.gte.${from},homework_due.lte.${to}),and(homework_due.is.null,date.gte.${from},date.lte.${to})`).order("id"),
      fetchSchedule(ids, from, to),
    ]);
    const items = must<LessonItem[]>(lessons);
    const [records, checked] = await Promise.all([
      items.length ? supabase.from("homework_records").select("*").eq("student_id", id).in("lesson_item_id", items.map((x) => x.id)) : { data: [], error: null },
      schedule.rules.length ? supabase.from("class_homework_checks").select("rule_id,date,student_id,done").eq("student_id", id)
        .in("rule_id", schedule.rules.map((r) => r.id)).gte("date", from).lte("date", to) : { data: [], error: null },
    ]);
    const done = new Map(must<HomeworkRecord[]>(records).map((r) => [r.lesson_item_id, r.completion]));
    const checks = must<HwCheck[]>(checked);
    for (const l of items) out.push({ kind: "lesson", id: l.id, date: l.homework_due ?? l.date, title: l.homework!, class_id: l.class_id, sub: [name.get(l.class_id), l.course].filter(Boolean).join(", "), status: done.get(l.id) });
    for (const [date, rules] of homeworkDays(schedule.rules, checks, from, to, { ...schedule, days: new Map(classes.map((c) => [c.id, c.days])) })) {
      for (const r of rules) {
        const c = checks.find((x) => x.rule_id === r.id && x.date === date);
        out.push({ kind: "class", id: r.id, date, title: r.title, class_id: r.class_id, sub: [name.get(r.class_id), "반 숙제"].join(", "), status: c && (c.done ? "done" : "none") });
      }
    }
  }
  // 오늘과 다가올 것을 가까운 순으로, 그다음 지난 것을 최근 순으로. 마감이 없으면 오늘 자리
  return out.sort((a, b) => {
    const x = a.date ?? t, y = b.date ?? t;
    return x >= t && y >= t ? x.localeCompare(y) : y.localeCompare(x);
  });
}
