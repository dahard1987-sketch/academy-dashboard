import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@core";
import type { WordResult, WordTest } from "@/lib/data";

export const wordKeys = { class: (id: string) => ["class", id, "words"] as const };
export type WordsData = { tests: WordTest[]; results: WordResult[] };

async function fetchWords(classId: string): Promise<WordsData> {
  const t = await supabase.from("word_tests").select("*").eq("class_id", classId).order("date");
  if (t.error) throw new Error(t.error.message);
  const ids = (t.data ?? []).map((x) => x.id);
  const r = ids.length ? await supabase.from("word_test_results").select("*").in("test_id", ids) : { data: [], error: null };
  if (r.error) throw new Error(r.error.message);
  return { tests: t.data as WordTest[], results: (r.data ?? []) as WordResult[] };
}

export function useWords(classId: string) {
  const qc = useQueryClient();
  const key = wordKeys.class(classId);
  const q = useQuery({ queryKey: key, queryFn: () => fetchWords(classId) });
  const patch = (fn: (d: WordsData) => WordsData) => qc.setQueryData<WordsData>(key, (d) => (d ? fn(d) : d));

  const saveResult = async (test_id: number, student_id: string, p: Partial<WordResult>) => {
    patch((d) => {
      const cur = d.results.find((r) => r.test_id === test_id && r.student_id === student_id)
        ?? { test_id, student_id, score: null, retest_result: null, retest_score: null };
      return { ...d, results: [...d.results.filter((r) => r !== cur), { ...cur, ...p }] };
    });
    await supabase.from("word_test_results").upsert({ test_id, student_id, ...p, updated_at: new Date().toISOString() });
  };
  const saveTest = async (id: number, p: Partial<Pick<WordTest, "max_score" | "pass_score" | "range" | "date">>) => {
    patch((d) => ({ ...d, tests: d.tests.map((x) => (x.id === id ? { ...x, ...p } : x)) }));
    const { error } = await supabase.from("word_tests").update(p).eq("id", id);
    if (error) { void q.refetch(); return error.code === "23505" ? "그 날짜에 이미 시험이 있습니다" : error.message; }
  };
  const addTest = async (date: string, range: string, max: number | null) => {
    const { error } = await supabase.from("word_tests").insert({ class_id: classId, date, range: range || null, max_score: max });
    if (error) return error.code === "23505" ? "그 날짜에 이미 시험이 있습니다" : error.message;
    await q.refetch();
  };
  const removeTest = async (id: number) => { await supabase.from("word_tests").delete().eq("id", id); await q.refetch(); };
  return { ...q, saveResult, saveTest, addTest, removeTest };
}
