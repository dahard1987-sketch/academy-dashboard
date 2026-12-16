"use client";
import { useState } from "react";
import { StudentLink } from "@entities/student";
import { Badge, EmptyState, Select } from "@/components/ui";
import { supabase } from "@/lib/supabase";
import { STATUS_LABEL, StudentStatus, useQuery } from "@/lib/data";
import type { TabProps } from "./types";

const TONE: Record<StudentStatus, "default" | "success" | "warning" | "destructive" | "brand"> = {
  active: "default", new: "success", moving: "brand", leaving: "destructive", on_leave: "warning",
};

export function StudentsTab({ cls, students, reload }: TabProps & { reload: () => void }) {
  const [saving, setSaving] = useState<string>();
  const credits = useQuery<{ student_id: string; points: number }[]>(
    () => supabase.from("credit_events").select("student_id,points").in("student_id", students.map((s) => s.id)), [students]);
  const total = (id: string) => (credits.data ?? []).filter((c) => c.student_id === id).reduce((a, c) => a + c.points, 0);

  const setStatus = async (id: string, status: StudentStatus) => {
    setSaving(id);
    await supabase.from("students").update({ status }).eq("id", id);
    setSaving(undefined); reload();
  };

  if (students.length === 0) return <div className="p-6"><EmptyState title="학생 없음" /></div>;
  return (
    <table className="w-max min-w-full border-separate border-spacing-0 text-sm">
      <thead className="sticky top-0 z-10">
        <tr className="text-left text-xs text-foreground-lighter">
          {["이름", "영어 이름", "학년", "학교", "상태", "크레딧", "메모"].map((h) => (
            <th key={h} className="h-9 whitespace-nowrap border-b border-r bg-surface-75 px-3 font-normal last:border-r-0">{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {students.map((s) => (
          <tr key={s.id} className="group">
            <Td className="text-foreground"><StudentLink s={s} />{s.homeroom_class_id && s.homeroom_class_id !== cls.id && <Badge className="ml-2">타 담임반</Badge>}</Td>
            <Td>{s.name_en ?? "-"}</Td>
            <Td>{s.grade ?? "-"}</Td>
            <Td>{s.school ?? "-"}</Td>
            <Td>
              <Select aria-label={`${s.name_ko} 상태`} value={s.status} disabled={saving === s.id}
                onChange={(e) => setStatus(s.id, e.target.value as StudentStatus)} className="h-[26px] w-28 text-xs">
                {(Object.keys(STATUS_LABEL) as StudentStatus[]).map((k) => <option key={k} value={k}>{STATUS_LABEL[k]}</option>)}
              </Select>
              {s.status !== "active" && <Badge tone={TONE[s.status]} className="ml-2">{STATUS_LABEL[s.status]}</Badge>}
            </Td>
            <Td className="tabular text-right">{credits.loading ? "…" : total(s.id)}</Td>
            <Td className="max-w-[320px] truncate text-foreground-lighter" title={s.note ?? ""}>{s.note ?? ""}</Td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Td({ children, className, title }: { children: React.ReactNode; className?: string; title?: string }) {
  return <td title={title} className={"h-10 whitespace-nowrap border-b border-r bg-background px-3 text-foreground-light last:border-r-0 group-hover:bg-surface-75 " + (className ?? "")}>{children}</td>;
}
