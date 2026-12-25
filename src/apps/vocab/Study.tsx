"use client";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Shuffle, Square } from "lucide-react";
import type { Mode, Result, Run, VocabCard } from "@features/vocab";
import { examplesOf, flashSort, isDone, modeLabel, quizAnswer, shuffleQueue } from "./engine";
import { useRun } from "./useRun";
import { Flash } from "./Flash";
import { Choice, Typing } from "./Quiz";
import { ExampleQuiz } from "./ExampleQuiz";

/** 한 회차 풀이. 다 하거나 그만두면 onDone(결과) */
export function Study({ run, cards, user, onDone, onExit, onConflict }: {
  run: Run; cards: VocabCard[]; user: string;
  onDone: (r: Result[]) => void; onExit: () => void; onConflict: () => void;
}) {
  const byId = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);
  const pool = useMemo(() => cards, [cards]);
  const alive = useMemo(() => new Set(cards.map((c) => c.id)), [cards]);
  const { state, update, finish, saveError, retry } = useRun(run, user, alive, onConflict);
  const [ending, setEnding] = useState(false);
  const mode = run.mode as Mode;
  const dir = mode === "typing" || mode === "example" ? "ko" : (run.dir as "en" | "ko");
  const total = run.cards.length;
  const done = state.known.length;
  const card = byId.get(state.queue[0]);

  const end = async () => {
    if (ending) return;
    setEnding(true);
    const r = await finish();
    setEnding(false);
    if (r) onDone(r.results);
  };

  const finished = isDone(state) || !card;
  useEffect(() => { if (finished) void end(); }, [finished]); // eslint-disable-line react-hooks/exhaustive-deps

  if (finished) {
    return (
      <div className="flex min-h-[50dvh] items-center justify-center">
        {saveError ? <button type="button" onClick={() => void end()} className="rounded-lg bg-brand px-5 py-3 text-white">저장 다시</button>
          : <span className="size-6 animate-spin rounded-full border-2 border-brand border-t-transparent" />}
      </div>
    );
  }

  const answered = (ok: boolean) => update(quizAnswer(state, card.id, ok));
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-9rem)] w-full max-w-2xl flex-col gap-6 py-2">
      <div className="flex items-center gap-3">
        <button type="button" onClick={onExit} aria-label="세트로" className="inline-flex size-9 items-center justify-center rounded-lg text-foreground-light hover:bg-surface-200"><ArrowLeft size={18} /></button>
        <span className="text-sm font-medium text-foreground">{modeLabel[mode]}</span>
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-300">
          <div className="h-full rounded-full bg-success transition-[width] duration-300" style={{ width: `${(done / total) * 100}%` }} />
        </div>
        <span className="tabular text-sm text-foreground-light">{done}<span className="text-foreground-lighter">/{total}</span></span>
        <button type="button" onClick={() => update(shuffleQueue(state))} aria-label="섞기" title="섞기" className="inline-flex size-9 items-center justify-center rounded-lg text-foreground-light hover:bg-surface-200"><Shuffle size={16} /></button>
        <button type="button" onClick={() => void end()} aria-label="끝내기" title="끝내기" className="inline-flex size-9 items-center justify-center rounded-lg text-foreground-light hover:bg-surface-200"><Square size={15} /></button>
      </div>
      {mode === "flash" && (
        <div className="flex gap-4 text-sm">
          <span className="inline-flex items-center gap-1.5 text-destructive"><span className="tabular rounded-md border border-destructive/40 px-2 font-semibold">{Object.keys(state.misses).filter((id) => !state.known.includes(id)).length}</span>학습 중</span>
          <span className="ml-auto inline-flex items-center gap-1.5 text-success">알고 있음<span className="tabular rounded-md border border-success/40 px-2 font-semibold">{done}</span></span>
        </div>
      )}
      {saveError && <button type="button" onClick={() => void retry()} className="self-start rounded-md border border-destructive/40 px-2 py-1 text-xs text-destructive">저장 안 됨</button>}
      <div className="flex flex-1 flex-col justify-center">
        {mode === "flash" && <Flash key={`${card.id}-${state.answered}`} card={card} dir={dir} onSort={(k) => update(flashSort(state, card.id, k))} />}
        {mode === "choice" && <Choice key={`${card.id}-${state.answered}`} card={card} pool={pool} dir={dir} onAnswer={answered} />}
        {mode === "typing" && <Typing key={`${card.id}-${state.answered}`} card={card} dir={dir} onAnswer={answered} />}
        {mode === "example" && (examplesOf(card).length ? <ExampleQuiz key={`${card.id}-${state.answered}`} card={card} onAnswer={answered} />
          : <Typing key={`${card.id}-${state.answered}`} card={card} dir="ko" onAnswer={answered} />)}
      </div>
    </div>
  );
}
