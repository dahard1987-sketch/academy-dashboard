import { useMutation, useQueries, useQuery } from "@tanstack/react-query";
import { must, queryClient, supabase } from "@core";
import type { Month, Report } from "./model";

/** 학생과 학부모에게 공개한 상태(직원). stale은 공개한 뒤 자료가 바뀐 것 */
export type Open = "open" | "stale";
export const keyOf = (m: Month, student: string) => `${m.classId}|${m.month}|${student}`;

/** 반과 달마다 공개한 학생. 열쇠는 keyOf */
export const useOpened = (months: Month[]) => useQueries({
  queries: months.map((m) => ({
    queryKey: ["report", "opened", m.classId, m.month],
    queryFn: async () => must<{ student_id: string; stale: boolean }[]>(await supabase.rpc("report_states", { p_class: m.classId, p_month: `${m.month}-01` }) as never)
      .map((x): [string, Open] => [keyOf(m, x.student_id), x.stale ? "stale" : "open"]),
  })),
  combine: (all) => new Map(all.flatMap((q) => q.data ?? [])),
});

/** 고른 성적표를 공개하거나 거둔다 */
export const usePublish = () => useMutation({
  mutationFn: async ({ keys, open }: { keys: string[]; open: boolean }) => {
    const groups = new Map<string, string[]>();
    for (const k of keys) { const [c, m, s] = k.split("|"); groups.set(`${c}|${m}`, [...(groups.get(`${c}|${m}`) ?? []), s]); }
    for (const [g, students] of groups) {
      const [c, m] = g.split("|");
      must(await supabase.rpc("publish_reports", { p_class: c, p_month: `${m}-01`, p_students: students, p_open: open }) as never);
    }
  },
  onSettled: () => queryClient.invalidateQueries({ queryKey: ["report", "opened"] }),
});

export type Card = { student_id: string; class_id: string; month: string; published_at: string; body: Report };
type CardRow = Omit<Card, "body"> & { classes: { name: string } | null };
/** 공개된 성적표 목록(학생 본인, 학부모의 자녀). 무엇이 보이는지는 DB 정책이 정한다. user는 로그인한 사람: 다른 계정의 조회 결과와 섞이지 않게 */
export const useCardList = (user: string, student: string) => useQuery({
  queryKey: ["report-cards", user, "list", student],
  queryFn: async () => must<CardRow[]>(await supabase.from("report_cards").select("student_id,class_id,month,published_at,classes(name)").eq("student_id", student).order("month", { ascending: false }).order("class_id") as never),
});
export const useCards = (user: string) => useQuery({
  queryKey: ["report-cards", user, "full"], gcTime: 0, refetchOnWindowFocus: "always",
  queryFn: async () => must<Card[]>(await supabase.from("report_cards").select("student_id,class_id,month,published_at,body").order("month", { ascending: false }).order("class_id") as never),
});
