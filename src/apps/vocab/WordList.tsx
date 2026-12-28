"use client";
import { useState, type ReactNode } from "react";
import clsx from "clsx";
import { ChevronDown, Star } from "lucide-react";
import type { VocabCard } from "@features/vocab";
import { displayMeaning } from "@features/vocab";
import { Speak } from "./Speak";

/** 접힌 목록 한 줄 */
function Fold({ label, count, children }: { label: string; count: number; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="overflow-hidden rounded-2xl border border-default bg-surface-100">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex h-14 w-full items-center gap-2 px-5 text-[15px] font-bold text-foreground">
        {label}<span className="tabular font-semibold text-foreground-lighter">{count}</span>
        <ChevronDown size={18} className={clsx("ml-auto text-foreground-lighter transition-transform", open && "rotate-180")} />
      </button>
      {open && <ul className="divide-y divide-border border-t border-default">{children}</ul>}
    </div>
  );
}

export function WordList({ cards, starred, onStar }: { cards: VocabCard[]; starred: Set<string>; onStar: (id: string) => void }) {
  return (
    <Fold label="단어 목록" count={cards.length}>
      {cards.map((c) => (
        <li key={c.id} className="flex items-center gap-3 px-5 py-2">
          <span lang="en" className="w-32 shrink-0 break-words font-semibold text-foreground sm:w-40">{c.word}</span>
          <span className="min-w-0 flex-1 text-sm text-foreground-light">{displayMeaning(c.meaning)}</span>
          <Speak card={c} />
          <button type="button" onClick={() => onStar(c.id)} aria-label="별표" aria-pressed={starred.has(c.id)}
            className={clsx("inline-flex size-9 shrink-0 items-center justify-center rounded-full", starred.has(c.id) ? "text-warning" : "text-foreground-muted hover:text-foreground-light")}>
            <Star size={16} fill={starred.has(c.id) ? "currentColor" : "none"} />
          </button>
        </li>
      ))}
    </Fold>
  );
}

/** 이번 회 불규칙동사: 원형, 과거, 과거분사 */
export function VerbList({ cards }: { cards: VocabCard[] }) {
  return (
    <Fold label="불규칙동사" count={cards.length}>
      {cards.map((c) => (
        <li key={c.id} className="grid grid-cols-3 gap-3 px-5 py-2.5 text-foreground">
          <span className="font-semibold">{c.word}</span>
          {c.meaning.split(", ").map((x, i) => <span key={i} lang="en">{x}</span>)}
        </li>
      ))}
    </Fold>
  );
}
