"use client";
import { useState } from "react";
import clsx from "clsx";
import { BookText, ChevronDown, Headphones, Layers } from "lucide-react";
import { kstTime, mdLabel, today } from "@core";
import { Badge, Card, CardHeader, EmptyState, LoadError, Skeleton } from "@ui";
import { useHistory, useMissedWords, type Session } from "./api";
import { minutes, useSpan } from "./useSpan";

const ICON = { vocab: Layers, grammar: BookText, listening: Headphones };

/** 학생 한 명이 날마다 한 온라인 학습. 줄을 누르면 틀린 단어 */
export function StudentHistory({ id }: { id: string }) {
  const span = useSpan(), q = useHistory([id], span.from, span.to), t = today();
  const days = [...span.days].reverse().map((d) => ({ d, ms: q.data?.ms.get(`${id}:${d}`) ?? 0, list: q.data?.sessions.filter((s) => s.day === d) ?? [] })).filter((x) => x.ms || x.list.length);
  return (
    <Card>
      <CardHeader title="한 일" action={span.bar} className="items-center" />
      {!q.data ? (q.isError ? <LoadError onRetry={() => void q.refetch()} /> : <div className="p-5"><Skeleton rows={6} /></div>)
        : !days.length ? <EmptyState title="학습 없음" /> : days.map(({ d, ms, list }) => (
          <section key={d}>
            <h4 className="flex items-baseline justify-between border-b bg-surface-75 px-5 py-1.5 text-xs">
              <span className={clsx("tabular", d === t ? "text-brand-600" : "text-foreground-light")}>{mdLabel(d)}</span>
              {ms > 0 && <span className="tabular text-foreground-light">{minutes(ms)}분</span>}
            </h4>
            <ul className="divide-y border-b">{list.map((s) => <Row key={s.id} s={s} />)}</ul>
          </section>
        ))}
    </Card>
  );
}

function Row({ s }: { s: Session }) {
  const [open, setOpen] = useState(false), n = s.missed.length;
  const Icon = ICON[s.app];
  return (
    <li>
      <button type="button" disabled={!n} aria-expanded={n ? open : undefined} onClick={() => setOpen(!open)} className="flex w-full items-center gap-3 px-5 py-2.5 text-left text-sm enabled:hover:bg-surface-200">
        <Icon size={14} className="shrink-0 text-brand-600" />
        <span className="tabular w-10 shrink-0 text-xs text-foreground-lighter">{kstTime(s.at)}</span>
        <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
        <span className="w-full min-w-0 truncate text-foreground sm:w-auto sm:flex-1">{s.title}{s.mode && <span className="ml-2 text-foreground-light">{s.mode}</span>}</span>
        {s.open && <Badge>하는 중</Badge>}
        {s.passed !== undefined && <Badge tone={s.passed ? "success" : "warning"}>{s.passed ? "통과" : "다시"}</Badge>}
        <span className="tabular text-xs sm:w-16 sm:text-right text-foreground-light">{s.done !== undefined && `${s.done}/${s.total}`}</span>
        <span className={clsx("tabular text-xs sm:w-14 sm:text-right", n ? "text-destructive-600" : "text-foreground-muted")}>{s.app === "vocab" ? `틀림 ${n}` : ""}</span>
        <span className="tabular text-xs sm:w-10 sm:text-right text-foreground-lighter">{s.ms > 0 ? `${minutes(s.ms)}분` : ""}</span>
        </span>
        <ChevronDown size={14} className={clsx("shrink-0 text-foreground-lighter transition-transform", open && "rotate-180", !n && "invisible")} />
      </button>
      {open && <Missed ids={s.missed} />}
    </li>
  );
}

function Missed({ ids }: { ids: string[] }) {
  const q = useMissedWords(ids);
  if (!q.data) return q.isError ? <LoadError onRetry={() => void q.refetch()} /> : <div className="px-5 pb-3"><Skeleton rows={2} /></div>;
  return (
    <ul className="grid gap-x-6 bg-surface-75 px-12 py-2 sm:grid-cols-2">
      {q.data.map((w) => <li key={w.id} className="flex gap-3 py-1 text-sm"><span lang="en" className="w-32 shrink-0 font-medium text-foreground">{w.word}</span><span className="min-w-0 truncate text-foreground-light">{w.meaning}</span></li>)}
    </ul>
  );
}
