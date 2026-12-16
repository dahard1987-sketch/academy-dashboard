"use client";
import { useEffect, useState } from "react";
import clsx from "clsx";
import { Button, Input, Select } from "@/components/ui";
import { Skeleton } from "@/components/common";
import { supabase } from "@/lib/supabase";
import { ATT_LABEL, Attendance, DAYS_OF, addDays, mdLabel, today, useQuery, weekdayOf } from "@/lib/data";
import type { TabProps } from "./types";

const ORDER: Attendance["status"][] = ["present", "late", "early_leave", "absent"];
const STYLE: Record<Attendance["status"], string> = {
  present: "bg-success/15 text-success-600 border-success-500",
  late: "bg-warning/15 text-warning-600 border-warning-500",
  early_leave: "bg-brand/10 text-brand-600 border-brand-500",
  absent: "bg-destructive/10 text-destructive-600 border-destructive-500",
};

/** 반 수업일 목록 (오늘 기준 앞뒤 3주) */
function classDates(days: number[]) {
  const t = today(); const out: string[] = [];
  for (let i = -21; i <= 7; i++) { const d = addDays(t, i); if (days.includes(weekdayOf(d))) out.push(d); }
  return out;
}

export function AttendanceTab({ cls, students, me }: TabProps) {
  const dates = classDates(DAYS_OF[cls.days]);
  const def = [...dates].reverse().find((d) => d <= today()) ?? dates[0];
  const [date, setDate] = useState(def);
  const rows = useQuery<Attendance[]>(() => supabase.from("attendance").select("*").eq("class_id", cls.id).eq("date", date).returns<Attendance[]>(), [cls.id, date]);
  const [draft, setDraft] = useState<Record<string, { status: Attendance["status"]; reason: string }>>({});
  const [saved, setSaved] = useState<string>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const m: Record<string, { status: Attendance["status"]; reason: string }> = {};
    for (const r of rows.data ?? []) m[r.student_id] = { status: r.status, reason: r.reason ?? "" };
    setDraft(m);
  }, [rows.data]);
  useEffect(() => setSaved(undefined), [date]);

  const set = (sid: string, status: Attendance["status"]) => setDraft((d) => ({ ...d, [sid]: { status, reason: status === "present" ? "" : d[sid]?.reason ?? "" } }));
  const allPresent = () => setDraft((d) => Object.fromEntries(students.map((s) => [s.id, d[s.id] ?? { status: "present" as const, reason: "" }])));
  const save = async () => {
    setSaving(true);
    const payload = Object.entries(draft).map(([student_id, v]) => ({ class_id: cls.id, date, student_id, status: v.status, reason: v.reason || null, recorded_by: me.user_id, updated_at: new Date().toISOString() }));
    const { error } = await supabase.from("attendance").upsert(payload);
    setSaved(error ? `저장 실패: ${error.message}` : `${mdLabel(date)} 출결 ${payload.length}명 저장`);
    if (!error) await rows.reload();
    setSaving(false);
  };
  const filled = Object.keys(draft).length;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 border-b px-4 py-2 sm:px-6">
        <Select aria-label="날짜" value={date} onChange={(e) => setDate(e.target.value)} className="h-[26px] w-40 text-xs">
          {dates.map((d) => <option key={d} value={d}>{mdLabel(d)}{d === today() ? " · 오늘" : ""}</option>)}
        </Select>
        <Button onClick={allPresent}>빈 칸 모두 출석</Button>
        <span className="tabular text-xs text-foreground-lighter">{filled}/{students.length}</span>
        {saved && <span className="text-xs text-foreground-light">{saved}</span>}
        <Button variant="primary" className="ml-auto" onClick={save} loading={saving} disabled={filled === 0}>저장</Button>
      </div>
      {rows.loading || saving ? <div className="p-6"><Skeleton rows={5} /></div> : (
        <ul className="divide-y">
          {students.map((s) => {
            const v = draft[s.id];
            return (
              <li key={s.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5 sm:px-6">
                <span className="w-36 truncate text-sm text-foreground">{s.name_ko}<span className="ml-1 text-xs text-foreground-lighter">{s.name_en}</span></span>
                <div className="flex gap-1">
                  {ORDER.map((st) => (
                    <button key={st} onClick={() => set(s.id, st)} aria-pressed={v?.status === st}
                      className={clsx("h-[26px] rounded-md border px-2.5 text-xs transition-colors",
                        v?.status === st ? STYLE[st] : "border-border-strong bg-background-button text-foreground-lighter hover:text-foreground")}>
                      {ATT_LABEL[st]}
                    </button>
                  ))}
                </div>
                {v && v.status !== "present" && (
                  <Input aria-label={`${s.name_ko} 사유`} placeholder="사유" value={v.reason} autoFocus={!v.reason}
                    onChange={(e) => setDraft((d) => ({ ...d, [s.id]: { ...v, reason: e.target.value } }))} className="h-[26px] min-w-[180px] flex-1 text-xs" />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
