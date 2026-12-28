"use client";
import { memo } from "react";
import clsx from "clsx";
import type { Question, Token } from "@features/listening";
import { Blank } from "./Blank";

/** 반복 구간 이름: 문항 `q`, 대사 `q:줄`, 빈칸 구절 `q.번호` */
const rep = "rounded-md font-bold transition-colors hover:bg-brand/15 aria-pressed:bg-brand aria-pressed:text-white";

/** 문항 하나의 대본. 단어, 화자, 번호를 누르는 일은 부모(Player 화면)가 한곳에서 받는다(data-*) */
export const QuestionCard = memo(function QuestionCard({ q, x, tokens, vals, playing, loop, onCommit }: {
  q: number; x: Question; tokens: Token[]; vals: Record<number, string>; playing: boolean; loop: string | null; onCommit: (i: number, v: string) => void;
}) {
  let n = 0;
  return (
    <section id={`q${q + 1}`} aria-label={`${q + 1}번`} className={clsx("scroll-mt-32 rounded-2xl border bg-surface-100 p-4 transition-colors sm:p-6", playing ? "border-brand" : "border-default")}>
      <button type="button" data-loop={`${q}`} aria-pressed={loop === `${q}`} className={clsx(rep, "tabular -ml-2 px-2 text-xl text-foreground")}>{q + 1}</button>
      <div className="mt-3 flex flex-col gap-3">
        {x.turns.map(([who, items], k) => {
          let g: string | null = null;
          return (
            <div key={k} className="flex gap-2">
              <button type="button" data-loop={`${q}:${k}`} aria-pressed={loop === `${q}:${k}`} className={clsx(rep, "h-8 w-8 shrink-0 text-sm text-foreground-lighter")}>{who}</button>
              <p lang="en" className="min-w-0 flex-1 text-lg leading-9 text-foreground">
                {items.map((w, j) => {
                  if (typeof w === "string") return <span key={j}>{w}</span>;
                  const t = tokens[n++], first = t.group && t.group !== g;
                  g = t.group;
                  return (
                    <span key={j} className="whitespace-nowrap">
                      {first && <button type="button" data-loop={t.group!} aria-pressed={loop === t.group} className={clsx(rep, "tabular mr-0.5 min-w-6 px-1 align-super text-xs leading-5 text-brand-600")}>{w[3]}</button>}
                      {t.group ? <Blank i={t.i} answer={t.text} saved={vals[t.i]} onCommit={onCommit} />
                        : <span data-i={t.i} className={clsx("rounded px-0.5 data-[in]:bg-brand/15 data-[on]:bg-brand data-[on]:text-white", t.from === null ? "text-foreground-lighter" : "cursor-pointer")}>{w[0]}</span>}
                    </span>
                  );
                })}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
});
