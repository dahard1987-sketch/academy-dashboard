import { useQuery, useQueryClient } from "@tanstack/react-query";
import { addDays, fetchAll, insertOnce, startOfWeek, supabase, type InsertResult, type Sent } from "@core";
import type { ReadingLog } from "@/lib/data";

type Log = Pick<ReadingLog, "books_total" | "recorded_on">;

/** 최근 누적과 이번 주 증가. 월요일 전 기록이 없으면 증가는 알 수 없다(null). logs는 오래된 것부터 */
export function readingStat<T extends Log>(logs: T[], t: string): { last?: T; up: number | null } {
  const last = logs[logs.length - 1];
  const before = logs.filter((l) => l.recorded_on < startOfWeek(t)).pop();
  return { last, up: last && before ? last.books_total - before.books_total : null };
}

/** 학생들의 독서 기록. 오래된 것부터 */
export const fetchReading = (ids: string[], since = "2000-01-01") => fetchAll<ReadingLog>((a, b) => supabase.from("reading_logs").select("*").in("student_id", ids).gte("recorded_on", since)
  .order("recorded_on").order("created_at").order("id").range(a, b));

/** 학생마다 최근 누적과 이번 주 증가. 두 달 안에 월요일 전 기록이 없는 학생만 처음부터 다시 읽는다 */
export async function fetchReadingStats(ids: string[], t: string) {
  const recent = ids.length ? await fetchReading(ids, addDays(t, -60)) : [];
  const missing = new Set(ids.filter((id) => !recent.some((l) => l.student_id === id && l.recorded_on < startOfWeek(t))));
  const logs = [...recent.filter((l) => !missing.has(l.student_id)), ...(missing.size ? await fetchReading([...missing]) : [])];
  return new Map(ids.map((id) => [id, readingStat(logs.filter((l) => l.student_id === id), t)]));
}

export function useReadingLogs(ids: string[], me: string) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["reading", ...ids], queryFn: () => fetchReading(ids), enabled: ids.length > 0 });
  const add = async (student_id: string, books_total: number, recorded_on: string, sent?: Sent): Promise<InsertResult> => {
    const r = await insertOnce([{ student_id, books_total, recorded_on, recorded_by: me }], sent, {
      find: (at) => supabase.from("reading_logs").select("*").eq("student_id", student_id).eq("recorded_by", me).eq("created_at", at),
      insert: (rows, at) => supabase.from("reading_logs").insert(rows.map((x) => ({ ...x, created_at: at })) as never),
      remove: (extra) => supabase.from("reading_logs").delete().in("id", extra),
      used: () => false,
    });
    await q.refetch();
    void qc.invalidateQueries({ queryKey: ["student", student_id] });
    void qc.invalidateQueries({ queryKey: ["dashboard"] });
    return r;
  };
  return { ...q, add };
}
