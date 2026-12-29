"use client";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { ArrowRight, Check, X } from "lucide-react";
import { FocusButton } from "@apps/shell";
import { panelOpen } from "@ui";
import { useClock } from "@features/study";
import type { AnyActivity, Result } from "./types";

/** 문항별 칸: 맞음, 틀림, 지금, 아직 */
export function Steps({ marks, at }: { marks: (boolean | undefined)[]; at?: number }) {
  return (
    <div className="flex gap-1">
      {marks.map((m, i) => (
        <span key={i} className={clsx("h-1.5 flex-1 rounded-full",
          m === true ? "bg-success" : m === false ? "bg-destructive" : i === at ? "bg-brand" : "bg-surface-300")} />
      ))}
    </div>
  );
}

/**
 * 공통 풀이 화면: 한 문항씩, 답하면 정오와 해설, 다음(Enter). 끝나면 onFinish(결과).
 * answers는 지금까지 고른 답(문항 순서대로). 새로고침 복구는 부르는 쪽이 answers를 저장해 다시 넘긴다.
 */
export function Runner({ activity, items, answers, spent, left, onAnswer, onSpend, onFinish }: {
  activity: AnyActivity; items: { id: string }[]; answers: string[];
  /** 지금까지 쓴 시간(ms)과 남은 시간 글자 */
  spent: number; left?: string;
  onAnswer: (answers: string[]) => void; onSpend: (ms: number) => void; onFinish: (r: Result) => void;
}) {
  const A = activity;
  // 답만 하고 다음으로 안 넘어간 문항이면 그 문항의 해설부터 다시 보인다
  const [at, setAt] = useState(() => Math.min(answers.length, items.length - 1));
  const item = items[at];
  const answered = answers[at];
  const clock = useClock(item.id);
  const marks = items.map((x, i) => (answers[i] === undefined ? undefined : A.grade(x, answers[i])));

  const answer = (a: string) => { if (answered === undefined) onAnswer([...answers, a]); };
  const next = () => {
    const ms = spent + clock();
    if (at + 1 < items.length) { onSpend(ms); setAt(at + 1); return; }
    const wrong = items.filter((x, i) => !A.grade(x, answers[i])).map((x) => x.id);
    onFinish({ score: items.length - wrong.length, maxScore: items.length, payload: { wrong, ms } });
  };
  const ok = marks[at];
  // 흐름이 있는 활동은 맞으면 저절로 넘어간다(틀리면 해설을 보고 직접 넘긴다)
  const flow = ok && A.flow ? A.flow(item) : undefined;
  const shown = answered !== undefined && flow === undefined;
  const go = useRef(next);
  useEffect(() => { go.current = next; });
  useEffect(() => { if (flow === undefined) return; const t = setTimeout(() => go.current(), flow); return () => clearTimeout(t); }, [flow, at]);

  useEffect(() => {
    if (!shown) return;
    const on = (e: KeyboardEvent) => { if (panelOpen()) return; if (e.key === "Enter") { e.preventDefault(); next(); } };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  });

  return (
    <div className="mx-auto flex min-h-[calc(var(--screen,100dvh)-9rem)] w-full max-w-3xl flex-col gap-8 py-2">
      <div className="flex items-center gap-4">
        <div className="flex-1"><Steps marks={marks} at={at} /></div>
        {left && <span className="tabular text-sm font-semibold text-brand-600">{left}</span>}
        <span className="tabular text-sm text-foreground-light">{at + 1}<span className="text-foreground-lighter">/{items.length}</span></span>
        <FocusButton className="-ml-2 -mr-2" />
      </div>
      <div className="flex flex-1 flex-col justify-center gap-8">
        <A.Question key={item.id} item={item} answered={answered} onAnswer={answer} />
        {/* 해설은 처음부터 안 보이게 자리를 잡아 둔다. 답이 나와도 문제가 밀리지 않는다 */}
        <div className={clsx("min-h-[9rem]", !shown && "invisible")} aria-hidden={!shown}>
          <div className={clsx("flex flex-col gap-4 rounded-xl border-l-4 bg-surface-100 p-5 sm:flex-row sm:items-end",
            ok ? "border-success" : "border-destructive")}>
            <div className="flex min-w-0 flex-1 flex-col gap-3">
              <span className={clsx("inline-flex size-8 items-center justify-center rounded-full text-white", ok ? "bg-success" : "bg-destructive")}>
                {ok ? <Check size={18} strokeWidth={3} /> : <X size={18} strokeWidth={3} />}
              </span>
              <A.Explain item={item} />
            </div>
            <button key={shown ? "on" : "off"} type="button" onClick={next} disabled={!shown} autoFocus={shown} aria-label="다음"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-brand px-6 text-white transition-colors hover:bg-brand-hover">
              <ArrowRight size={18} /><kbd className="rounded border border-white/40 px-1.5 text-[11px] font-normal text-white/80">Enter</kbd>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
