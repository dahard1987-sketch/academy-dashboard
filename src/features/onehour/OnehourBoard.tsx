"use client";
import { useState } from "react";
import clsx from "clsx";
import { addDays, draftKeys, mdLabel, today, weekdayOf } from "@core";
import { StudentLink } from "@entities/student";
import { LoadError, SaveFailed } from "@ui";
import { Skeleton } from "@/components/common";
import { Badge, Select } from "@/components/ui";
import { PARTS, useOnehour } from "./api";

export function OnehourBoard({ classId, days, students }: { classId: string; days: number[]; students: { id: string; name_ko: string }[] }) {
  const t = today(), first = addDays(t, -28);
  const x = useOnehour(classId, t);
  const [picked, setPicked] = useState<string>();
  if (x.isPending) return <div className="p-6"><Skeleton /></div>;
  if (!x.data) return <LoadError onRetry={() => void x.refetch()} />;

  const unsaved = new Set(draftKeys(`onehour|${classId}|`).map((k) => k.split("|")[2]));
  const dates = new Set([...unsaved, ...x.data.checks.map((c) => c.date).filter((d) => d >= first && d <= t)]);
  for (let d = first; d <= t; d = addDays(d, 1)) if (days.includes(weekdayOf(d)) && !x.data.holidays.some((e) => e.start_date <= d && d <= e.end_date)) dates.add(d);
  const list = [...dates].sort().reverse();
  const date = picked && dates.has(picked) ? picked : list[0];

  return (
    <section>
      <header className="flex flex-wrap items-center gap-2 border-b px-4 py-2 sm:px-6">
        <h2 className="text-sm text-foreground">원아워</h2>
        {date && (
          <Select aria-label="원아워 날짜" value={date} onChange={(e) => setPicked(e.target.value)} className="h-[26px] w-40 text-xs">
            {list.map((d) => <option key={d} value={d}>{[mdLabel(d), d === t && "오늘", unsaved.has(d) && "미저장"].filter(Boolean).join(", ")}</option>)}
          </Select>
        )}
        {weekdayOf(t) === 5 && <Badge tone="brand">금요일 확인일</Badge>}
      </header>
      {!date ? <p className="px-6 py-8 text-center text-sm text-foreground-lighter">수업일 없음</p> : (
        <table className="w-full text-sm">
          <thead><tr className="text-left text-xs text-foreground-lighter">
            <th className="h-9 border-b px-4 font-normal sm:px-6">학생</th>
            {PARTS.map(([, l]) => <th key={l} className="h-9 border-b px-2 text-center font-normal">{l}</th>)}
            <th className="h-9 border-b px-4 text-right font-normal sm:px-6">{Number(date.slice(5, 7))}월 완료율</th>
          </tr></thead>
          <tbody>
            {students.map((s) => {
              const rate = x.rate(s.id, date);
              return (
                <tr key={s.id} className="hover:bg-surface-75">
                  <td className="border-b px-4 py-2 text-foreground sm:px-6"><StudentLink s={s} /></td>
                  {PARTS.map(([k, l]) => {
                    const { value, error } = x.cell(date, s.id, k);
                    return (
                      <td key={k} className="border-b px-2 py-1.5 text-center">
                        <button onClick={() => x.save(date, s.id, k, { [k]: !value })} aria-label={`${s.name_ko} ${l}`} aria-pressed={!!value}
                          className={clsx("h-7 w-9 rounded-md border text-sm", value == null ? "border-border-strong text-foreground-muted" : value ? "border-success-500 bg-success/15 text-success-600" : "border-destructive-500 bg-destructive/10 text-destructive-600")}>
                          {value == null ? "-" : value ? "O" : "X"}
                        </button>
                        {error && <SaveFailed error={error} onRetry={() => x.save(date, s.id, k, {})} label={`${s.name_ko} ${l}`} />}
                      </td>
                    );
                  })}
                  <td className="tabular border-b px-4 py-2 text-right text-foreground-light sm:px-6">{rate == null ? "-" : `${rate}%`}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}
