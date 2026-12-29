import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchAll, must, saveDraft, supabase, useDrafts, type Assessment, type Tables } from "@core";
import type { Answer, ExamItem } from "./grade";

export type Paper = Tables<"exam_papers"> & { items: ExamItem[] };
/** 과목별 정답이 있는 평가 */
export type Exam = Assessment & { papers: Paper[] };
type Row = Tables<"exam_answers">;
const keys = { exams: (classId: string) => ["class", classId, "exams"] as const, answers: (exam: number) => ["exam-answers", exam] as const };

export const useExams = (classId: string) => useQuery({
  queryKey: keys.exams(classId),
  queryFn: async (): Promise<Exam[]> => {
    const rows = must<(Assessment & { exam_papers: (Tables<"exam_papers"> & { exam_items: ExamItem[] })[] })[]>(
      await supabase.from("assessments").select("*,exam_papers!inner(*,exam_items(*))").eq("class_id", classId).order("date").order("id"));
    return rows.map(({ exam_papers, ...a }) => ({ ...a, papers: exam_papers.sort((x, y) => x.sort - y.sort || x.id - y.id)
      .map(({ exam_items, ...p }) => ({ ...p, items: exam_items.sort((x, y) => x.no - y.no) })) }));
  },
});

const at = (paper: number, no: number, sid: string) => `${paper}|${no}|${sid}`;

/** 평가 하나의 모든 답. 저장은 칸마다 바로 하고, 실패하면 값을 남긴다 */
export function useAnswers(exam: Exam) {
  const qc = useQueryClient(), key = keys.answers(exam.id);
  const ids = exam.papers.map((p) => p.id);
  const q = useQuery({
    queryKey: key,
    queryFn: async () => new Map((await fetchAll<Row>((a, b) => supabase.from("exam_answers").select("*").in("paper_id", ids).order("student_id").order("paper_id").order("no").range(a, b)))
      .map((r) => [at(r.paper_id, r.no, r.student_id), r as Answer])),
  });
  const draft = useDrafts();
  const cell = (paper: number, no: number, sid: string): { a?: Answer; error?: string } => {
    const k = at(paper, no, sid), d = draft<{ a: Answer | null }>(`exam|${k}`);
    return { a: d ? d.patch.a ?? undefined : q.data?.get(k), error: d?.error };
  };
  /** null이면 지운다. 다시 시도할 때는 a를 넘기지 않는다 */
  const save = (paper: number, no: number, sid: string, a?: Answer | null) => void saveDraft<{ a: Answer | null }>(`exam|${at(paper, no, sid)}`, (a === undefined ? {} : { a }) as { a: Answer | null },
    async (p) => (p.a
      ? await supabase.from("exam_answers").upsert({ paper_id: paper, no, student_id: sid, ...p.a })
      : await supabase.from("exam_answers").delete().eq("paper_id", paper).eq("no", no).eq("student_id", sid)).error?.message,
    (p) => qc.setQueryData<Map<string, Answer>>(key, (m) => { if (!m) return m; const n = new Map(m); if (p.a) n.set(at(paper, no, sid), p.a); else n.delete(at(paper, no, sid)); return n; }));
  /** 답이 하나라도 있는 학생(반을 옮긴 학생까지) */
  const students = [...new Set([...(q.data?.keys() ?? [])].map((k) => k.split("|")[2]))];
  return { ...q, cell, save, students };
}
export type Answers = ReturnType<typeof useAnswers>;
