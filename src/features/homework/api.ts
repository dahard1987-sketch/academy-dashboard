import { useQuery, useQueryClient } from "@tanstack/react-query";
import { addDays, currentTermId, dropDraft, dropDrafts, fetchAll, insertOnce, must, saveDraft, supabase, useDrafts, type InsertResult, type Sent } from "@core";
import type { CalEvent, ClassRow, HomeworkRecord, LessonItem } from "@/lib/data";
import { homeworkDays, type HwCheck, type HwRule, type HwSlot } from "./occurrences";

export type Completion = HomeworkRecord["completion"];
export type PersonalHw = { id: number; class_id: string | null; student_id: string; title: string; due_date: string | null; done: boolean; done_at: string | null; created_at: string };
export type HwStudent = { id: string; name_ko: string; name_en: string | null };
export type RuleInput = Omit<HwRule, "id" | "class_id">;

const keys = {
  records: (classId: string) => ["class", classId, "homework-records"] as const,
  klass: (classId: string) => ["class", classId, "class-homework"] as const,
  personal: (ids: string[]) => ["personal-homework", ...ids] as const,
};

/** 교재 숙제 확인 기록. 반의 모든 숙제를 한 번에 받아 표의 기록 수와 확인 패널이 같이 쓴다 */
export function useHomeworkRecords(classId: string, students: string[]) {
  const qc = useQueryClient();
  const key = keys.records(classId);
  const q = useQuery({
    queryKey: key,
    queryFn: () => fetchAll<HomeworkRecord>((a, b) => supabase.from("homework_records").select("lesson_item_id,student_id,completion,recorded_at,lesson_items!inner(class_id)")
      .eq("lesson_items.class_id", classId).order("lesson_item_id").order("student_id").range(a, b)),
  });
  const draft = useDrafts();
  const cell = (item: number, sid: string) => {
    const r = q.data?.find((x) => x.lesson_item_id === item && x.student_id === sid);
    const d = draft<{ completion: Completion }>(`hw|${item}|${sid}`);
    return { completion: d?.patch.completion ?? r?.completion, recorded_at: r?.recorded_at, error: d?.error };
  };
  // 반을 옮긴 학생의 기록은 세지 않는다
  const counts = new Map<number, number>();
  const now = new Set(students);
  for (const r of q.data ?? []) if (now.has(r.student_id)) counts.set(r.lesson_item_id, (counts.get(r.lesson_item_id) ?? 0) + 1);
  const save = (item: number, sid: string, me: string, p: { completion?: Completion }) => {
    let at = "";
    void saveDraft(`hw|${item}|${sid}`, p, async (x) => {
      at = new Date().toISOString();
      return (await supabase.from("homework_records").upsert({ lesson_item_id: item, student_id: sid, completion: x.completion!, recorded_by: me, recorded_at: at })).error?.message;
    }, (x) => {
      qc.setQueryData<HomeworkRecord[]>(key, (d) => d && [...d.filter((r) => r.lesson_item_id !== item || r.student_id !== sid), { lesson_item_id: item, student_id: sid, completion: x.completion!, recorded_at: at }]);
      void qc.invalidateQueries({ queryKey: ["student", sid] });
    });
  };
  return { ...q, cell, save, count: q.data ? (item: number) => counts.get(item) ?? 0 : undefined };
}

/** 반 숙제 날짜 계산에 쓰는 자료. 선생님과 학생 화면이 같은 조회를 쓴다 */
export async function fetchSchedule(classIds: string[], from: string, to: string) {
  const [rules, slots, tests, holidays] = await Promise.all([
    supabase.from("class_homework_rules").select("*").in("class_id", classIds).order("created_at").order("id"),
    supabase.from("timetable_slots").select("class_id,weekday,courses(name)").in("class_id", classIds),
    supabase.from("word_tests").select("class_id,date").in("class_id", classIds).gte("date", from).lte("date", to),
    supabase.from("calendar_events").select("start_date,end_date").eq("kind", "holiday").lte("start_date", to).gte("end_date", from),
  ]);
  return {
    rules: must<HwRule[]>(rules), slots: must<HwSlot[]>(slots), tests: must<{ class_id: string; date: string }[]>(tests),
    holidays: must<Pick<CalEvent, "start_date" | "end_date">[]>(holidays),
  };
}

