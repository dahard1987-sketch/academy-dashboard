"use client";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { ArrowRight, Check, X } from "lucide-react";
import { FocusButton } from "@apps/shell";
import { panelOpen } from "@ui";
import { useClock } from "@features/study";
import type { AnyActivity, Config, Result } from "./types";

/** 문항별 칸: 맞음, 틀림, 지금, 아직 */
export function Steps({ marks, at }: { marks: (boolean | undefined)[]; at?: number }) {
  // 문항이 많으면 칸 대신 한 줄로 채운다
  if (marks.length > 30) {
    const part = (v: boolean) => `${(marks.filter((m) => m === v).length / marks.length) * 100}%`;
    return (
      <div className="flex h-1.5 overflow-hidden rounded-full bg-surface-300">
        <span className="bg-success transition-[width]" style={{ width: part(true) }} />
        <span className="bg-destructive transition-[width]" style={{ width: part(false) }} />
      </div>
    );
  }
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
 * 과제의 문항. 과제를 낸 뒤 문장이 줄거나 난이도가 옮겨져 모자라면 같은 활동의 다른 문항으로 채운다.
 * 제출은 낼 때 정한 수와 같아야 받아들인다(DB의 submit_attempt)
 */
export function drawItems(A: AnyActivity, config: Config, seed: number): { id: string }[] {
  const out = [...A.prepare(config, seed)] as { id: string }[], n = config.questionCount;
  for (const params of [{ ...config.params, points: [], levels: [] }, A.defaults.params]) {
    if (out.length >= n) break;
    const had = new Set(out.map((x) => x.id));
    out.push(...(A.prepare({ ...config, questionCount: Math.min(A.maxQuestions, n + out.length), params }, seed) as { id: string }[]).filter((x) => !had.has(x.id)).slice(0, n - out.length));
  }
  return out;
}

/** 실제로 푸는 순서. retry 활동은 틀린 문항을 다섯 문항 뒤에 다시 끼운다. 답만으로 정해져 새로고침해도 같다 */
const AGAIN = 6;
export function queueOf(A: AnyActivity, items: { id: string }[], answers: string[]) {
  const q = [...items];
  if (A.retry) answers.forEach((a, i) => { if (!A.grade(q[i], a)) q.splice(Math.min(i + AGAIN, q.length), 0, q[i]); });
  return q;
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
  const queue = queueOf(A, items, answers);
  const [at, setAt] = useState(() => Math.min(answers.length, queue.length - 1));
  const item = queue[at];
  const answered = answers[at];
  const clock = useClock(`${item.id}:${at}`);
  const marks = queue.map((x, i) => (answers[i] === undefined ? undefined : A.grade(x, answers[i])));
  /** 문항마다 처음 답과 마지막 답의 정오 */
  const first = new Map<string, boolean>(), last = new Map<string, boolean>();
  marks.forEach((m, i) => { if (m === undefined) return; const { id } = queue[i]; if (!first.has(id)) first.set(id, m); last.set(id, m); });
  const done = [...last.values()].filter(Boolean).length;

  const answer = (a: string) => { if (answered === undefined) onAnswer([...answers, a]); };
  const next = () => {
    const ms = spent + clock();
    if (at + 1 < queue.length) { onSpend(ms); setAt(at + 1); return; }
    const wrong = items.filter((x) => !first.get(x.id)).map((x) => x.id);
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
    <div className="mx-auto flex min-h-[calc(var(--screen,100dvh)-9rem)] w-full max-w-5xl flex-col gap-8 py-2">
      <div className="flex items-center gap-4">
        <div className="flex-1"><Steps marks={A.retry ? items.map((x) => last.get(x.id)) : marks} at={at} /></div>
        {left && <span className="tabular text-sm font-semibold text-brand-600">{left}</span>}
        <span className="tabular text-sm text-foreground-light">{A.retry ? done : at + 1}<span className="text-foreground-lighter">/{items.length}</span></span>
        <FocusButton className="-ml-2 -mr-2" />
      </div>
      <div className="flex flex-1 flex-col justify-center gap-8">
        <A.Question key={`${item.id}:${at}`} item={item} answered={answered} onAnswer={answer} />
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
            <button key={shown ? "on" : "off"} type="button" onClick={next} disabled={!shown} autoFocus={shown && !window.matchMedia("(pointer: coarse)").matches} aria-label="다음"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-brand px-6 text-white transition-colors hover:bg-brand-hover">
              <ArrowRight size={18} /><kbd className="rounded border border-white/40 px-1.5 text-[11px] font-normal text-white/80">Enter</kbd>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
