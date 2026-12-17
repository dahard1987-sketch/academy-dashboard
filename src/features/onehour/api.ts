import { useQuery, useQueryClient } from "@tanstack/react-query";
import { addDays, fetchAll, iso, must, saveDraft, supabase, useDrafts } from "@core";
import type { CalEvent, OnehourCheck } from "@/lib/data";

export const PARTS = [["word", "단어"], ["sentence", "문장"], ["speaking", "말하기"]] as const;
export type Part = (typeof PARTS)[number][0];
type Parts = Partial<Record<Part, boolean>>;

const monthEnd = (d: string) => iso(new Date(Number(d.slice(0, 4)), Number(d.slice(5, 7)), 0));
const monthStart = (d: string) => `${d.slice(0, 7)}-01`;

/** 완료율(%). 기록한 날만 센다. 기록이 없으면 null */
export function onehourRate(rows: Pick<OnehourCheck, Part>[]) {
  if (!rows.length) return null;
  return Math.round((rows.reduce((a, c) => a + PARTS.filter(([p]) => c[p]).length, 0) / (rows.length * PARTS.length)) * 100);
}

/** 반 원아워. 최근 4주가 걸친 달을 통째로 받아 날짜별 체크와 월 완료율에 같이 쓴다 */
export function useOnehour(classId: string, t: string) {
  type Data = { checks: OnehourCheck[]; holidays: Pick<CalEvent, "start_date" | "end_date">[] };
  const from = monthStart(addDays(t, -28)), to = monthEnd(t);
  const qc = useQueryClient();
  const key = ["class", classId, "onehour", from];
  const q = useQuery({
    queryKey: key,
    queryFn: async (): Promise<Data> => {
      const [checks, holidays] = await Promise.all([
        fetchAll<OnehourCheck>((a, b) => supabase.from("onehour_checks").select("*").eq("class_id", classId).gte("date", from).lte("date", to).order("date").order("student_id").range(a, b)),
        supabase.from("calendar_events").select("start_date,end_date").eq("kind", "holiday").lte("start_date", to).gte("end_date", from),
      ]);
      return { checks, holidays: must(holidays) };
    },
  });
  const draft = useDrafts();
  const same = (c: OnehourCheck, date: string, sid: string) => c.date === date && c.student_id === sid;
  /** 기록한 적이 없고 누르지도 않았으면 value가 없다 */
  const cell = (date: string, sid: string, part: Part) => {
    const d = draft<Parts>(`onehour|${classId}|${date}|${sid}|${part}`);
    return { value: d?.patch[part] ?? q.data?.checks.find((c) => same(c, date, sid))?.[part], error: d?.error };
  };
  // 누른 칸만 보낸다. 다른 자리에서 같은 학생의 다른 칸을 눌러도 덮지 않는다
  const save = (date: string, student_id: string, part: Part, p: Parts) => void saveDraft(`onehour|${classId}|${date}|${student_id}|${part}`, p, async (x) =>
    (await supabase.from("onehour_checks").upsert({ class_id: classId, date, student_id, ...x, updated_at: new Date().toISOString() })).error?.message,
  (x) => {
    qc.setQueryData<Data>(key, (d) => {
      if (!d) return d;
      const cur = d.checks.find((c) => same(c, date, student_id)) ?? { class_id: classId, date, student_id, word: false, sentence: false, speaking: false };
      return { ...d, checks: [...d.checks.filter((c) => c !== cur), { ...cur, ...x }] };
    });
    void qc.invalidateQueries({ queryKey: ["student", student_id] });
  });
  const rate = (sid: string, date: string) => onehourRate((q.data?.checks ?? []).filter((c) => c.student_id === sid && c.date.slice(0, 7) === date.slice(0, 7)));
  return { ...q, cell, save, rate };
}

/** 학생 한 명의 이번 달 완료율 */
export const useOnehourRate = (id: string, t: string) => useQuery({
  queryKey: ["student", id, "onehour", t.slice(0, 7)],
  queryFn: async () => onehourRate(must<OnehourCheck[]>(await supabase.from("onehour_checks").select("*").eq("student_id", id).gte("date", monthStart(t)).lte("date", monthEnd(t)))),
});
