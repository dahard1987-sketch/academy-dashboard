"use client";
import { useState, type ReactNode } from "react";
import clsx from "clsx";
import { Check, ChevronDown, Star } from "lucide-react";
import type { CardState, VocabCard } from "@features/vocab";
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

/** 단어 하나의 학습도: 세 칸 막대. 다 차면 초록 확인, 다시 볼 단어는 주황 점 */
function Mastery({ s }: { s?: CardState }) {
  const lv = s?.level ?? 0, weak = (s?.debt ?? 0) > 0;
  return (
    <span role="img" aria-label={`학습도 ${lv}/3${weak ? ", 다시 볼 단어" : ""}`} className="inline-flex w-14 shrink-0 items-center gap-1.5">
      <span className="flex h-5 items-end gap-0.5">{[1, 2, 3].map((i) => <span key={i} className={clsx("w-1.5 rounded-full", i === 1 ? "h-2" : i === 2 ? "h-3.5" : "h-5", i > lv ? "bg-surface-300" : lv === 3 ? "bg-success" : "bg-brand")} />)}</span>
      {weak ? <span className="size-2 rounded-full bg-warning" /> : lv === 3 && <Check size={15} strokeWidth={3} className="text-success-600" />}
    </span>
  );
}

export function WordList({ cards, state, starred, onStar }: { cards: VocabCard[]; state: Map<string, CardState>; starred: Set<string>; onStar: (id: string) => void }) {
  return (
    <Fold label="단어 목록" count={cards.length}>
      {cards.map((c) => (
        <li key={c.id} className="flex items-center gap-3 px-5 py-2">
          <Mastery s={state.get(c.id)} />
          <span lang="en" className="w-28 shrink-0 break-words font-semibold text-foreground sm:w-40">{c.word}</span>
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
