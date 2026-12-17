"use client";
import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { dropDraft, mdLabel, today } from "@core";
import { LoadError, SaveFailed } from "@ui";
import { Badge, Input } from "@/components/ui";
import { useExamPeriods } from "./api";

/** 내신 대비 기간. 진행 중이거나 다가올 기간, 없으면 마지막 기간을 고친다 */
export function ExamPeriodControl({ classId }: { classId: string }) {
  const x = useExamPeriods(classId);
  const t = today();
  const p = x.data?.find((e) => e.end_date >= t) ?? x.data?.[x.data.length - 1];
  const start = x.draft?.patch.start ?? p?.start_date ?? "", end = x.draft?.patch.end ?? p?.end_date ?? "";
  const [s, setS] = useState(start);
  const [e, setE] = useState(end);
  const [err, setErr] = useState<string>();
  useEffect(() => { setS(start); setE(end); }, [start, end]);

  if (x.isPending) return null;
  if (!x.data) return <LoadError onRetry={() => void x.refetch()} />;
  const wrong = !!s && !!e && e < s;
  const blur = () => { if (s && e && !wrong && (s !== start || e !== end)) x.save({ start: s, end: e, id: p?.id }); };
  const remove = async () => {
    if (!p || !confirm(`내신 대비 기간 ${mdLabel(p.start_date)}부터 ${mdLabel(p.end_date)}까지 삭제`)) return;
    const error = await x.remove(p.id);
    setErr(error);
    if (!error) dropDraft(`exam|${classId}`);
  };
  return (
    <span className="flex flex-wrap items-center gap-1.5 text-xs text-foreground-lighter">
      내신 대비
      <Input type="date" aria-label="내신 대비 시작" value={s} invalid={wrong} disabled={x.draft?.saving} onChange={(v) => setS(v.target.value)} onBlur={blur} className="h-[26px] w-36 text-xs" />
      부터
      <Input type="date" aria-label="내신 대비 종료" value={e} invalid={wrong} disabled={x.draft?.saving} onChange={(v) => setE(v.target.value)} onBlur={blur} className="h-[26px] w-36 text-xs" />
      까지
      {p && p.start_date <= t && t <= p.end_date && <Badge tone="brand">진행 중</Badge>}
      {p && <button onClick={() => void remove()} aria-label="내신 대비 기간 삭제" className="text-foreground-muted hover:text-destructive-600"><Trash2 size={14} /></button>}
      {err && <span role="alert" title={err} className="text-destructive-600">삭제 안 됨</span>}
      {x.draft?.error && <span className="w-24"><SaveFailed error={x.draft.error} onRetry={() => x.save({})} label="내신 대비 기간" /></span>}
    </span>
  );
}
