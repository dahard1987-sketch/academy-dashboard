"use client";
import Link from "next/link";
import clsx from "clsx";
import { ArrowRight, Check, Clock3, Headphones, Layers, PenLine } from "lucide-react";
import type { Student } from "@core";
import { LoadError, PageContainer, Skeleton } from "@ui";
import { PathBar } from "@apps/vocab";
import { minutesLabel } from "@features/study";
import { DueChip, dueLabel, dueTone, useTodo, type Todo as Item } from "@features/todo";

const KIND = { vocab: { label: "단어", icon: Layers }, grammar: { label: "문법", icon: PenLine }, listening: { label: "리스닝", icon: Headphones } };
function Kind({ k }: { k: Item["kind"] }) {
  const { label, icon: Icon } = KIND[k];
  return <span className="inline-flex items-center gap-1.5 text-sm font-semibold"><Icon size={16} />{label}</span>;
}
const Left = ({ ms }: { ms: number }) => <span className="tabular inline-flex items-center gap-1 text-sm font-semibold"><Clock3 size={15} />{minutesLabel(ms)}</span>;

/** 학생 첫 화면: 가장 급한 활동 하나를 크게, 나머지는 색 카드로, 선생님이 확인하는 숙제, 끝낸 것 */
export function Todo({ s }: { s: Student }) {
  const q = useTodo(s.id);
  if (q.pending) return <PageContainer size="small" className="py-8"><Skeleton rows={6} /></PageContainer>;
  const [first, ...rest] = q.open;
  return (
    <PageContainer size="small" className="flex flex-col gap-8 py-6 sm:py-8">
      <div className="flex items-end justify-between gap-3">
        <h1 className="text-2xl font-extrabold text-foreground">{s.name_ko}{/* link-ok */}</h1>
        {q.open.length > 1 && <span className="flex items-center gap-3 text-foreground-light"><b className="tabular text-sm font-bold">{q.open.length}개</b><Left ms={q.open.reduce((a, x) => a + x.left, 0)} /></span>}
      </div>
      {q.failed && <LoadError onRetry={q.retry} />}
      {first ? <Hero x={first} /> : !q.failed && (
        <div className="flex flex-col items-center gap-4 rounded-3xl bg-success/10 py-14 text-success-600">
          <span className="inline-flex size-20 items-center justify-center rounded-full bg-success text-white"><Check size={44} strokeWidth={3} /></span>
          <span className="text-xl font-extrabold">다 했어</span>
        </div>
      )}
      {rest.length > 0 && <ul className="grid gap-3 sm:grid-cols-2">{rest.map((x) => <li key={x.key} className="min-w-0"><Small x={x} /></li>)}</ul>}
      {q.paper.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-bold text-foreground">숙제</h2>
          <ul className="divide-y overflow-hidden rounded-2xl border border-default bg-surface-100">
            {q.paper.map((h) => (
              <li key={`${h.kind}${h.id}${h.date}`} className="flex items-start gap-4 px-4 py-3.5">
                <span className="w-16 shrink-0">{h.date && <DueChip due={h.date} />}</span>
                <span className="min-w-0 flex-1 whitespace-pre-line pt-0.5 text-[15px] font-semibold text-foreground">{h.title}<span className="block text-sm font-normal text-foreground-lighter">{h.sub}</span></span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {q.done.length > 0 && (
        <ul className="flex flex-col gap-2">
          {q.done.map((x) => (
            <li key={x.key}>
              <Link prefetch={false} href={x.href} className="flex h-14 items-center gap-3 rounded-2xl bg-success/10 px-4 text-foreground-light transition hover:bg-success/15">
                <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-success text-white"><Check size={16} strokeWidth={3} /></span>
                <span className="min-w-0 flex-1 truncate font-semibold">{x.title}</span>
                {x.score && <span className="tabular text-sm">{x.score.got}/{x.score.max}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </PageContainer>
  );
}

function Hero({ x }: { x: Item }) {
  return (
    <Link prefetch={false} href={x.href} className={clsx("flex flex-col gap-7 rounded-3xl p-6 shadow-sm transition hover:brightness-105 active:scale-[0.99] motion-reduce:transform-none sm:p-8", dueTone(x.due).solid)}>
      <span className="flex items-center justify-between"><Kind k={x.kind} /><Left ms={x.left} /></span>
      <span className="flex flex-col gap-1.5">
        <span className="tabular text-5xl font-extrabold leading-none">{dueLabel(x.due)}</span>
        <span className="mt-2 break-words text-xl font-bold">{x.title}</span>
      </span>
      {x.steps && <PathBar steps={x.steps} onColor />}
      <span className="inline-flex h-14 items-center justify-center gap-2 rounded-2xl bg-white text-lg font-extrabold text-[#2a1838]">{x.started ? "이어서" : "시작"}<ArrowRight size={20} /></span>
    </Link>
  );
}

function Small({ x }: { x: Item }) {
  return (
    <Link prefetch={false} href={x.href} className="relative flex h-full flex-col gap-4 overflow-hidden rounded-2xl border border-default bg-surface-100 p-4 pl-6 transition hover:border-border-strong active:scale-[0.98] motion-reduce:transform-none">
      <span aria-hidden className={clsx("absolute inset-y-0 left-0 w-2", dueTone(x.due).bar)} />
      <span className="flex items-center justify-between text-foreground-light"><DueChip due={x.due} /><Left ms={x.left} /></span>
      <span className="min-w-0 truncate text-lg font-bold text-foreground">{x.title}</span>
      <span className="mt-auto flex items-center gap-3 text-foreground-lighter"><Kind k={x.kind} />{x.steps && <PathBar steps={x.steps} className="flex-1" />}{x.score && <span className="tabular ml-auto text-sm">{x.score.got}/{x.score.max}</span>}</span>
    </Link>
  );
}
