import { useQuery } from "@tanstack/react-query";
import { addDays, supabase, today } from "@core";

/** 반별 오늘 현황: 인원·출결·오늘 마감 숙제·최근 단어시험·이번 주 독서 증가·재시험 대기 */
export type ClassPulse = {
  n: number; att: number; absent: number;
  hw: { total: number; done: number; title: string } | null;
  test: { date: string; entered: number; retest: number } | null;
  readingUp: number | null; // 이번 주 평균 증가 권수
  lessons: { course: string | null; progress: string | null; homework: string | null }[]; // 오늘 진도
};

export const pulseKeys = { classes: (ids: string[], day: string) => ["dashboard", "pulse", day, ...ids] as const };

async function fetchPulse(ids: string[], day: string): Promise<Record<string, ClassPulse>> {
  const [enr, att, due, tests, les] = await Promise.all([
    supabase.from("enrollments").select("class_id,student_id").in("class_id", ids),
    supabase.from("attendance").select("class_id,status").in("class_id", ids).eq("date", day),
    supabase.from("lesson_items").select("id,class_id,homework").in("class_id", ids).eq("homework_due", day).not("homework", "is", null),
    supabase.from("word_tests").select("id,class_id,date,max_score,pass_score").in("class_id", ids).lte("date", day).gte("date", addDays(day, -7)).order("date", { ascending: false }),
    supabase.from("lesson_items").select("class_id,course,progress,homework").in("class_id", ids).eq("date", day).order("id"),
  ]);
  const sids = [...new Set((enr.data ?? []).map((e) => e.student_id))];
  const [hw, wr, rd] = await Promise.all([
    supabase.from("homework_records").select("lesson_item_id,completion").in("lesson_item_id", (due.data ?? []).map((l) => l.id)),
    supabase.from("word_test_results").select("test_id,score,retest_result").in("test_id", (tests.data ?? []).map((t) => t.id)),
    supabase.from("reading_logs").select("student_id,books_total,recorded_on").in("student_id", sids).gte("recorded_on", addDays(day, -14)).order("recorded_on"),
  ]);
  const out: Record<string, ClassPulse> = {};
  for (const id of ids) {
    const members = (enr.data ?? []).filter((e) => e.class_id === id).map((e) => e.student_id);
    const a = (att.data ?? []).filter((x) => x.class_id === id);
    const l = (due.data ?? []).find((x) => x.class_id === id);
    const t = (tests.data ?? []).find((x) => x.class_id === id);
    const tr = (wr.data ?? []).filter((r) => r.test_id === t?.id && r.score != null);
    const cut = t ? t.pass_score ?? (t.max_score != null ? t.max_score - Math.floor(t.max_score * 0.1) : null) : null;
    const ups = members.map((sid) => {
      const rs = (rd.data ?? []).filter((r) => r.student_id === sid);
      const weekAgo = [...rs].reverse().find((r) => r.recorded_on <= addDays(day, -7));
      const last = rs[rs.length - 1];
      return last && weekAgo ? last.books_total - weekAgo.books_total : null;
    }).filter((x): x is number => x != null);
    out[id] = {
      n: members.length, att: a.length, absent: a.filter((x) => x.status === "absent").length,
      hw: l ? { total: members.length, done: (hw.data ?? []).filter((h) => h.lesson_item_id === l.id).length, title: l.homework ?? "" } : null,
      test: t ? { date: t.date, entered: tr.length, retest: cut == null ? 0 : tr.filter((r) => (r.score as number) < cut && r.retest_result !== "pass").length } : null,
      lessons: (les.data ?? []).filter((x) => x.class_id === id),
      readingUp: ups.length ? Math.round((ups.reduce((s, x) => s + x, 0) / ups.length) * 10) / 10 : null,
    };
  }
  return out;
}

export const usePulse = (ids: string[], day = today()) =>
  useQuery({ queryKey: pulseKeys.classes(ids, day), queryFn: () => fetchPulse(ids, day), enabled: ids.length > 0 });
