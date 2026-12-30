import { useMutation, useQueries, useQuery } from "@tanstack/react-query";
import { must, queryClient, supabase } from "@core";
import type { Month, Report } from "./model";

/** 학생과 학부모에게 공개한 상태(직원). stale은 공개한 뒤 자료가 바뀐 것 */
export type Open = { m: Month; student: string; name: string; stale: boolean };
export const keyOf = (m: Month, student: string) => `${m.classId}|${m.month}|${student}`;

/** 반과 달마다 공개한 학생. 열쇠는 keyOf */
export const useOpened = (months: Month[]) => useQueries({
  queries: months.map((m) => ({
    queryKey: ["report", "opened", m.classId, m.month],
    queryFn: async () => must<{ student_id: string; name: string; stale: boolean }[]>(await supabase.rpc("report_states", { p_class: m.classId, p_month: `${m.month}-01` }) as never)
      .map((x): [string, Open] => [keyOf(m, x.student_id), { m, student: x.student_id, name: x.name, stale: x.stale }]),
  })),
  combine: (all) => new Map(all.flatMap((q) => q.data ?? [])),
});

/** 고른 성적표를 공개하거나 거둔다. 빠진 수(채점이 덜 된 학생)를 돌려준다 */
export const usePublish = () => useMutation({
  mutationFn: async ({ keys, open }: { keys: string[]; open: boolean }) => {
    const groups = new Map<string, string[]>();
    for (const k of keys) { const [c, m, s] = k.split("|"); groups.set(`${c}|${m}`, [...(groups.get(`${c}|${m}`) ?? []), s]); }
    let left = keys.length;
    for (const [g, students] of groups) {
      const [c, m] = g.split("|");
      left -= must<number>(await supabase.rpc("publish_reports", { p_class: c, p_month: `${m}-01`, p_students: students, p_open: open }) as never);
    }
    return open ? left : 0;
  },
  onSettled: () => queryClient.invalidateQueries({ queryKey: ["report", "opened"] }),
});

export type CardRow = { student_id: string; class_id: string; month: string; classes: { name: string } | null; students: { name_ko: string } | null };
/** 공개된 성적표 목록(학생 본인, 학부모의 자녀). 무엇이 보이는지는 DB 정책이 정한다. user는 로그인한 사람: 다른 계정의 조회 결과와 섞이지 않게 */
export const useCardList = (user: string, student?: string) => useQuery({
  queryKey: ["report-cards", user, "list", student ?? ""], refetchOnWindowFocus: "always",
  queryFn: async () => {
    const q = supabase.from("report_cards").select("student_id,class_id,month,classes(name),students(name_ko)").order("month", { ascending: false }).order("class_id");
    return must<CardRow[]>(await (student ? q.eq("student_id", student) : q) as never);
  },
});
/** 고른 한 장만 받는다. 닫으면 남기지 않는다 */
export const useCard = (user: string, c?: CardRow) => useQuery({
  queryKey: ["report-cards", user, "one", c?.student_id, c?.class_id, c?.month], enabled: !!c, gcTime: 0, refetchOnWindowFocus: "always",
  queryFn: async () => must<{ body: Report } | null>(await supabase.from("report_cards").select("body").eq("student_id", c!.student_id).eq("class_id", c!.class_id).eq("month", c!.month).maybeSingle() as never),
});
