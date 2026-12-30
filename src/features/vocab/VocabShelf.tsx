"use client";
import Link from "next/link";
import { Check } from "lucide-react";
import { mdLabel, to, today } from "@core";
import { EmptyState, LoadError, Skeleton } from "@ui";
import { useMySets } from "./api";
import { dayNames } from "./path";

type Set = NonNullable<ReturnType<typeof useMySets>["data"]>[number];

/** 학생의 단어장: 볼 시험과 지난 시험의 단어. 지난 것도 바로 눌러 다시 풀 수 있다 */
export function VocabShelf({ student }: { student: string }) {
  const q = useMySets(student), t = today(), sets = (q.data ?? []).filter((s) => s.total);
  if (q.isError && !q.data) return <LoadError onRetry={() => void q.refetch()} />;
  if (!q.data) return <Skeleton rows={6} />;
  if (!sets.length) return <EmptyState title="단어 없음" />;
  const group = (title: string, list: Set[]) => list.length > 0 && (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-bold text-foreground">{title}</h2>
      <ul className="grid gap-3 sm:grid-cols-2">{list.map((s) => <li key={s.id} className="min-w-0"><Book s={s} /></li>)}</ul>
    </section>
  );
  return <div className="flex flex-col gap-8">{group("예정", sets.filter((s) => s.date >= t))}{group("지난 시험", sets.filter((s) => s.date < t).reverse())}</div>;
}

function Book({ s }: { s: Set }) {
  const all = s.known === s.total;
  return (
    <Link prefetch={false} href={to.vocab(s.id)} className="flex flex-col gap-3 rounded-xl border border-default bg-surface-100 p-4 transition hover:border-border-strong active:scale-[0.98] motion-reduce:transform-none">
      <span className="flex items-baseline gap-3">
        <span className="min-w-0 flex-1 truncate text-lg font-bold text-foreground">{dayNames(s.days)}</span>
        <span className="tabular shrink-0 text-sm text-foreground-lighter">{mdLabel(s.date)}</span>
      </span>
      <span className="flex items-center gap-3">
        <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface-300"><span className="block h-full rounded-full bg-success" style={{ width: `${(s.known / s.total) * 100}%` }} /></span>
        <span className="tabular inline-flex items-center gap-1 text-sm font-semibold text-foreground-light">{all && <Check size={15} strokeWidth={3} className="text-success-600" />}{s.known}/{s.total}</span>
      </span>
    </Link>
  );
}
