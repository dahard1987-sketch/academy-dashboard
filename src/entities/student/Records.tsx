"use client";
import Link from "next/link";
import clsx from "clsx";
import type { UseQueryResult } from "@tanstack/react-query";
import { kstDate, mdLabel, to, today, type ClassTab } from "@core";
import { LoadError } from "@ui";
import { Skeleton } from "@/components/common";
import { Badge } from "@/components/ui";
import { ATT_LABEL, HW_LABEL } from "@/lib/data";
import { creditLabel, useAttendance, useCredits, useHomework, useReading, type ClassRef } from "./api";

/** 조회 중, 실패, 없음을 구분하는 목록 틀 */
function List<T>({ q, empty, limit, children }: { q: UseQueryResult<T[]>; empty: string; limit?: number; children: (row: T) => React.ReactNode }) {
  if (q.isPending) return <div className="p-5"><Skeleton rows={4} /></div>;
  if (!q.data) return <LoadError onRetry={() => void q.refetch()} />;
  if (!q.data.length) return <p className="px-5 py-6 text-center text-sm text-foreground-lighter">{empty}</p>;
  return <ul className="divide-y">{q.data.slice(0, limit).map(children)}</ul>;
}
const Row = ({ children }: { children: React.ReactNode }) => <li className="flex items-center gap-3 px-5 py-2.5 text-sm">{children}</li>;
const Day = ({ d }: { d: string | null }) => <span className={clsx("tabular w-20 shrink-0 text-xs", d === today() ? "text-brand-600" : "text-foreground-light")}>{d ? mdLabel(d) : ""}</span>;
const ToClass = ({ id, tab, date, children }: { id: string | null; tab: ClassTab; date?: string; children: React.ReactNode }) =>
  id ? <Link prefetch={false} href={to.class(id, { tab, date })} className="shrink-0 text-xs text-foreground-light underline-offset-2 hover:text-foreground hover:underline">{children}</Link> : null;

export function AttendanceList({ id, staff }: { id: string; staff?: boolean }) {
  return (
    <List q={useAttendance(id)} empty="기록 없음" limit={staff ? undefined : 10}>
      {(a) => (
        <Row key={`${a.class_id}-${a.date}`}>
          <Day d={a.date} />
          <Badge tone={a.status === "present" ? "success" : a.status === "absent" ? "destructive" : "warning"}>{ATT_LABEL[a.status]}</Badge>
          <span className="min-w-0 flex-1 truncate text-foreground-lighter">{a.reason}</span>
          {staff && <ToClass id={a.class_id} tab="attendance" date={a.date}>{a.classes?.name}</ToClass>}
        </Row>
      )}
    </List>
  );
}

export function CreditList({ id, staff }: { id: string; staff?: boolean }) {
  return (
    <List q={useCredits(id)} empty="내역 없음" limit={staff ? undefined : 10}>
      {(c) => (
        <Row key={c.id}>
          <Day d={kstDate(c.created_at)} />
          <span className={clsx("tabular w-8 text-right", c.points < 0 ? "text-destructive-600" : "text-success-600")}>{c.points > 0 ? "+" : ""}{c.points}</span>
          <span className="min-w-0 flex-1 truncate text-foreground-light">{creditLabel(c.credit_reasons?.name, c.note)}</span>
          {staff && <ToClass id={c.class_id} tab="credits">반 크레딧</ToClass>}
        </Row>
      )}
    </List>
  );
}

export function ReadingList({ id, classes }: { id: string; classes: ClassRef[] }) {
  const q = useReading(id);
  return (
    <List q={q} empty="기록 없음">
      {(r) => {
        const prev = q.data?.[q.data.indexOf(r) + 1];
        return (
          <Row key={r.id}>
            <Day d={r.recorded_on} />
            <span className="tabular text-foreground">{r.books_total}권</span>
            <span className="tabular min-w-0 flex-1 text-xs text-foreground-lighter">{prev ? `+${r.books_total - prev.books_total}` : ""}</span>
            <ToClass id={classes[0]?.id ?? null} tab="homework">반 독서</ToClass>
          </Row>
        );
      }}
    </List>
  );
}

export function HomeworkList({ id, classes }: { id: string; classes: ClassRef[] }) {
  const q = useHomework(id, classes.map((c) => c.id));
  const t = today();
  if (q.isPending) return <div className="p-5"><Skeleton rows={4} /></div>;
  if (!q.data) return <LoadError onRetry={() => void q.refetch()} />;
  const { personal, lessons, done } = q.data;
  if (!personal.length && !lessons.length) return <p className="px-5 py-6 text-center text-sm text-foreground-lighter">숙제 없음</p>;
  return (
    <ul className="divide-y">
      {personal.map((h) => (
        <Row key={`p${h.id}`}>
          <Day d={h.due_date} />
          <span className="min-w-0 flex-1 text-foreground">{h.title}</span>
          {h.done ? <Badge tone="success">완료</Badge> : h.due_date && h.due_date < t ? <Badge tone="destructive">마감 지남</Badge> : null}
          <ToClass id={h.class_id} tab="personal">개별 숙제</ToClass>
        </Row>
      ))}
      {lessons.map((l) => {
        const c = done.get(l.id);
        return (
          <Row key={l.id}>
            <Day d={l.homework_due} />
            <span className="min-w-0 flex-1 text-foreground">{l.homework}{l.course && <span className="block text-xs text-foreground-lighter">{l.course}</span>}</span>
            {c ? <Badge tone={c === "done" ? "success" : c === "partial" ? "warning" : "destructive"}>{HW_LABEL[c]}</Badge> : (l.homework_due ?? "") < t ? <Badge>확인 전</Badge> : null}
            <ToClass id={l.class_id} tab="lessons">{l.classes?.name}</ToClass>
          </Row>
        );
      })}
    </ul>
  );
}
