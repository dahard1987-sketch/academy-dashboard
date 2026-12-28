"use client";
import { useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { ChevronDown, Layers } from "lucide-react";
import { mdLabel, to, today } from "@core";
import { LoadError } from "@ui";
import { useMySets } from "./api";
import { dayNames } from "./path";
import { ResetIcon } from "./ResetProgress";

/** 학생 한 명의 단어 학습 세트(숙제 목록 위). learn이면 학습 링크, staff면 줄 끝에 리셋. 지난 세트는 접는다 */
export function StudentVocab({ id, learn, staff }: { id: string; learn?: boolean; staff?: boolean }) {
  const q = useMySets(id);
  const [past, setPast] = useState(false);
  const t = today();
  const sets = q.data ?? [];
  if (q.isError && !q.data) return <LoadError onRetry={() => void q.refetch()} />;
  if (!sets.length) return null;
  const upcoming = sets.filter((s) => s.date >= t);
  const old = sets.filter((s) => s.date < t).reverse();
  const rows = past ? [...upcoming, ...old] : upcoming;
  return (
    <ul className="divide-y border-b">
      {rows.map((s) => {
        const pct = s.total ? s.known / s.total : 0;
        const body = (
          <>
            <Layers size={14} className="shrink-0 text-brand-600" />
            <span className={clsx("tabular w-16 shrink-0 text-xs", s.date === t ? "text-brand-600" : "text-foreground-light")}>{mdLabel(s.date)}</span>
            <span className="min-w-0 flex-1 truncate text-foreground">{dayNames(s.days)}</span>
            <span className="hidden h-1.5 w-20 overflow-hidden sm:block rounded-full bg-surface-300"><span className="block h-full bg-success" style={{ width: `${pct * 100}%` }} /></span>
            <span className="tabular w-14 text-right text-xs text-foreground-light">{s.known}/{s.total}</span>
          </>
        );
        return (
          <li key={s.id}>
            {learn
              ? <Link prefetch={false} href={to.vocab(s.id)} className="flex items-center gap-3 px-5 py-2.5 text-sm hover:bg-surface-200">{body}</Link>
              : <div className="flex items-center gap-3 px-5 py-2.5 text-sm">{body}{staff && <ResetIcon some={s.some} test={s.id} student={id} name={dayNames(s.days)} />}</div>}
          </li>
        );
      })}
      {old.length > 0 && (
        <li>
          <button type="button" onClick={() => setPast(!past)} aria-expanded={past}
            className="flex w-full items-center gap-2 px-5 py-1.5 text-xs text-foreground-lighter hover:text-foreground-light">
            <ChevronDown size={13} className={clsx("transition-transform", past && "rotate-180")} />지난 세트 {old.length}
          </button>
        </li>
      )}
    </ul>
  );
}
