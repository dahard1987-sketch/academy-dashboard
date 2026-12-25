"use client";
import { useEffect, useMemo, useState } from "react";
import { Square, X } from "lucide-react";
import type { CardState, Mode, Result, Run, VocabCard } from "@features/vocab";
import { examplesOf, flashSort, isDone, markMuted, quizAnswer } from "./engine";
import { useRun } from "./useRun";
import { pick, rangeIndex, soloCandidates } from "./senses";
import { Flash } from "./Flash";
import { Choice, Typing } from "./Quiz";
import { ExampleQuiz } from "./ExampleQuiz";
import { hasAudio, ListenQuiz, muted } from "./ListenQuiz";

/** 한 회차 풀이. 다 하거나 그만두면 onDone(결과) */
export function Study({ run, cards, levels, user, onDone, onExit, onConflict }: {
  run: Run; cards: VocabCard[]; levels: CardState[]; user: string | null;
  onDone: (r: Result[]) => void; onExit: () => void; onConflict: () => void;
}) {
  const byId = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);
  const pool = useMemo(() => cards, [cards]);
  const alive = useMemo(() => new Set(cards.map((c) => c.id)), [cards]);
  const { state, update, finish, saveError, retry } = useRun(run, user, alive, onConflict);
  const [ending, setEnding] = useState(false);
  const [quiet, setQuiet] = useState(() => muted());
  const mode = run.mode as Mode;
  const dir = mode === "typing" || mode === "example" || mode === "listen" ? "ko" : (run.dir as "en" | "ko");
  const total = run.cards.length;
  const done = state.known.length;
  const card = byId.get(state.queue[0]);
  // 뜻 하나만 주기: 뜻 보고 영어 문제, 단계 2 이상이고 부채 0인 카드. 회차와 카드로 정해져 다시 나와도 같은 뜻
  const ix = useMemo(() => rangeIndex(cards), [cards]);
  const lv = useMemo(() => new Map(levels.map((s) => [s.card_id, s])), [levels]);
  const clueOf = (c: VocabCard) => {
    const s = lv.get(c.id);
    if (!(mode === "typing" || (mode === "choice" && dir === "ko")) || (s?.level ?? 0) < 2 || (s?.debt ?? 0) > 0) return undefined;
    const xs = soloCandidates(c, ix);
    return xs.length ? pick(xs, run.id + c.id) : undefined;
  };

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
  /** 듣기 회차인데 소리 없이 푼 카드: 단계가 덜 오른다 */
  const silent = (ok: boolean) => update(quizAnswer(markMuted(state, card.id), card.id, ok));
  const listen = mode === "listen" && !quiet && hasAudio(card);
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-9rem)] w-full max-w-2xl flex-col gap-6 pb-24 pt-2">
      <div className="flex items-center gap-3">
        <button type="button" onClick={onExit} aria-label="세트로" className="inline-flex size-10 items-center justify-center rounded-lg text-foreground-light hover:bg-surface-200"><X size={20} /></button>
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-300">
          <div className="h-full rounded-full bg-brand transition-[width] duration-300" style={{ width: `${(done / total) * 100}%` }} />
        </div>
        <span className="tabular text-sm font-bold text-foreground-light">{done}/{total}</span>
        <button type="button" onClick={() => void end()} aria-label="끝내기" title="끝내기" className="inline-flex size-10 items-center justify-center rounded-lg text-foreground-lighter hover:bg-surface-200"><Square size={15} /></button>
      </div>
      {saveError && <button type="button" onClick={() => void retry()} className="self-start rounded-md border border-destructive/40 px-2 py-1 text-xs text-destructive">저장 안 됨</button>}
      <div className="flex flex-1 flex-col justify-center">
        {mode === "flash" && <Flash key={`${card.id}-${state.answered}`} card={card} dir={dir} onSort={(k) => update(flashSort(state, card.id, k))} />}
        {mode === "choice" && <Choice key={`${card.id}-${state.answered}`} card={card} pool={pool} dir={dir} onAnswer={answered} clue={clueOf(card)} />}
        {mode === "typing" && <Typing key={`${card.id}-${state.answered}`} card={card} dir={dir} onAnswer={answered} clue={clueOf(card)} />}
        {mode === "example" && (examplesOf(card).length ? <ExampleQuiz key={`${card.id}-${state.answered}`} card={card} onAnswer={answered} />
          : <Typing key={`${card.id}-${state.answered}`} card={card} dir="ko" onAnswer={answered} />)}
        {mode === "listen" && (listen ? <ListenQuiz key={`${card.id}-${state.answered}`} card={card} onAnswer={answered} onMute={() => setQuiet(true)} />
          : <Typing key={`${card.id}-${state.answered}-q`} card={card} dir="ko" onAnswer={silent} />)}
      </div>
    </div>
  );
}
