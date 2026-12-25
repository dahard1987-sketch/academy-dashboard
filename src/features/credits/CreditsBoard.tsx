"use client";
import { useState } from "react";
import clsx from "clsx";
import { CheckSquare, Undo2, Users } from "lucide-react";
import { kstDate, mdLabel } from "@core";
import { StudentLink, creditLabel } from "@entities/student";
import { LoadError } from "@ui";
import { Skeleton } from "@/components/common";
import { Button, EmptyState } from "@/components/ui";
import type { CreditEvent } from "@/lib/data";
import { useClassCredits, useCreditActions, useReasons } from "./api";
import { GivePanel } from "./GivePanel";

type Student = { id: string; name_ko: string };
const AVATAR = ["bg-subject-eng/20 text-subject-eng", "bg-subject-math/20 text-subject-math", "bg-subject-kor/20 text-subject-kor", "bg-subject-sci/20 text-subject-sci", "bg-brand/20 text-brand-600"];
export const signed = (n: number) => `${n > 0 ? "+" : ""}${n}`;

export function CreditsBoard({ classId, students, me }: { classId: string; students: Student[]; me: string }) {
  const events = useClassCredits(classId, students.map((s) => s.id));
  const reasons = useReasons(classId);
  const act = useCreditActions(classId, me);
  const [multi, setMulti] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [target, setTarget] = useState<string[] | null>(null);
  const [toast, setToast] = useState<string>();
  const [undoing, setUndoing] = useState<Record<number, string | null>>({}); // null = 지우는 중, 문자열 = 실패

  const studentOf = (id: string) => students.find((s) => s.id === id);
  const nameOf = (ids: string[]) => (ids.length === students.length && ids.length > 1 ? "반 전체" : ids.length > 3 ? `${ids.length}명` : ids.map((id) => studentOf(id)?.name_ko ?? id).join(", "));
  const label = (e: CreditEvent) => creditLabel(reasons.data?.find((r) => r.id === e.reason_id)?.name, e.note);
  const onCard = (id: string) => {
    if (multi) setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
    else setTarget([id]);
  };
  const given = (ids: string[], points: number) => {
    setTarget(null); setPicked([]); setMulti(false);
    setToast(`${nameOf(ids)} ${signed(points)}`); setTimeout(() => setToast(undefined), 2500);
  };
  const undo = async (e: CreditEvent) => {
    if (!confirm(`${nameOf([e.student_id])} ${signed(e.points)} (${label(e)}) 내역 삭제`)) return;
    setUndoing((u) => ({ ...u, [e.id]: null }));
    const err = await act.undo(e);
    setUndoing(({ [e.id]: _, ...u }) => (err ? { ...u, [e.id]: err } : u));
  };

  if (!students.length) return <div className="p-6"><EmptyState title="학생 없음" /></div>;
  if (events.isPending) return <div className="p-6"><Skeleton rows={6} /></div>;
  if (!events.data) return <LoadError onRetry={() => void events.refetch()} />;
  return (
    <div className="pb-10">
      <div className="flex flex-wrap items-center gap-2 border-b px-4 py-2 sm:px-6">
        <Button onClick={() => setTarget(students.map((s) => s.id))}><Users />반 전체</Button>
        <Button variant={multi ? "secondary" : "default"} onClick={() => { setMulti(!multi); setPicked([]); }}><CheckSquare />여러 명 선택</Button>
        {multi && <Button variant="primary" disabled={!picked.length} onClick={() => setTarget(picked)}>{picked.length}명에게 주기</Button>}
        {toast && <span role="status" className="ml-auto text-xs text-foreground-light">{toast}</span>}
      </div>
      {events.isError && <LoadError onRetry={() => void events.refetch()} />}

      <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3 sm:p-6 md:grid-cols-4 xl:grid-cols-6">
        {students.map((s, i) => {
          const total = events.total(s.id);
          return (
            <div key={s.id} className={clsx("relative flex flex-col items-center gap-2 rounded-xl border bg-surface-100 px-3 pb-3 pt-4 transition-[transform,box-shadow] hover:-translate-y-0.5 hover:shadow-xs", picked.includes(s.id) && "border-brand ring-2 ring-brand")}>
              <button onClick={() => onCard(s.id)} aria-label={multi ? `${s.name_ko} 선택` : `${s.name_ko} 크레딧 주기`} aria-pressed={multi ? picked.includes(s.id) : undefined} className="absolute inset-0 rounded-xl" />
              <span className={clsx("flex h-14 w-14 items-center justify-center rounded-full text-lg", AVATAR[i % AVATAR.length])}>{s.name_ko.slice(-2)}{/* link-ok */}</span>
              <span className="max-w-full truncate text-sm text-foreground"><StudentLink s={s} className="relative" /></span>
              <span className={clsx("tabular rounded-full px-2.5 py-0.5 text-sm", total < 0 ? "bg-destructive/10 text-destructive-600" : "bg-success/15 text-success-600")}>{total}</span>
            </div>
          );
        })}
      </div>

      <section className="px-4 sm:px-6">
        <h3 className="mb-2 text-sm text-foreground">최근 내역</h3>
        <ul className="divide-y rounded-md border">
          {events.data.slice(0, 15).map((e) => {
            const s = studentOf(e.student_id), err = undoing[e.id];
            return (
              <li key={e.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                <span className={clsx("tabular w-10 text-right", e.points < 0 ? "text-destructive-600" : "text-success-600")}>{signed(e.points)}</span>
                <span className="text-foreground">{s && <StudentLink s={s} />}</span>
                <span className="min-w-0 flex-1 truncate text-foreground-lighter">{label(e)}</span>
                <span className="tabular text-xs text-foreground-muted">{mdLabel(kstDate(e.created_at))}</span>
                {err && <span className="text-xs text-destructive-600" role="alert" title={err}>삭제 안 됨</span>}
                <button onClick={() => void undo(e)} disabled={err === null} className="rounded p-1 text-foreground-lighter hover:bg-surface-300 disabled:opacity-40" aria-label={`${s?.name_ko ?? ""} ${signed(e.points)} 되돌리기`}><Undo2 size={14} /></button>
              </li>
            );
          })}
          {!events.data.length && <li className="px-3 py-6 text-center text-sm text-foreground-lighter">내역 없음</li>}
        </ul>
      </section>

      {target && <GivePanel ids={target} title={nameOf(target)} reasons={reasons} give={act.give} onGiven={given} onClose={(g) => { setTarget(null); if (g) void act.giveUp(g); }} />}
    </div>
  );
}
