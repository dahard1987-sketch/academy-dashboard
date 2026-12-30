"use client";
import { useEffect, useRef } from "react";
import Link from "next/link";
import clsx from "clsx";
import { DAY_LABEL, mdLabel, parseISO, to, today } from "@core";
import { Card, CardHeader, EmptyState, LoadError, Skeleton } from "@ui";
import { StudentLink } from "@entities/student";
import { useHistory } from "./api";
import { minutes, useSpan } from "./useSpan";

type Pupil = { id: string; name_ko: string; name_en: string | null };
/** 학습 분에 따라 진하게 */
const shade = (m: number) => (m < 10 ? "bg-brand/10 text-foreground" : m < 25 ? "bg-brand/25 text-foreground" : m < 45 ? "bg-brand/50 text-foreground" : "bg-brand text-white");

/** 반의 온라인 학습: 학생 x 날짜, 칸은 학습한 분. 이름이나 칸을 누르면 그 학생이 한 일 */
export function HistoryBoard({ students }: { students: Pupil[] }) {
  const span = useSpan(), q = useHistory(students.map((s) => s.id), span.from, span.to), t = today();
  // 좁은 화면에서는 최근 날짜부터 보이게
  const box = useRef<HTMLDivElement>(null), ready = !!q.data;
  useEffect(() => { if (box.current) box.current.scrollLeft = box.current.scrollWidth; }, [ready, span.from]);
  if (!students.length) return <EmptyState title="학생 없음" />;
  return (
    <Card>
      <CardHeader title="온라인 학습" action={span.bar} className="items-center" />
      {!q.data ? (q.isError ? <LoadError onRetry={() => void q.refetch()} /> : <div className="p-5"><Skeleton rows={students.length} /></div>) : (
        <div ref={box} className="overflow-x-auto">
          <table className="w-full border-separate border-spacing-0 text-sm">
            <thead>
              <tr className="text-xs text-foreground-lighter">
                <th className="sticky left-0 z-[1] min-w-[132px] border-b bg-surface-100 px-4 py-2 text-left font-normal">학생</th>
                {span.days.map((d) => (
                  <th key={d} className={clsx("tabular min-w-10 border-b px-0.5 py-2 text-center font-normal leading-tight", d === t && "text-brand-600")}>
                    {parseISO(d).getDate()}<span className="block text-[10px]">{DAY_LABEL[parseISO(d).getDay()]}</span>
                  </th>
                ))}
                <th className="whitespace-nowrap border-b px-3 text-right font-normal">합계(분)</th>
              </tr>
            </thead>
            <tbody>
              {students.map((s) => {
                const mine = span.days.map((d) => q.data.ms.get(`${s.id}:${d}`) ?? 0), sum = minutes(mine.reduce((a, m) => a + m, 0));
                return (
                  <tr key={s.id}>
                    <td className="sticky left-0 z-[1] whitespace-nowrap border-b bg-surface-100 px-4 py-1.5 text-foreground">
                      <StudentLink s={s} tab="study">{s.name_ko}{s.name_en && <span className="ml-1 text-xs text-foreground-lighter">{s.name_en}</span>}{/* link-ok */}</StudentLink>
                    </td>
                    {mine.map((ms) => minutes(ms)).map((m, i) => (
                      <td key={span.days[i]} className="border-b p-0.5">
                        {m ? <Link href={to.student(s.id, "study")} prefetch={false} aria-label={`${mdLabel(span.days[i])} ${m}분`} className={clsx("tabular flex h-8 items-center justify-center rounded text-xs hover:ring-1 hover:ring-brand", shade(m))}>{m}</Link>
                          : <span className="flex h-8 items-center justify-center text-xs text-foreground-muted">·</span>}
                      </td>
                    ))}
                    <td className="tabular border-b px-3 text-right text-foreground">{sum || "-"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
