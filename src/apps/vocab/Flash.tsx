"use client";
import { useEffect, useRef } from "react";
import clsx from "clsx";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { Dir, VocabCard } from "@features/vocab";
import { Deck, type DeckHandle, type Side } from "./Deck";
import { prefs } from "./prefs";
import { Speak } from "./Speak";
import { cue, hush, say } from "./speech";

/** 낱말카드: 왼쪽 몰라요, 오른쪽 알아요(버튼, 화살표 키, 끌기). 뒤집기와 던지기는 Deck */
export function Flash({ card, next, turn, dir, onSort }: { card: VocabCard; next?: VocabCard; turn: number; dir: Dir; onSort: (know: boolean) => void }) {
  const deck = useRef<DeckHandle>(null);
  useEffect(() => { cue(card); cue(next); }, [card, next]);
  useEffect(() => hush, []);
  const button = (side: Side) => (
    // 마우스로 눌러도 포커스를 가져가지 않는다: 이어서 Space를 누르면 뒤집기
    <button type="button" onMouseDown={(e) => e.preventDefault()} onKeyDown={(e) => { if (e.repeat) e.preventDefault(); }} onClick={() => deck.current?.toss(side)}
      className={clsx("inline-flex h-14 items-center justify-center gap-2 rounded-xl border-2 border-default bg-surface-100 font-bold text-foreground transition duration-150 active:scale-95 motion-reduce:transform-none",
        side < 0 ? "hover:border-destructive hover:text-destructive" : "hover:border-success hover:text-success")}>
      {side < 0 ? <><ArrowLeft size={18} />몰라요</> : <>알아요<ArrowRight size={18} /></>}
    </button>
  );
  return (
    <div className="flex flex-col gap-6">
      <Deck ref={deck} card={card} turn={turn} dir={dir} peek={() => next} onToss={(side) => { hush(); onSort(side > 0); }} onFlip={() => { if (prefs().sound) void say(card); }} right={1} stamps
        className="h-[min(52dvh,22rem)]"
        tools={<div className="absolute bottom-3 right-3" onMouseDown={(e) => e.preventDefault()}><Speak card={card} /></div>} />
      <div className="grid grid-cols-2 gap-3">{button(-1)}{button(1)}</div>
    </div>
  );
}
