"use client";
import Link from "next/link";
import clsx from "clsx";
import type { UseQueryResult } from "@tanstack/react-query";
import { mdLabel, to, type StudentTab } from "@core";
import { ATT_LABEL, type Attendance } from "@/lib/data";
import { useAttendance, useCredits, useReading } from "./api";

const DOT: Record<Attendance["status"], string> = { present: "bg-success", late: "bg-warning", early_leave: "bg-brand", absent: "bg-destructive" };
const show = <T,>(q: UseQueryResult<T[]>, f: (d: T[]) => React.ReactNode) => (q.isPending ? "…" : !q.data ? <span className="text-sm text-destructive-600">불러오지 못함</span> : q.data.length ? f(q.data) : "-");

/** 학생 요약 세 칸. 칸을 누르면 그 탭으로 */
export function StudentSummary({ id }: { id: string }) {
  const att = useAttendance(id), credits = useCredits(id), reading = useReading(id);
  return (
    <div className="grid grid-cols-3 divide-x overflow-hidden rounded-md border bg-surface-100">
      <Cell id={id} tab="attendance" label="최근 출결">
        {show(att, (d) => (
          <span className="flex h-6 items-center gap-1">
            {d.slice(0, 5).reverse().map((a) => <span key={`${a.class_id}${a.date}`} role="img" aria-label={`${mdLabel(a.date)} ${ATT_LABEL[a.status]}`} className={clsx("h-2.5 w-2.5 rounded-full", DOT[a.status])} />)}
          </span>
        ))}
      </Cell>
      <Cell id={id} tab="credits" label="크레딧">{show(credits, (d) => d.reduce((a, c) => a + c.points, 0))}</Cell>
      <Cell id={id} tab="reading" label="독서">{show(reading, (d) => `${d[0].books_total}권`)}</Cell>
    </div>
  );
}

function Cell({ id, tab, label, children }: { id: string; tab: StudentTab; label: string; children: React.ReactNode }) {
  return (
    <Link prefetch={false} href={to.student(id, tab)} className="block px-4 py-3 hover:bg-surface-200">
      <span className="block text-xs text-foreground-lighter">{label}</span>
      <span className="tabular mt-1 block text-base text-foreground">{children}</span>
    </Link>
  );
}
