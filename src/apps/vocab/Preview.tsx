"use client";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { ChevronLeft, ChevronRight, Shuffle, Star, Volume2, VolumeX } from "lucide-react";
import type { Dir, VocabCard } from "@features/vocab";
import { Deck, type DeckHandle } from "./Deck";
import { shuffle } from "./engine";
import { prefs, setPref, usePrefs } from "./prefs";
import { Speak } from "./Speak";
import { cue, hush, say } from "./speech";

const deal = (cards: VocabCard[]) => (prefs().shuffle ? shuffle(cards) : cards);

/** 세트 화면 미리보기 카드: 뒤집기, 왼쪽으로 던지면 다음, 오른쪽이면 이전, 별표. 아래 단추로 섞기와 자동 발음을 켜고 끈다(낱말카드에도 적용) */
export function Preview({ cards, dir, starred, onStar }: {
  cards: VocabCard[]; dir: Dir; starred: Set<string>; onStar: (id: string) => void;
}) {
  const { shuffle: mixed, sound } = usePrefs();
  const [order, setOrder] = useState(() => deal(cards));
  const [{ i, turn }, setAt] = useState({ i: 0, turn: 0 });
  const deck = useRef<DeckHandle>(null);
  const key = cards.map((c) => c.id).join();
  const restart = () => { setOrder(deal(cards)); setAt((a) => ({ i: 0, turn: a.turn + 1 })); };
  const seen = useRef(key);
  useEffect(() => { if (seen.current !== key) { seen.current = key; restart(); } }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const at = (d: number) => (i + d + order.length) % order.length;
  const c = order[i], next = order[at(1)];
  useEffect(() => { cue(c); cue(next); }, [c, next]);
  useEffect(() => hush, []);
  if (!c) return null;
  const round = "inline-flex size-12 items-center justify-center rounded-full border border-default bg-surface-100 text-foreground-light transition duration-150 hover:text-foreground active:scale-90 motion-reduce:transform-none";
  const toggle = (on: boolean) => clsx("inline-flex size-11 items-center justify-center rounded-full transition duration-150 active:scale-90 motion-reduce:transform-none", on ? "bg-brand/10 text-brand-600" : "text-foreground-muted hover:bg-surface-200");
  return (
    <div className="flex flex-col gap-6">
      <Deck ref={deck} card={c} turn={turn} dir={dir} right={-1} className="h-64 sm:h-72"
        peek={(side) => (order.length > 1 ? order[at(side < 0 ? 1 : -1)] : undefined)}
        onFlip={() => { if (sound) void say(c); }}
        onToss={(side) => { hush(); setAt({ i: at(side < 0 ? 1 : -1), turn: turn + 1 }); }}
        tools={
          <div className="absolute right-3 top-3 flex items-center" onMouseDown={(e) => e.preventDefault()}>
            <Speak card={c} />
            <button type="button" onClick={() => onStar(c.id)} aria-label="별표" aria-pressed={starred.has(c.id)}
              className={clsx("inline-flex size-9 items-center justify-center rounded-full transition duration-150 hover:bg-surface-200 active:scale-75 motion-reduce:transform-none", starred.has(c.id) ? "text-warning" : "text-foreground-light")}>
              <Star size={18} fill={starred.has(c.id) ? "currentColor" : "none"} />
            </button>
          </div>} />
      <div className="flex items-center justify-between" onMouseDown={(e) => e.preventDefault()}>
        <button type="button" onClick={() => { setPref("shuffle", !mixed); restart(); }} aria-label="섞기" aria-pressed={mixed} className={toggle(mixed)}><Shuffle size={18} /></button>
        <div className="flex items-center gap-4">
          <button type="button" onClick={() => deck.current?.toss(1)} aria-label="이전" className={round}><ChevronLeft size={20} /></button>
          <span className="tabular min-w-16 text-center text-sm font-semibold text-foreground-light">{i + 1} / {order.length}</span>
          <button type="button" onClick={() => deck.current?.toss(-1)} aria-label="다음" className={round}><ChevronRight size={20} /></button>
        </div>
        <button type="button" onClick={() => { setPref("sound", !sound); hush(); }} aria-label="자동 발음" aria-pressed={sound} className={toggle(sound)}>{sound ? <Volume2 size={18} /> : <VolumeX size={18} />}</button>
      </div>
    </div>
  );
}
