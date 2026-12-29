import { useQuery, useQueryClient } from "@tanstack/react-query";
import { changed, fetchAll, insertOnce, must, saveDraft, supabase, useDrafts, type InsertResult, type Sent, type Assessment, type AssessmentResult, type LessonItem } from "@core";

export type { LessonItem, Assessment };
export type ExamPeriod = { id: number; class_id: string; start_date: string; end_date: string; note: string | null };
export type Actual = Partial<Pick<LessonItem, "actual_progress" | "actual_done">>;
export type LessonInput = Pick<LessonItem, "date" | "lesson_no" | "course" | "progress" | "homework" | "homework_due">;
/** id는 고치기 시작한 기간. 다시 시도할 때 다른 기간을 덮지 않게 함께 둔다 */
export type Dates = { start: string; end: string; id?: number };

const keys = {
  items: (id: string) => ["class", id, "lessons"] as const,
  exams: (id: string) => ["class", id, "exam-periods"] as const,
  assessments: (id: string) => ["class", id, "assessments"] as const,
  scores: (id: number) => ["assessment", id] as const,
};

/** 반 LP. 실제 진도는 줄마다 바로 저장한다 */
export function useLessons(classId: string) {
  const qc = useQueryClient();
  const key = keys.items(classId);
  const q = useQuery({ queryKey: key, queryFn: () => fetchAll<LessonItem>((a, b) => supabase.from("lesson_items").select("*").eq("class_id", classId).order("date").order("id").range(a, b)) });
  const draft = useDrafts();
  const row = (i: LessonItem) => {
    const d = draft<Actual>(`lesson|${i.id}`);
    return { item: { ...i, ...d?.patch }, error: d?.error };
  };
  const saveActual = (id: number, p: Actual) => void saveDraft(`lesson|${id}`, p, async (x) =>
    (await supabase.from("lesson_items").update({ ...x, updated_at: new Date().toISOString() }).eq("id", id)).error?.message,
  (x) => qc.setQueryData<LessonItem[]>(key, (d) => d?.map((i) => (i.id === id ? { ...i, ...x } : i))));
  const add = async (input: LessonInput, sent?: Sent): Promise<InsertResult> => {
    const r = await insertOnce([{ class_id: classId, ...input }], sent, {
      // created_at이 없는 표라 updated_at을 제출 시각으로 쓴다
      find: (at) => supabase.from("lesson_items").select("*,homework_records(count)").eq("class_id", classId).eq("updated_at", at),
      insert: (rows, at) => supabase.from("lesson_items").insert(rows.map((x) => ({ ...x, updated_at: at })) as never),
      remove: (ids) => supabase.from("lesson_items").delete().in("id", ids),
      used: (r: { homework_records: { count: number }[] }) => r.homework_records[0]?.count > 0,
    });
    await q.refetch();
    void changed.lessons(classId);
    return r;
  };
  return { ...q, row, saveActual, add };
}

/** 내신 대비 기간. 제출 시각을 남길 열이 없어 저장 전후에 반과 날짜로 대조한다 */
export function useExamPeriods(classId: string) {
  const list = async () => must<ExamPeriod[]>(await supabase.from("class_exam_periods").select("*").eq("class_id", classId).order("start_date").order("id"));
  const q = useQuery({ queryKey: keys.exams(classId), queryFn: list });
  const key = `exam|${classId}`;
  const d = useDrafts()<Dates>(key);
  const save = (dates: Partial<Dates>) => void saveDraft<Partial<Dates>>(key, dates, async (x) => {
    const { start, end, id } = x as Dates;
    const row = { start_date: start, end_date: end };
    if (id) {
      // 날짜만 고친다(메모는 그대로)
      const { data, error } = await supabase.from("class_exam_periods").update(row).eq("id", id).select("id");
      if (!error) await q.refetch();
      return error?.message ?? (data?.length ? undefined : "고치던 기간이 삭제됨");
    }
    const same = async () => (await list()).filter((p) => p.start_date === start && p.end_date === end && !p.note);
    if (!(await same()).length) {
      const { error } = await supabase.from("class_exam_periods").insert({ class_id: classId, ...row });
      if (error) return error.message;
    }
    const twins = (await same()).slice(1).map((p) => p.id); // 브라우저가 다시 보내 생긴 똑같은 기간
    if (twins.length) must(await supabase.from("class_exam_periods").delete().in("id", twins));
    await q.refetch();
  }, () => {});
  const remove = async (id: number) => {
    const { error } = await supabase.from("class_exam_periods").delete().eq("id", id);
    await q.refetch();
    return error?.message;
  };
  return { ...q, draft: d, save, remove };
}

export const useAssessments = (classId: string) => useQuery({
  queryKey: keys.assessments(classId),
  queryFn: async () => must<(Assessment & { exam_papers?: { id: number }[] })[]>(await supabase.from("assessments").select("*,exam_papers(id)").eq("class_id", classId).order("date").order("id")),
});

/** 평가 하나의 만점과 점수 */
export function useScores(a: Assessment) {
  const qc = useQueryClient();
  const key = keys.scores(a.id);
  const q = useQuery({ queryKey: key, queryFn: async () => must<AssessmentResult[]>(await supabase.from("assessment_results").select("*").eq("assessment_id", a.id)) });
  const draft = useDrafts();
  const max = draft<{ max_score: number | null }>(`asmt-max|${a.id}`);
  const score = (sid: string) => {
    const d = draft<{ score: number | null }>(`asmt|${a.id}|${sid}`);
    return { value: d ? d.patch.score : q.data?.find((r) => r.student_id === sid)?.score ?? null, error: d?.error };
  };
  const saveMax = (p: { max_score?: number | null }) => void saveDraft(`asmt-max|${a.id}`, p, async (x) => (await supabase.from("assessments").update(x).eq("id", a.id)).error?.message,
    (x) => qc.setQueryData<Assessment[]>(keys.assessments(a.class_id), (d) => d?.map((y) => (y.id === a.id ? { ...y, ...x } as Assessment : y))));
  const saveScore = (sid: string, p: { score?: number | null }) => void saveDraft(`asmt|${a.id}|${sid}`, p, async (x) =>
    (await supabase.from("assessment_results").upsert({ assessment_id: a.id, student_id: sid, ...x })).error?.message,
  (x) => qc.setQueryData<AssessmentResult[]>(key, (d) => d && [...d.filter((r) => r.student_id !== sid), { assessment_id: a.id, student_id: sid, score: x.score ?? null }]));
  return { ...q, max: { value: max ? max.patch.max_score : a.max_score, error: max?.error }, score, saveMax, saveScore };
}

/** 진도가 있는 달(YYYY-MM) */
export const useLessonMonths = (classId: string) => useQuery({
  queryKey: ["lessons", classId, "months"], enabled: !!classId,
  queryFn: async () => [...new Set((await fetchAll<{ date: string }>((a, b) => supabase.from("lesson_items").select("date").eq("class_id", classId).order("id").range(a, b))).map((r) => r.date.slice(0, 7)))],
});

export const fetchLessonsInRange = async (classId: string, from: string, through: string) =>
  must<LessonItem[]>(await supabase.from("lesson_items").select("*").eq("class_id", classId).gte("date", from).lte("date", through).order("date").order("id"));
