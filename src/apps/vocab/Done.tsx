"use client";
import { ArrowLeft, RotateCcw } from "lucide-react";
import type { Result, VocabCard } from "@features/vocab";

/** 완료: 알고 있음 수, 어려웠던 단어, 틀린 것만 다시 */
export function Done({ results, cards, total, onRetry, onBack }: {
  results: Result[]; cards: VocabCard[]; total: number; onRetry: (ids: string[]) => void; onBack: () => void;
}) {
  const byId = new Map(cards.map((c) => [c.id, c]));
  const known = results.filter((r) => r.known).length;
  const hard = results.filter((r) => r.hard || !r.known);
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 py-6">
      <div className="flex items-end gap-3">
        <span className="tabular text-6xl font-semibold text-foreground">{known}</span>
        <span className="tabular pb-2 text-xl text-foreground-lighter">/ {total}</span>
      </div>
      <div className="flex h-2 overflow-hidden rounded-full bg-surface-300">
        <div className="bg-success" style={{ width: `${((known - hard.filter((r) => r.known).length) / total) * 100}%` }} />
        <div className="bg-warning" style={{ width: `${(hard.filter((r) => r.known).length / total) * 100}%` }} />
        <div className="bg-destructive" style={{ width: `${(hard.filter((r) => !r.known).length / total) * 100}%` }} />
      </div>
      {hard.length > 0 && (
        <ul className="divide-y divide-border rounded-xl border border-default bg-surface-100">
          {hard.map((r) => {
            const c = byId.get(r.card);
            return c && (
              <li key={r.card} className="flex items-baseline gap-4 px-4 py-2.5">
                <span className={r.known ? "size-2 shrink-0 rounded-full bg-warning" : "size-2 shrink-0 rounded-full bg-destructive"} />
                <span lang="en" className="w-40 shrink-0 font-medium text-foreground">{c.word}</span>
                <span className="min-w-0 text-sm text-foreground-light">{c.meaning}</span>
              </li>
            );
          })}
        </ul>
      )}
      <div className="flex gap-3">
        <button type="button" onClick={onBack} className="inline-flex h-12 items-center gap-2 rounded-lg border border-default bg-surface-100 px-5 text-foreground hover:bg-surface-200">
          <ArrowLeft size={18} />세트
        </button>
        {hard.length > 0 && (
          <button type="button" onClick={() => onRetry(hard.map((r) => r.card))} autoFocus
            className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-brand px-5 text-white hover:bg-brand-hover">
            <RotateCcw size={18} />틀린 것만 다시 <span className="tabular text-white/70">{hard.length}</span>
          </button>
        )}
      </div>
    </div>
  );
}
