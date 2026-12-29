"use client";
import { useEffect, useRef } from "react";
import clsx from "clsx";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { VocabCard } from "@features/vocab";
import { CardTools } from "./CardTools";
import { Deck, type DeckHandle, type Side } from "./Deck";
import { faceOf, muted, prefs, usePrefs } from "./prefs";
import { Speak } from "./Speak";
import { announce, cue, hush, say } from "./speech";

/** 낱말카드: 왼쪽 몰라요, 오른쪽 알아요(버튼, 화살표 키, 끌기). 뒤집기와 던지기는 Deck */
export function Flash({ card, next, turn, onSort, onMix }: {
  card: VocabCard; next?: VocabCard; turn: number; onSort: (know: boolean) => void; onMix: (on: boolean) => void;
}) {
  const { face } = usePrefs();
  const dirOf = (c: VocabCard, t: number) => faceOf(face, c.id, t);
  const deck = useRef<DeckHandle>(null);
  useEffect(() => { cue(card); cue(next); }, [card, next]);
  useEffect(() => hush, []);
  // 던지는 동작 안에서 바로 읽는다(휴대폰). 첫 카드와 새 라운드의 첫 카드만 여기서
  const spoke = useRef(false);
  useEffect(() => { if (!spoke.current) announce(card, dirOf(card, turn)); spoke.current = false; }, [turn]); // eslint-disable-line react-hooks/exhaustive-deps
  const button = (side: Side) => (
    // 마우스로 눌러도 포커스를 가져가지 않는다: 이어서 Space를 누르면 뒤집기
    <button type="button" data-grade onMouseDown={(e) => e.preventDefault()} onKeyDown={(e) => { if (e.repeat) e.preventDefault(); }} onClick={() => deck.current?.toss(side)}
      className={clsx("inline-flex h-14 items-center big:h-16 big:text-xl justify-center gap-2 rounded-xl border-2 border-default bg-surface-100 font-bold text-foreground transition duration-150 active:scale-95 motion-reduce:transform-none",
        side < 0 ? "hover:border-destructive hover:text-destructive" : "hover:border-success hover:text-success")}>
      {side < 0 ? <><ArrowLeft size={18} />몰라</> : <>알아<ArrowRight size={18} /></>}
    </button>
  );
  return (
    <div className="flex flex-col gap-4">
      <CardTools onMix={onMix} />
      <Deck ref={deck} card={card} turn={turn} dirOf={dirOf} peek={() => next} onToss={(side) => { hush(); spoke.current = !!next; if (next) announce(next, dirOf(next, turn + 1)); onSort(side > 0); }} onFlip={() => { if (prefs().sound && !muted()) void say(card); }} right={1} stamps
        className="h-[min(52dvh,22rem)] big:h-[min(58dvh,34rem)]"
        tools={(c) => <div className="absolute bottom-3 right-3"><Speak card={c} /></div>} />
      <div className="mt-2 grid grid-cols-2 gap-3">{button(-1)}{button(1)}</div>
    </div>
  );
}
