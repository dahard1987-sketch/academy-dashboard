"use client";
import { useEffect, useState } from "react";
import clsx from "clsx";
import { ChevronLeft, ChevronRight, Shuffle, Star } from "lucide-react";
import type { Dir, VocabCard } from "@features/vocab";
import { shuffle } from "./engine";
import { Related } from "./Related";
import { Speak } from "./Speak";
import { displayMeaning } from "./senses";

/** 세트 화면 미리보기 카드: 눌러서 뒤집기, 좌우로 넘기기, 섞기, 발음, 별표. 학습 기록은 남기지 않는다 */
export function Preview({ cards, dir, starred, onStar }: {
  cards: VocabCard[]; dir: Dir; starred: Set<string>; onStar: (id: string) => void;
}) {
  const [order, setOrder] = useState(cards);
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const key = cards.map((c) => c.id).join();
  useEffect(() => { setOrder(cards); setI(0); setFlipped(false); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const go = (d: number) => { setFlipped(false); setI((x) => (x + d + order.length) % order.length); };
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "ArrowLeft") go(-1); else if (e.key === "ArrowRight") go(1);
      else if (e.key === " ") { e.preventDefault(); setFlipped((f) => !f); }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  });
  const c = order[i];
  if (!c) return null;
  const show = flipped ? (dir === "en" ? "ko" : "en") : dir;
  const text = show === "en" ? c.word : displayMeaning(c.meaning);
  return (
    <div className="flex flex-col gap-3">
      <div role="button" tabIndex={0} onClick={() => setFlipped((f) => !f)} aria-label="뒤집기"
        className="relative flex h-64 cursor-pointer select-none flex-col items-center overflow-y-auto rounded-2xl border border-default bg-surface-100 p-8 shadow-sm sm:h-72">
        <span lang={show} className={clsx("mt-auto whitespace-pre-line text-center leading-snug text-foreground",
          show === "en" ? "text-4xl font-semibold" : text.length > 24 ? "text-xl" : "text-3xl")}>
          {show === "ko" ? text.replace(/;\s*/g, ";\n") : text}
        </span>
        {flipped && <Related card={c} />}
        <span className="mb-auto" />
        <div className="absolute right-3 top-3 flex items-center" onClick={(e) => e.stopPropagation()}>
          <Speak card={c} />
          <button type="button" onClick={() => onStar(c.id)} aria-label="별표" aria-pressed={starred.has(c.id)}
            className={clsx("inline-flex size-9 items-center justify-center rounded-full hover:bg-surface-200", starred.has(c.id) ? "text-warning" : "text-foreground-light")}>
            <Star size={18} fill={starred.has(c.id) ? "currentColor" : "none"} />
          </button>
        </div>
      </div>
      <div className="relative flex items-center justify-center gap-5">
        <button type="button" onClick={() => { setOrder(shuffle(order)); setI(0); setFlipped(false); }} aria-label="섞기"
          className="absolute left-0 inline-flex size-10 items-center justify-center rounded-full text-foreground-lighter hover:bg-surface-200 hover:text-foreground"><Shuffle size={17} /></button>
        <button type="button" onClick={() => go(-1)} aria-label="이전"
          className="inline-flex size-11 items-center justify-center rounded-full border border-default bg-surface-100 text-foreground-light hover:text-foreground"><ChevronLeft size={20} /></button>
        <span className="tabular min-w-16 text-center text-sm font-semibold text-foreground-light">{i + 1} / {order.length}</span>
        <button type="button" onClick={() => go(1)} aria-label="다음"
          className="inline-flex size-11 items-center justify-center rounded-full border border-default bg-surface-100 text-foreground-light hover:text-foreground"><ChevronRight size={20} /></button>
      </div>
    </div>
  );
}
