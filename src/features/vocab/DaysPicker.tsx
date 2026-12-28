"use client";
import { useState } from "react";
import clsx from "clsx";
import { LoadError, Skeleton } from "@ui";
import { useBooks, useTestDayActions, useTestDays } from "./api";

/** 단어시험 범위 Day 고르기(바로 저장). 고른 Day가 학생 학습 세트가 된다 */
export function DaysPicker({ classId, test }: { classId: string; test: number }) {
  const books = useBooks();
  const days = useTestDays(classId);
  const picked = new Set(days.data?.get(test) ?? []);
  const toggle = useTestDayActions(classId);
  const list = books.data ?? [];
  const pickedBook = list.find((b) => b.vocab_days.some((d) => picked.has(d.id)));
  const [bookId, setBookId] = useState<number>();
  const book = list.find((b) => b.id === bookId) ?? pickedBook ?? list.find((b) => !b.hidden) ?? list[0];
  const [err, setErr] = useState<string>();
  const [busy, setBusy] = useState<number>();
  const bad = [books, days].filter((q) => q.isError && !q.data);
  if (bad.length) return <LoadError onRetry={() => bad.forEach((q) => void q.refetch())} />;
  if (books.isPending || days.isPending) return <Skeleton rows={3} />;
  if (!book) return null;

  const click = async (day: number) => {
    setBusy(day);
    const e = await toggle(test, day, !picked.has(day));
    setBusy(undefined);
    setErr(e);
  };
  return (
    <div className="space-y-2">
      <select value={book.id} onChange={(e) => setBookId(Number(e.target.value))} aria-label="교재"
        className="h-8 w-full rounded-md border border-border-control bg-control px-2 text-sm text-foreground">
        {list.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
      </select>
      <div className="grid grid-cols-8 gap-1">
        {book.vocab_days.map((d) => (
          <button key={d.id} type="button" onClick={() => void click(d.id)} disabled={busy === d.id} aria-pressed={picked.has(d.id)} title={d.title}
            className={clsx("tabular h-8 rounded-md border text-xs transition-colors",
              picked.has(d.id) ? "border-brand bg-brand text-white" : "border-default bg-surface-100 text-foreground-light hover:border-brand")}>
            {d.n}
          </button>
        ))}
      </div>
      {err && <p className="text-sm text-destructive-600">{err}</p>}
    </div>
  );
}

/** 단어시험 칸 아래 학습 진도 막대(알고 있음/범위). 범위가 없으면 아무것도 */
export function VocabBar({ p }: { p?: { total: number; seen: number; known: number } }) {
  if (!p?.total) return null;
  return (
    <span className="mt-1 flex h-1 overflow-hidden rounded-full bg-surface-300" title={`${p.known}/${p.total}`}>
      <span className="bg-success" style={{ width: `${(p.known / p.total) * 100}%` }} />
      <span className="bg-warning" style={{ width: `${((p.seen - p.known) / p.total) * 100}%` }} />
    </span>
  );
}
