"use client";
import { useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { ChevronDown, ChevronRight, Plus } from "lucide-react";
import { to } from "@core";
import { Admonition, Card, CardHeader, Chip, LoadError, Skeleton } from "@ui";
import { AssignForm } from "./AssignForm";
import { GivenItem, Who } from "./GivenItem";
import { useFilter } from "./useFilter";
import { idOf, isLive, progressOf, useGiven, useRemoveGiven, type ActivityOption, type Given } from "./api";

/** 직원 활동 목록. 이름을 누르면 학생 화면으로 열고(기록 없음), 옆에 지금 받은 반과 학생, +로 과제를 낸다 */
export function ActivityCatalog({ activities }: { activities: ActivityOption[] }) {
  const q = useGiven("recent");
  const [only, setOnly] = useState(false);
  const f = useFilter(activities);
  const { remove, err } = useRemoveGiven();
  if (q.isError && !q.data) return <LoadError onRetry={() => void q.refetch()} />;
  if (!q.data) return <Skeleton rows={6} />;
  const of = (a: ActivityOption) => q.data.filter((g) => idOf({ app: g.app, key: g.activity }) === idOf(a));
  const shown = only ? activities.filter((a) => of(a).some(isLive)) : f.shown;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-1.5">
        <Chip selected={!only} onClick={() => setOnly(false)}>전체</Chip>
        <Chip selected={only} onClick={() => setOnly(true)}>과제 중</Chip>
      </div>
      {!only && f.bar()}
      {err && <Admonition type="destructive" title={err} />}
      {[...new Set(shown.map((a) => a.group ?? ""))].map((g) => (
        <Card key={g}>
          <CardHeader title={g} />
          <ul className="divide-y">{shown.filter((a) => (a.group ?? "") === g).map((a) => <Row key={idOf(a)} a={a} given={of(a)} onRemove={remove} />)}</ul>
        </Card>
      ))}
    </div>
  );
}

const SHOWN = 6;
function Row({ a, given, onRemove }: { a: ActivityOption; given: Given[]; onRemove: (g: Given) => void }) {
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const name = a.short ?? a.label, live = given.filter(isLive);
  return (
    <li className="text-sm">
      <div className="flex min-h-11 items-center gap-2 px-4 py-1.5">
        <button type="button" aria-label={`${name} 과제`} aria-expanded={open} disabled={!given.length} onClick={() => setOpen(!open)} className={clsx("text-foreground-lighter", !given.length && "invisible")}>
          {open ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
        </button>
        <Link prefetch={false} href={to.learn({ activity: a.key, app: a.app })} className="shrink-0 py-1.5 text-foreground underline-offset-2 hover:underline">{name}</Link>
        <span className="flex min-w-0 flex-1 flex-wrap justify-end gap-x-3 gap-y-0.5 text-xs text-foreground-light">
          {live.slice(0, SHOWN).map((g) => { const p = progressOf(g); return <span key={g.id} className="whitespace-nowrap"><Who a={g} />{g.class_id && <span className="tabular ml-1 text-foreground-lighter">{p.passed}/{p.total}</span>}</span>; })}
          {live.length > SHOWN && <span className="tabular text-foreground-lighter">+{live.length - SHOWN}</span>}
        </span>
        <button type="button" aria-label={`${name} 과제 내기`} aria-expanded={adding} onClick={() => setAdding(!adding)}
          className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-foreground-lighter hover:bg-surface-200 hover:text-foreground"><Plus size={15} /></button>
      </div>
      {adding && <div className="border-t"><AssignForm activities={[a]} onDone={() => setAdding(false)} /></div>}
      {open && <ul className="divide-y border-t bg-surface-75 pl-4">{given.map((g) => <GivenItem key={g.id} a={g} label={a.label} who onRemove={onRemove} />)}</ul>}
    </li>
  );
}