/** 반 숙제 규칙과 from부터 to까지의 체크 */
export function useClassHomework(classId: string, from: string, to: string) {
  type Check = HwCheck & { students?: HwStudent | null };
  type Data = Awaited<ReturnType<typeof fetchSchedule>> & { checks: Check[] };
  const qc = useQueryClient();
  const key = [...keys.klass(classId), from];
  const q = useQuery({
    queryKey: key,
    queryFn: async (): Promise<Data> => {
      const [schedule, checks] = await Promise.all([
        fetchSchedule([classId], from, to),
        fetchAll<Check>((a, b) => supabase.from("class_homework_checks").select("rule_id,date,student_id,done,students(id,name_ko,name_en),class_homework_rules!inner(class_id)")
          .eq("class_homework_rules.class_id", classId).gte("date", from).lte("date", to).order("rule_id").order("date").order("student_id").range(a, b)),
      ]);
      return { ...schedule, checks };
    },
  });
  const changed = async () => {
    await qc.invalidateQueries({ queryKey: keys.klass(classId) });
    void qc.invalidateQueries({ queryKey: ["student"] });
  };
  const draft = useDrafts();
  const same = (c: HwCheck, rule: number, date: string, sid: string) => c.rule_id === rule && c.date === date && c.student_id === sid;
  const cell = (rule: number, date: string, sid: string) => {
    const d = draft<{ done: boolean }>(`chw|${rule}|${date}|${sid}`);
    return { done: d?.patch.done ?? q.data?.checks.find((c) => same(c, rule, date, sid))?.done, error: d?.error };
  };
  const check = (rule_id: number, date: string, student_id: string, p: { done?: boolean }) => void saveDraft(`chw|${rule_id}|${date}|${student_id}`, p, async (x) =>
    (await supabase.from("class_homework_checks").upsert({ rule_id, date, student_id, done: x.done!, recorded_at: new Date().toISOString() })).error?.message,
  (x) => {
    qc.setQueryData<Data>(key, (d) => d && { ...d, checks: [...d.checks.filter((c) => !same(c, rule_id, date, student_id)), { ...d.checks.find((c) => same(c, rule_id, date, student_id)), rule_id, date, student_id, done: x.done! }] });
    void qc.invalidateQueries({ queryKey: ["student", student_id] });
  });
  const add = async (input: RuleInput, sent?: Sent): Promise<InsertResult> => {
    const r = await insertOnce([{ class_id: classId, ...input }], sent, {
      find: (at) => supabase.from("class_homework_rules").select("*,class_homework_checks(count)").eq("class_id", classId).eq("created_at", at),
      insert: (rows, at) => supabase.from("class_homework_rules").insert(rows.map((x) => ({ ...x, created_at: at })) as never),
      remove: (ids) => supabase.from("class_homework_rules").delete().in("id", ids),
      used: (r: { class_homework_checks: { count: number }[] }) => r.class_homework_checks[0]?.count > 0,
    });
    await changed();
    return r;
  };
  /** 규칙과 함께 지워질 체크 수. 지난 기록과 예전 수강생 기록도 센다 */
  const countChecks = async (id: number) => {
    const { count, error } = await supabase.from("class_homework_checks").select("*", { count: "exact", head: true }).eq("rule_id", id);
    if (error || count == null) throw new Error(error?.message || "기록 수를 확인하지 못함");
    return count;
  };
  const remove = async (id: number) => {
    const { error } = await supabase.from("class_homework_rules").delete().eq("id", id);
    if (!error) dropDrafts(`chw|${id}|`);
    await changed();
    return error?.message;
  };
  return { ...q, cell, check, add, countChecks, remove };
}

/** 학생들의 개별 숙제. 완료는 저장된 뒤에 목록에서 옮긴다 */
export function usePersonalHomework(classId: string, ids: string[]) {
  const qc = useQueryClient();
  const key = keys.personal(ids);
  const q = useQuery({
    queryKey: key, enabled: ids.length > 0,
    queryFn: () => fetchAll<PersonalHw>((a, b) => supabase.from("student_homework").select("*").in("student_id", ids).order("due_date").order("id").range(a, b)),
  });
  const changed = async (sids: string[]) => {
    await q.refetch();
    for (const s of sids) void qc.invalidateQueries({ queryKey: ["student", s] });
  };
  const draft = useDrafts();
  const state = (h: PersonalHw) => {
    const d = draft<{ done: boolean }>(`phw|${h.id}`);
    return { done: d?.patch.done ?? h.done, error: d?.error };
  };
  const setDone = (h: PersonalHw, p: { done?: boolean }) => {
    let done_at: string | null = null;
    void saveDraft(`phw|${h.id}`, p, async (x) => {
      done_at = x.done ? new Date().toISOString() : null;
      return (await supabase.from("student_homework").update({ done: x.done, done_at }).eq("id", h.id)).error?.message;
    }, (x) => {
      qc.setQueryData<PersonalHw[]>(key, (d) => d?.map((y) => (y.id === h.id ? { ...y, done: x.done!, done_at } : y)));
      void qc.invalidateQueries({ queryKey: ["student", h.student_id] });
    });
  };
  const add = async (sids: string[], title: string, due_date: string | null, sent?: Sent): Promise<InsertResult> => {
    const r = await insertOnce(sids.map((student_id) => ({ class_id: classId, student_id, title, due_date })), sent, {
      find: (at) => supabase.from("student_homework").select("*").eq("class_id", classId).eq("created_at", at),
      insert: (rows, at) => supabase.from("student_homework").insert(rows.map((x) => ({ ...x, created_at: at })) as never),
      remove: (extra) => supabase.from("student_homework").delete().in("id", extra),
      used: (r: PersonalHw) => r.done,
    });
    await changed(sids);
    return r;
  };
  const remove = async (h: PersonalHw) => {
    const { error } = await supabase.from("student_homework").delete().eq("id", h.id);
    if (!error) dropDraft(`phw|${h.id}`);
    await changed([h.student_id]);
    return error?.message;
  };
  return { ...q, state, setDone, add, remove };
}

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
