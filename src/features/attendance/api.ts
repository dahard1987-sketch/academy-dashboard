import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { draftKeys, dropDraft, fetchAll, getDraft, holdDraft, supabase, useDrafts } from "@core";
import type { Attendance } from "@/lib/data";

type Named = { id: string; name_ko: string; name_en: string | null };
export type Status = Attendance["status"];
export type Row = Attendance & { updated_at: string; students: Named | null };
/** base = 고치기 시작할 때 본 서버 행의 updated_at. 서버 행이 없었으면 null */
type Edit = { status: Status; reason: string; base: string | null };

export const attendanceKeys = { day: (classId: string, date: string) => ["class", classId, "attendance", date] as const };
const same = (r: Row | undefined, e: Edit) => !!r && r.status === e.status && (r.reason ?? "") === e.reason.trim();

async function fetchDay(classId: string, date: string) {
  const { data, error } = await supabase.from("attendance").select("*, students(id,name_ko,name_en)").eq("class_id", classId).eq("date", date);
  if (error) throw new Error(error.message);
  return data as Row[];
}

export function useAttendanceDay(classId: string, date: string, me: string) {
  const qc = useQueryClient();
  const key = attendanceKeys.day(classId, date);
  const q = useQuery({ queryKey: key, queryFn: () => fetchDay(classId, date), enabled: !!date });
  const [saving, setSaving] = useState(false);
  const draft = useDrafts();
  const prefix = `att|${classId}|`, dayPrefix = `${prefix}${date}|`;
  const rowOf = (sid: string) => q.data?.find((r) => r.student_id === sid);

  /** 화면에 보일 값. conflict = 내가 고치는 사이 서버 값이 바뀌었을 때의 서버 값 */
  const cell = (sid: string) => {
    const r = rowOf(sid), d = draft<Edit>(dayPrefix + sid);
    return {
      status: d?.patch.status ?? r?.status, reason: d?.patch.reason ?? r?.reason ?? "", error: d?.error, dirty: !!d,
      conflict: d && !d.saving && r && r.updated_at !== d.patch.base && !same(r, d.patch) ? r : undefined,
    };
  };
  const edit = (sid: string, change: { status: Status; reason: string }) => {
    const r = rowOf(sid), k = dayPrefix + sid, d = getDraft<Edit>(k);
    const next = { ...change, base: d ? d.patch.base : r?.updated_at ?? null };
    if (!d?.saving && same(r, next)) dropDraft(k); else holdDraft(k, next);
  };

  /** 고친 학생만 보낸다. 그사이 다른 곳에서 바뀐 행은 덮지 않고 conflict로 남긴다 */
  const save = async (only?: string) => {
    if (saving) return;
    setSaving(true);
    const sent = (only ? [dayPrefix + only] : draftKeys(dayPrefix)).flatMap((k) => {
      const sid = k.slice(dayPrefix.length), d = getDraft<Edit>(k);
      if (!d) return [];
      // 한 줄만 다시 저장할 때는 화면에 보인 서버 값을 기준으로 덮는다
      const patch = only ? { ...d.patch, base: rowOf(sid)?.updated_at ?? null } : d.patch;
      holdDraft(k, patch, { saving: true });
      return [{ k, sid, patch }];
    });
    const now = new Date().toISOString();
    const value = (p: Edit) => ({ status: p.status, reason: p.reason.trim() || null, recorded_by: me, updated_at: now });
    const fresh = sent.filter((x) => !x.patch.base), old = sent.filter((x) => x.patch.base);
    const errors = new Map<string, string>();
    await Promise.all([
      (async () => {
        if (!fresh.length) return;
        const { error } = await supabase.from("attendance").upsert(fresh.map((x) => ({ class_id: classId, date, student_id: x.sid, ...value(x.patch) })), { onConflict: "class_id,date,student_id", ignoreDuplicates: true });
        if (error) fresh.forEach((x) => errors.set(x.sid, error.message));
      })(),
      ...old.map(async (x) => {
        const { error } = await supabase.from("attendance").update(value(x.patch)).eq("class_id", classId).eq("date", date).eq("student_id", x.sid).eq("updated_at", x.patch.base!);
        if (error) errors.set(x.sid, error.message);
      }),
    ]);
    // 반영됐는지는 서버 값으로 판단한다. 응답만 잃은 저장도 여기서 완료가 된다
    const rows = await fetchDay(classId, date).catch(() => undefined);
    if (rows) { await qc.cancelQueries({ queryKey: key }); qc.setQueryData(key, rows); }
    for (const { k, sid, patch } of sent) {
      const cur = getDraft<Edit>(k);
      if (!cur?.saving) continue; // 로그아웃으로 버려졌거나 그 뒤에 새로 만든 초안
      const r = rows?.find((x) => x.student_id === sid), ok = same(r, patch);
      if (ok && cur.patch === patch) dropDraft(k);
      // 저장 중에 또 고쳤으면 방금 저장된 행을 새 기준으로 삼는다
      else holdDraft(k, ok && r ? { ...cur.patch, base: r.updated_at } : cur.patch, { saving: false, error: ok || (r && r.updated_at !== patch.base) ? undefined : errors.get(sid) ?? "저장되지 않음" });
      if (ok) void qc.invalidateQueries({ queryKey: ["student", sid] });
    }
    // 원장 홈 출결 미완료와 출석률(옛 useQuery)
    void qc.invalidateQueries({ queryKey: ["legacy"] });
    setSaving(false);
  };
  const unsaved = draftKeys(prefix).map((k) => k.slice(prefix.length).split("|")[0]);
  return { ...q, cell, edit, save, saving, unsaved: [...new Set(unsaved)], dirty: unsaved.filter((d) => d === date).length };
}

/** since부터 until까지(1000행 넘어도 전부) */
export const listAttendanceSince = async (since: string, until: string): Promise<{ data: Attendance[] | null; error: { message: string } | null }> => {
  try {
    return { data: await fetchAll<Attendance>((a, b) => supabase.from("attendance").select("*").gte("date", since).lte("date", until)
      .order("date").order("class_id").order("student_id").range(a, b)), error: null };
  } catch (e) { return { data: null, error: { message: (e as Error).message } }; }
};
