"use client";
import { useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { mdLabel, to, today } from "@core";
import { Card, LoadError, Select, Skeleton } from "@ui";
import { useAllClasses } from "@entities/class";
import { useBooks, useDayTests } from "./api";

/** 직원 활동 목록의 단어: 교재별 Day. 이름을 누르면 학생 화면(기록 없음), 옆에 그 Day가 범위인 반 단어시험 */
export function DayCatalog() {
  const books = useBooks(), tests = useDayTests(), classes = useAllClasses();
  const [id, setId] = useState<number>();
  const bad = [books, tests, classes].filter((q) => q.isError && !q.data);
  if (bad.length) return <LoadError onRetry={() => bad.forEach((q) => void q.refetch())} />;
  if (!books.data || !tests.data || !classes.data) return <Skeleton rows={6} />;
  const book = books.data.find((b) => b.id === id) ?? books.data.find((b) => !b.hidden) ?? books.data[0];
  if (!book) return null;
  const t = today();
  return (
    <div className="flex flex-col gap-4">
      <Select aria-label="교재" value={book.id} onChange={(e) => setId(Number(e.target.value))} className="self-start">
        {books.data.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
      </Select>
      <Card>
        <ul className="divide-y">
          {book.vocab_days.map((d) => (
            <li key={d.id} className="flex min-h-11 items-center gap-3 px-4 py-1.5 text-sm">
              <Link prefetch={false} href={to.vocabDay(d.id)} className="shrink-0 py-1.5 text-foreground underline-offset-2 hover:underline">{d.title}</Link>
              <span className="flex min-w-0 flex-1 flex-wrap justify-end gap-x-3 gap-y-0.5 text-xs">
                {tests.data.filter((x) => x.day_id === d.id).map(({ word_tests: w }) => (
                  <Link key={w.id} prefetch={false} href={to.class(w.class_id, { tab: "words", test: w.id })}
                    className={clsx("whitespace-nowrap underline-offset-2 hover:underline", w.date < t ? "text-foreground-muted" : "text-foreground-light")}>
                    {classes.data.find((c) => c.id === w.class_id)?.name}<span className="tabular ml-1 text-foreground-lighter">{mdLabel(w.date)}</span>
                  </Link>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
