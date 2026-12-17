"use client";
import { useMemo, useState } from "react";
import clsx from "clsx";
import { Plus, Trash2 } from "lucide-react";
import { addDays, getDraft, mdLabel, today } from "@core";
import { StudentLink } from "@entities/student";
import { LoadError, SaveFailed } from "@ui";
import { Skeleton } from "@/components/common";
import { Button, Input, Select } from "@/components/ui";
import type { ClassRow } from "@/lib/data";
import { useClassHomework, type HwStudent } from "./api";
import { describe, homeworkDays, type HwRule } from "./occurrences";
import { RuleForm, ruleKey } from "./RuleForm";

/** 반 숙제 규칙과 날짜별 체크. date는 링크나 날짜 칸에서 고른 날 */
export function ClassHomework({ cls, students, date: asked, onDate }: {
  cls: ClassRow; students: HwStudent[]; date?: string; onDate: (d: string) => void;
}) {
  const t = today();
  // 기본은 4주 전부터 2주 뒤까지. 그 밖의 날을 고르면 그날을 기준으로 다시 읽는다
  const base = asked && (asked < addDays(t, -28) || asked > addDays(t, 14)) ? asked : t;
  const from = addDays(base, -28), to = addDays(base, 14);
  const x = useClassHomework(cls.id, from, to);
  const [adding, setAdding] = useState(() => !!getDraft(ruleKey(cls.id)));
  const [failed, setFailed] = useState<{ id: number; error: string }>();
  const byDate = useMemo(() => (x.data ? homeworkDays(x.data.rules, x.data.checks, from, to, { ...x.data, days: new Map([[cls.id, cls.days]]) }) : new Map<string, HwRule[]>()),
    [x.data, from, to, cls.id, cls.days]);
  if (x.isPending) return <div className="p-6"><Skeleton rows={5} /></div>;
  if (!x.data) return <LoadError onRetry={() => void x.refetch()} />;

  const known = [...byDate.keys()].sort();
  const date = asked ?? [...known].reverse().find((d) => d <= t) ?? known[0];
  const dates = [...new Set([...known, ...(date ? [date] : [])])].sort().reverse();
  const due = date ? byDate.get(date) ?? [] : [];
  // 그날 체크가 있는, 지금은 이 반이 아닌 학생도 보인다
  const past = new Map(x.data.checks.flatMap((c) => (c.date === date && c.students && !students.some((s) => s.id === c.student_id) ? [[c.student_id, c.students] as const] : [])));
  const remove = async (r: HwRule) => {
    setFailed(undefined);
    const n = await x.countChecks(r.id).catch((e: Error) => e);
    if (n instanceof Error) return setFailed({ id: r.id, error: n.message });
    if (!confirm(`'${r.title}' 숙제 삭제${n ? `\n체크 기록 ${n}개도 함께 삭제됩니다` : ""}`)) return;
    const error = await x.remove(r.id);
    if (error) setFailed({ id: r.id, error });
  };

  return (
    <div className="grid gap-0 xl:grid-cols-[360px_minmax(0,1fr)] xl:divide-x">
      <section>
        <header className="flex items-center justify-between border-b px-4 py-2 sm:px-6">
          <h2 className="text-sm text-foreground">반 숙제</h2>
          <Button onClick={() => setAdding(true)} disabled={adding}><Plus />추가</Button>
        </header>
        {adding && <RuleForm classId={cls.id} courses={[...new Set(x.data.slots.flatMap((s) => s.courses?.name ?? []))]} holidays={x.data.holidays} add={x.add} onClose={() => setAdding(false)} />}
        <ul className="divide-y">
          {x.data.rules.map((r) => (
            <li key={r.id} className="flex items-start gap-3 px-4 py-3 sm:px-6">
              <div className="min-w-0 flex-1">
                <p className="text-sm text-foreground">{r.title}</p>
                <p className="mt-0.5 text-xs text-foreground-lighter">{describe(r)}{r.kind !== "dates" && `, ${mdLabel(r.start_date)}부터${r.end_date ? ` ${mdLabel(r.end_date)}까지` : ""}`}</p>
                {failed?.id === r.id && <p role="alert" title={failed.error} className="text-xs text-destructive-600">삭제 안 됨</p>}
              </div>
              <button onClick={() => void remove(r)} aria-label={`${r.title} 삭제`} className="text-foreground-muted hover:text-destructive-600"><Trash2 size={14} /></button>
            </li>
          ))}
          {!x.data.rules.length && !adding && <li className="px-6 py-8 text-center text-sm text-foreground-lighter">반 숙제 없음</li>}
        </ul>
      </section>

      <section>
        <header className="flex flex-wrap items-center gap-2 border-b px-4 py-2 sm:px-6">
          <h2 className="text-sm text-foreground">체크</h2>
          {date && (
            <Select aria-label="숙제 날짜" value={date} onChange={(e) => onDate(e.target.value)} className="h-[26px] w-40 text-xs">
              {dates.map((d) => <option key={d} value={d}>{mdLabel(d)}{d === t ? ", 오늘" : ""}</option>)}
            </Select>
          )}
          <Input type="date" aria-label="다른 날짜" value={date ?? ""} onChange={(e) => e.target.value && onDate(e.target.value)} className="h-[26px] w-36 text-xs" />
        </header>
        {!date || !due.length ? <p className="px-6 py-8 text-center text-sm text-foreground-lighter">체크할 반 숙제 없음</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-foreground-lighter">
                <th className="h-9 border-b px-4 font-normal sm:px-6">학생</th>
                {due.map((r) => <th key={r.id} className="h-9 border-b px-2 text-center font-normal">{r.title}</th>)}
              </tr></thead>
              <tbody>
                {[...students, ...past.values()].map((s) => (
                  <tr key={s.id} className="hover:bg-surface-75">
                    <td className="whitespace-nowrap border-b px-4 py-2 text-foreground sm:px-6"><StudentLink s={s} /></td>
                    {due.map((r) => {
                      const { done, error } = x.cell(r.id, date, s.id);
                      return (
                        <td key={r.id} className="border-b px-2 py-1.5 text-center">
                          <button onClick={() => x.check(r.id, date, s.id, { done: !done })} aria-label={`${s.name_ko} ${r.title}`} aria-pressed={!!done}
                            className={clsx("h-7 w-9 rounded-md border text-sm", done == null ? "border-border-strong text-foreground-muted" : done ? "border-success-500 bg-success/15 text-success-600" : "border-destructive-500 bg-destructive/10 text-destructive-600")}>
                            {done == null ? "-" : done ? "O" : "X"}
                          </button>
                          {error && <SaveFailed error={error} onRetry={() => x.check(r.id, date, s.id, {})} label={`${s.name_ko} ${r.title}`} />}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
