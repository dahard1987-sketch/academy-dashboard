import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@core";
import type { CreditEvent, CreditReason } from "@/lib/data";

/** 지급 한 번. created_at을 처음에 정해 두고 다시 시도할 때 이미 들어갔는지 대조한다 */
export type Grant = { ids: string[]; points: number; reason_id: number | null; note: string; created_at: string; unsure?: boolean };
export type GrantResult = { ok: true } | { ok: false; error: string; unsure: boolean; stop?: boolean };

export const creditKeys = { events: (classId: string) => ["class", classId, "credits"] as const, reasons: (classId: string) => ["class", classId, "credit-reasons"] as const };

const PAGE = 1000; // 서버가 한 번에 주는 최대 행 수. 넘으면 나눠 받아야 합계가 맞다
async function fetchEvents(ids: string[]) {
  const out: CreditEvent[] = [];
  for (;;) {
    const { data, error } = await supabase.from("credit_events").select("*").in("student_id", ids)
      .order("created_at", { ascending: false }).order("id", { ascending: false }).range(out.length, out.length + PAGE - 1);
    if (error) throw new Error(error.message);
    out.push(...(data as CreditEvent[]));
    if (data.length < PAGE) return out;
  }
}

/** 반 학생들의 크레딧 내역과 잔액 */
export function useClassCredits(classId: string, ids: string[]) {
  const q = useQuery({ queryKey: [...creditKeys.events(classId), ...ids], queryFn: () => fetchEvents(ids), enabled: ids.length > 0 });
  const total = new Map<string, number>();
  for (const e of q.data ?? []) total.set(e.student_id, (total.get(e.student_id) ?? 0) + e.points);
  return { ...q, total: (id: string) => total.get(id) ?? 0 };
}

export const SAME_REASON = "같은 사유가 있습니다";
export function useReasons(classId: string) {
  const q = useQuery({
    queryKey: creditKeys.reasons(classId),
    queryFn: async () => {
      const { data, error } = await supabase.from("credit_reasons").select("*").or(`class_id.is.null,class_id.eq.${classId}`).order("points", { ascending: false });
      if (error) throw new Error(error.message);
      return data as CreditReason[];
    },
  });
  const add = async (name: string, points: number) => {
    if (q.data?.some((r) => !r.hidden && r.name === name && r.points === points)) return SAME_REASON;
    const { error } = await supabase.from("credit_reasons").insert({ class_id: classId, name, points, icon: "sparkles" });
    await q.refetch();
    return error?.message;
  };
  const hide = async (id: number) => {
    const { error } = await supabase.from("credit_reasons").update({ hidden: true }).eq("id", id);
    if (!error) await q.refetch();
    return error?.message;
  };
  return { ...q, add, hide };
}

export function useCreditActions(classId: string, me: string) {
  const qc = useQueryClient();
  const refresh = (ids: string[]) => {
    for (const id of ids) void qc.invalidateQueries({ queryKey: ["student", id] });
    return qc.invalidateQueries({ queryKey: creditKeys.events(classId) });
  };

  /**
   * 이 지급이 서버에 들어간 상태. 전부 = "all", 없음 = "none", 일부나 다른 내용 = "mixed".
   * 연결이 끊기면 브라우저가 같은 요청을 스스로 다시 보내 두 번 들어가기도 한다. 그때 남는 행은 여기서 지운다
   */
  const landed = async (g: Grant) => {
    const { data, error } = await supabase.from("credit_events").select("id,student_id,points,reason_id,note").eq("created_by", me).eq("class_id", classId).eq("created_at", g.created_at).order("id");
    if (error) throw new Error(error.message);
    if (!data.length) return "none";
    const match = data.filter((e) => g.ids.includes(e.student_id) && e.points === g.points && e.reason_id === g.reason_id && e.note === g.note);
    const first = new Map(match.map((e) => [e.student_id, e.id] as const).reverse());
    if (match.length !== data.length || first.size !== g.ids.length) return "mixed";
    const extra = match.filter((e) => first.get(e.student_id) !== e.id).map((e) => e.id);
    if (extra.length) {
      const r = await supabase.from("credit_events").delete().in("id", extra);
      if (r.error) throw new Error(r.error.message);
    }
    return "all";
  };

  const give = async (g: Grant): Promise<GrantResult> => {
    if (g.unsure) {
      const state = await landed(g).catch((e: Error) => e);
      if (state instanceof Error) return { ok: false, error: state.message, unsure: true };
      if (state !== "none") void refresh(g.ids);
      if (state === "all") return { ok: true };
      if (state === "mixed") return { ok: false, error: "일부만 저장됨, 내역 확인 필요", unsure: true, stop: true };
    }
    const { ids, points, reason_id, note, created_at } = g;
    const { error } = await supabase.from("credit_events").insert(ids.map((student_id) => ({ student_id, class_id: classId, reason_id, points, note, created_by: me, created_at })));
    // 오류 코드가 없으면 응답을 못 받은 것이라 저장됐을 수도 있다
    if (error) return { ok: false, error: error.message, unsure: !error.code };
    const state = await landed(g).catch((e: Error) => e);
    void refresh(ids);
    // 중복이 없다고 확인될 때까지 끝난 것으로 보지 않는다. 다시 시도하면 대조부터 한다
    return state === "all" ? { ok: true } : { ok: false, error: state instanceof Error ? state.message : "일부만 저장됨, 내역 확인 필요", unsure: true, stop: state === "mixed" };
  };

  const undo = async (e: CreditEvent) => {
    const { error } = await supabase.from("credit_events").delete().eq("id", e.id);
    if (error) return error.message;
    await refresh([e.student_id]);
  };
  /** 다시 시도하지 않고 닫을 때. 들어간 게 있으면 중복만 지우고 내역을 새로 읽는다 */
  const giveUp = async (g: Grant) => { if (g.unsure) await landed(g).catch(() => undefined); await refresh(g.ids); };
  return { give, giveUp, undo };
}
