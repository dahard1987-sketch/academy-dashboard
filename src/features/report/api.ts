import { useQuery } from "@tanstack/react-query";
import { addDays, fetchAll, must, supabase } from "@core";
import { monthsOf, type Report } from "./model";

/** 반 하나, 기간 하나의 리포트 자료. 집계는 DB 함수 monthly_report가 한다 */
export const useReport = (classId: string, from: string, to: string) => useQuery({
  queryKey: ["report", classId, from, to], enabled: !!classId && from <= to,
  queryFn: async () => must<Report>(await supabase.rpc("monthly_report", { p_class: classId, p_from: from, p_to: to }) as never),
});

const lastOf = (month: string) => addDays(`${addDays(`${month}-28`, 7).slice(0, 7)}-01`, -1);
/** 반 하나의 한 달 */
export const useMonth = (classId: string, month: string) => useReport(classId, `${month}-01`, lastOf(month));

type Counted = { class_id: string; date: string; word_test_results: { count: number }[] };
type Sat = { class_id: string; date: string; exam_papers: { exam_items: { exam_answers: { count: number }[] }[] }[] };
/** 성적이 하나라도 들어간 반과 달. 최근 달부터. student를 주면 그 학생이 다니는 반만 */
export const useMonths = (student?: string) => useQuery({
  queryKey: ["report", "months", student ?? ""],
  queryFn: async () => {
    const [words, exams, open, mine] = await Promise.all([
      fetchAll<Counted>((a, b) => supabase.from("word_tests").select("class_id,date,word_test_results(count)").order("id").range(a, b)),
      fetchAll<Sat>((a, b) => supabase.from("assessments").select("class_id,date,exam_papers!inner(exam_items(exam_answers(count)))").order("id").range(a, b)),
      fetchAll<{ class_id: string; date: string }>((a, b) => { const q = supabase.from("report_cards").select("class_id,date:month").order("class_id").order("month").order("student_id"); return (student ? q.eq("student_id", student) : q).range(a, b); }), // 성적을 지웠거나 반을 옮겼어도 공개한 것은 거둘 수 있게
      student ? supabase.from("enrollments").select("class_id").eq("student_id", student).then((r) => must<{ class_id: string }[]>(r).map((e) => e.class_id)) : undefined,
    ]);
    const had = [...words.filter((w) => w.word_test_results[0]?.count), ...exams.filter((e) => e.exam_papers.some((p) => p.exam_items.some((i) => i.exam_answers[0]?.count)))];
    return monthsOf([...had.filter((x) => !mine || mine.includes(x.class_id)), ...open]);
  },
});
