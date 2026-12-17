"use client";
import { useQueryClient } from "@tanstack/react-query";
import { saveDraft, useDrafts } from "@core";
import { StudentLink, setStudentStatus } from "@entities/student";
import { useClassCredits } from "@features/credits";
import { SaveFailed } from "@ui";
import { Badge, EmptyState, Select } from "@/components/ui";
import { STATUS_LABEL, StudentStatus } from "@/lib/data";
import type { TabProps } from "./types";

const TONE: Record<StudentStatus, "default" | "success" | "warning" | "destructive" | "brand"> = {
  active: "default", new: "success", moving: "brand", leaving: "destructive", on_leave: "warning",
};

export function StudentsTab({ cls, students, reload }: TabProps & { reload: () => Promise<void> }) {
  const qc = useQueryClient();
  const credits = useClassCredits(cls.id, students.map((s) => s.id));
  const draft = useDrafts();
  const key = (id: string) => `status|${id}`;
  const setStatus = (id: string, change: { status?: StudentStatus }) => saveDraft(key(id), change, async (p) => {
    const error = p.status && await setStudentStatus(id, p.status);
    if (!error) await reload();
    return error;
  }, () => void qc.invalidateQueries({ queryKey: ["student", id] }));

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
        {students.map((s) => {
          const d = draft<{ status?: StudentStatus }>(key(s.id));
          return (
          <tr key={s.id} className="group">
            <Td className="text-foreground"><StudentLink s={s} />{s.homeroom_class_id && s.homeroom_class_id !== cls.id && <Badge className="ml-2">타 담임반</Badge>}</Td>
            <Td>{s.name_en ?? "-"}</Td>
            <Td>{s.grade ?? "-"}</Td>
            <Td>{s.school ?? "-"}</Td>
            <Td>
              <Select aria-label={`${s.name_ko} 상태`} value={d?.patch.status ?? s.status} disabled={d?.saving}
                onChange={(e) => void setStatus(s.id, { status: e.target.value as StudentStatus })} className="h-[26px] w-28 text-xs">
                {(Object.keys(STATUS_LABEL) as StudentStatus[]).map((k) => <option key={k} value={k}>{STATUS_LABEL[k]}</option>)}
              </Select>
              {s.status !== "active" && <Badge tone={TONE[s.status]} className="ml-2">{STATUS_LABEL[s.status]}</Badge>}
              {d?.error && <SaveFailed error={d.error} onRetry={() => void setStatus(s.id, {})} label={`${s.name_ko} 상태`} />}
            </Td>
            <Td className="tabular text-right">{credits.isPending ? "…" : credits.data ? credits.total(s.id) : <button onClick={() => void credits.refetch()} className="text-xs text-destructive-600 hover:underline">불러오지 못함</button>}</Td>
            <Td className="max-w-[320px] truncate text-foreground-lighter" title={s.note ?? ""}>{s.note ?? ""}</Td>
          </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export function Td({ children, className, title }: { children: React.ReactNode; className?: string; title?: string }) {
  return <td title={title} className={"h-10 whitespace-nowrap border-b border-r bg-background px-3 text-foreground-light last:border-r-0 group-hover:bg-surface-75 " + (className ?? "")}>{children}</td>;
}
