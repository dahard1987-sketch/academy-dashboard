"use client";
import { Fragment, useEffect, type ReactNode } from "react";
import clsx from "clsx";
import { Hot, panelOpen } from "@ui";
import type { Activity, Config } from "./types";
import { rng, shuffle } from "./rng";

/** "[reading] books {never}" → 표시 부분은 밑줄 강조, { }는 벗긴다 */
export function Marked({ text, className }: { text: string; className?: string }) {
  const plain = text.replace(/[{}]/g, "");
  const a = plain.indexOf("["), b = plain.indexOf("]");
  return (
    <p className={clsx("text-balance text-center text-3xl font-semibold leading-snug tracking-tight text-foreground sm:text-4xl big:text-6xl big:leading-tight", className)}>
      {a < 0 ? plain : <>{plain.slice(0, a)}<span className="text-brand-600 underline decoration-brand decoration-4 underline-offset-8">{plain.slice(a + 1, b)}</span>{plain.slice(b + 1)}</>}
    </p>
  );
}

/** text 안의 mark 부분만 강조 */
export function Emph({ text, mark }: { text: string; mark?: string }) {
  const i = mark ? text.indexOf(mark) : -1;
  if (!mark || i < 0) return <>{text}</>;
  return <>{text.slice(0, i)}<Hot>{mark}</Hot>{text.slice(i + mark.length)}</>;
}

export type Option = { value: string; label: string; sub?: string };
const COLS = ["", "grid-cols-1", "grid-cols-2", "grid-cols-3", "grid-cols-2 sm:grid-cols-4", "grid-cols-3 sm:grid-cols-5", "grid-cols-2 sm:grid-cols-3"];

/** 큰 선택 칸. 숫자 키 1부터 고른다. 답한 뒤 정답은 초록, 고른 오답은 빨강 */
export function Choices({ options, answer, answered, onAnswer }: { options: Option[]; answer: string; answered?: string; onAnswer: (v: string) => void }) {
  useEffect(() => {
    if (answered) return;
    const on = (e: KeyboardEvent) => { if (panelOpen()) return; const o = options[Number(e.key) - 1]; if (o && !e.ctrlKey && !e.metaKey && !e.altKey) onAnswer(o.value); };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  });
  const few = options.length <= 2;
  return (
    <div className={clsx("grid gap-3", COLS[options.length] ?? "grid-cols-3")}>
      {options.map((o, i) => {
        const right = answered && o.value === answer, wrong = answered && o.value === answered && o.value !== answer;
        return (
          <button key={o.value} type="button" disabled={!!answered} onClick={() => onAnswer(o.value)}
            className={clsx("relative flex flex-col items-center justify-center gap-0.5 rounded-xl border-2 px-2 font-semibold transition-[transform,border-color,color] duration-100",
              few ? "h-24 text-xl sm:h-28 sm:text-2xl big:h-36 big:text-4xl" : "h-20 pt-2 text-lg big:h-28 big:text-2xl",
              !answered && "border-control bg-surface-75 text-foreground hover:-translate-y-0.5 hover:border-brand hover:text-brand-600 active:translate-y-0",
              right && "border-success bg-success-200 text-success-600",
              wrong && "border-destructive bg-destructive-200 text-destructive-600",
              answered && !right && !wrong && "border-control text-foreground-lighter opacity-60")}>
            <kbd className={clsx("absolute rounded border border-current font-normal opacity-50", few ? "left-2.5 top-2.5 px-1.5 text-xs" : "left-1.5 top-1.5 px-1 text-[10px]")}>{i + 1}</kbd>
            {o.label}
            {o.sub && <span className="text-xs font-normal opacity-60">{o.sub}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** 해설 표: [이름, 내용] 줄들 */
export function Rows({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[4.5rem_1fr] gap-x-3 gap-y-2 text-[15px] big:grid-cols-[6rem_1fr] big:text-xl">
      {rows.map(([k, v]) => <Fragment key={k}><dt className="text-foreground-lighter">{k}</dt><dd className="text-foreground">{v}</dd></Fragment>)}
    </dl>
  );
}

/**
 * 답별 균등 출제(고정 규칙): 답별로 섞고, 답 순서도 섞은 뒤 한 개씩 돌아가며 뽑는다.
 * 어떤 답이 모자라면 남은 답에서 계속 돌린다. 마지막에 전체를 한 번 더 섞는다.
 */
export function balanced<T extends { answer: string }>(pool: readonly T[], n: number, seed: number): T[] {
  const next = rng(seed);
  const keys = [...new Set(pool.map((x) => x.answer))].sort();
  const groups = shuffle(keys, next).map((k) => shuffle(pool.filter((x) => x.answer === k), next));
  const out: T[] = [];
  for (let round = 0; out.length < n && groups.some((g) => g.length > round); round++)
    for (const g of groups) if (g[round] && out.length < n) out.push(g[round]);
  return shuffle(out, next);
}

export type ChoiceItem = { id: string; answer: string };
/** 고르기 활동 만들기. options는 고정 목록이거나 문항별 함수, prompt는 문제 위쪽, explain은 해설 줄 */
export function choice<I extends ChoiceItem>(spec: {
  key: string; label: string; contentVersion: number; pool: I[]; defaults?: Partial<Config>;
  /** 최대 문항 수가 풀 크기와 다를 때 */
  max?: number;
  /** 설정으로 문항을 고른다. 없으면 전부 */
  only?: (params: Config["params"], item: I) => boolean;
  options: Option[] | ((item: I) => Option[]);
  prompt: (item: I) => ReactNode;
  explain: (item: I) => [string, ReactNode][];
  prepare?: (config: Config, seed: number) => I[];
}): Activity<I, string> {
  const opts = (item: I) => (typeof spec.options === "function" ? spec.options(item) : spec.options);
  const max = spec.max ?? spec.pool.length;
  const label = (item: I) => opts(item).find((o) => o.value === item.answer)?.label ?? item.answer;
  return {
    key: spec.key, label: spec.label, contentVersion: spec.contentVersion, maxQuestions: max,
    defaults: { version: 1, questionCount: Math.min(10, max), passCorrect: 0, ...spec.defaults }, retry: true,
    prepare: spec.prepare ?? ((c, seed) => balanced(spec.only ? spec.pool.filter((x) => spec.only!(c.params, x)) : spec.pool, c.questionCount, seed)),
    grade: (item, a) => item.answer === a,
    Question: ({ item, answered, onAnswer }) => (
      <div className="flex flex-col gap-10">
        {spec.prompt(item)}
        <Choices options={opts(item)} answer={item.answer} answered={answered} onAnswer={onAnswer} />
      </div>
    ),
    Explain: ({ item }) => <Rows rows={[["정답", label(item)], ...spec.explain(item)]} />,
  };
}
