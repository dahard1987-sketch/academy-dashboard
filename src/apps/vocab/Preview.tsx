"use client";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { ChevronLeft, ChevronRight, Star } from "lucide-react";
import type { VocabCard } from "@features/vocab";
import { CardTools } from "./CardTools";
import { Deck, type DeckHandle } from "./Deck";
import { shuffle } from "./engine";
import { faceOf, muted, prefs, usePrefs } from "./prefs";
import { Speak } from "./Speak";
import { announce, cue, hush, say } from "./speech";

const deal = (cards: VocabCard[]) => (prefs().shuffle ? shuffle(cards) : cards);

/** 세트 화면 미리보기 카드: 뒤집기, 왼쪽으로 던지면 다음, 오른쪽이면 이전, 별표. 위 단추(`CardTools`)는 낱말카드에도 적용 */
export function Preview({ cards, starred, onStar }: {
  cards: VocabCard[]; starred: Set<string>; onStar: (id: string) => void;
}) {
  const { face, sound } = usePrefs();
  const [order, setOrder] = useState(() => deal(cards));
  const [{ i, turn }, setAt] = useState({ i: 0, turn: 0 });
  const deck = useRef<DeckHandle>(null);
  const key = cards.map((c) => c.id).join();
  const restart = () => { setOrder(deal(cards)); setAt((a) => ({ i: 0, turn: a.turn + 1 })); };
  const seen = useRef(key);
  useEffect(() => { if (seen.current !== key) { seen.current = key; restart(); } }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const dirOf = (x: VocabCard, t: number) => faceOf(face, x.id, t);
  const at = (d: number) => (i + d + order.length) % order.length;
  const c = order[i], next = order[at(1)];
  useEffect(() => { cue(c); cue(next); }, [c, next]);
  useEffect(() => hush, []);
  if (!c) return null;
  const round = "inline-flex size-12 items-center justify-center rounded-full border border-default bg-surface-100 text-foreground-light transition duration-150 hover:text-foreground active:scale-90 motion-reduce:transform-none";
  return (
    <div className="flex flex-col gap-4">
      <CardTools onMix={restart} onFront={() => setAt((a) => ({ ...a, turn: a.turn + 1 }))} />
      <Deck ref={deck} card={c} turn={turn} dirOf={dirOf} right={-1} className="h-64 sm:h-72 big:h-[min(46dvh,26rem)]"
        peek={(side) => (order.length > 1 ? order[at(side < 0 ? 1 : -1)] : undefined)}
        onFlip={() => { if (sound && !muted()) void say(c); }}
        onToss={(side) => { const j = at(side < 0 ? 1 : -1); hush(); announce(order[j], dirOf(order[j], turn + 1)); setAt({ i: j, turn: turn + 1 }); }}
        tools={(x) => (
          <div className="absolute right-3 top-3 flex items-center">
            <Speak card={x} />
            <button type="button" onClick={() => onStar(x.id)} aria-label="별표" aria-pressed={starred.has(x.id)}
              className={clsx("inline-flex size-9 items-center justify-center rounded-full transition duration-150 hover:bg-surface-200 active:scale-75 motion-reduce:transform-none", starred.has(x.id) ? "text-warning" : "text-foreground-light")}>
              <Star size={18} fill={starred.has(x.id) ? "currentColor" : "none"} />
            </button>
          </div>)} />
      <div className="mt-2 flex items-center justify-center" onMouseDown={(e) => e.preventDefault()}>
        <div className="flex items-center gap-4">
          <button type="button" onClick={() => deck.current?.toss(1)} aria-label="이전" className={round}><ChevronLeft size={20} /></button>
          <span className="tabular min-w-16 text-center text-sm font-semibold text-foreground-light">{i + 1} / {order.length}</span>
          <button type="button" onClick={() => deck.current?.toss(-1)} aria-label="다음" className={round}><ChevronRight size={20} /></button>
        </div>
      </div>
    </div>
  );
}
