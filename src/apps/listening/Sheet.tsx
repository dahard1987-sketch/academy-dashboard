"use client";
import { memo } from "react";
import clsx from "clsx";
import type { Question, Token } from "@features/listening";
import { Blank } from "./Blank";
import "./motion.css";

const rep = "touch-manipulation rounded-md font-bold transition-colors hover:bg-brand/15 aria-pressed:bg-brand aria-pressed:text-white disabled:pointer-events-none";

/** 문항 하나의 대본. 단어, 화자, 번호를 누르는 일은 부모(Player 화면)가 한곳에서 받는다(data-*).
    data-loop 반복할 구간: 문항 `q`, 대사 `q:줄`, 빈칸 구절 `q.번호`. data-c 단어와 붙은 문장 부호, data-gap 그 단어 앞의 빈자리 */
export const QuestionCard = memo(function QuestionCard({ q, x, tokens, vals, playing, loop, help, onCommit }: {
  q: number; x: Question; tokens: Token[]; vals: Record<number, string>; playing: boolean; loop: string | null; /** 칸마다 받은 도움 */ help: Record<number, number>; onCommit: (i: number, v: string | null) => void;
}) {
  let n = 0;
  return (
    <section id={`q${q + 1}`} aria-label={`${q + 1}번`} className={clsx("scroll-mt-48 rounded-2xl border bg-surface-100 p-4 transition-colors sm:scroll-mt-36 sm:p-6", playing ? "border-brand" : "border-default")}>
      <button type="button" data-loop={`${q}`} aria-label={`${q + 1}번 반복`} aria-pressed={loop === `${q}`} className={clsx(rep, "tabular -ml-2 px-2 text-xl text-foreground")}>{q + 1}</button>
      <div className="mt-3 flex flex-col gap-3">
        {x.turns.map(([who, items], k) => {
          let g: string | null = null, nth = 0;
          return (
            <div key={k} className="flex gap-2">
              <button type="button" data-loop={`${q}:${k}`} aria-label={`${who} 대사 반복`} aria-pressed={loop === `${q}:${k}`} disabled={items.every((w) => typeof w === "string" || w[1] === null)} className={clsx(rep, "h-8 w-8 shrink-0 text-sm text-foreground-lighter")}>{who}</button>
              <p lang="en" data-line="" className="min-w-0 flex-1 text-lg leading-9 text-foreground">
                {items.map((w, j) => {
                  if (typeof w === "string") { // 앞 단어에 붙는 문장 부호는 그 단어가 그렸다
                    const s = j ? w.replace(/^[.,!?]+/, "") : w;
                    return s && <span key={j} data-gap={n < tokens.length ? tokens[n].i : undefined}>{s}</span>;
                  }
                  const t = tokens[n++], first = t.group && t.group !== g, after = items[j + 1];
                  g = t.group; nth = first ? 1 : nth + 1;
                  return (
                    <span key={j} data-c={t.i} className={clsx("whitespace-nowrap", w[0].startsWith("www.") && "[@media(max-width:639px)]:whitespace-normal [@media(max-width:639px)]:[overflow-wrap:anywhere]")}>
                      {first && <button type="button" data-loop={t.group!} aria-label={`빈칸 ${w[3]} 반복`} aria-pressed={loop === t.group} className={clsx(rep, "tabular mr-0.5 min-w-6 px-1 align-super text-xs leading-5 text-brand-600")}>{w[3]}</button>}
                      {t.group ? <Blank i={t.i} answer={t.text} label={`빈칸 ${w[3]}, ${nth}번째 단어`} saved={vals[t.i]} help={help[t.i]} onCommit={onCommit} />
                        : t.from === null ? <span className="px-0.5 text-foreground-lighter">{w[0]}</span>
                          : <button type="button" data-i={t.i} className="listen-word leading-7 touch-manipulation select-none rounded px-0.5 [overflow-wrap:inherit] [white-space:inherit] hover:bg-brand/10 data-[on]:bg-brand data-[on]:text-white">{w[0]}</button>}
                      {typeof after === "string" && after.match(/^[.,!?]+/)?.[0]}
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
