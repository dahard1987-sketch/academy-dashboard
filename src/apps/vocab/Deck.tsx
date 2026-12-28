"use client";
import { useEffect, useImperativeHandle, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode, type Ref } from "react";
import clsx from "clsx";
import type { Dir, VocabCard } from "@features/vocab";
import { Related } from "./Related";
import { displayMeaning } from "./senses";
import "./motion.css";

/** 왼쪽으로 던짐 -1, 오른쪽으로 던짐 1 */
export type Side = -1 | 1;
export type DeckHandle = { toss: (side: Side) => void };
type Ghost = { id: number; card: VocabCard; flipped: boolean; side: Side; x: number; width: number };

const FAR = 0.25;       // 폭의 이만큼 끌면 넘어간다
const FLICK = 0.5;      // 놓기 직전 속도(px/ms). 짧게 튕겨도 넘어간다
const FLICK_MIN = 30;
const tilt = (x: number) => Math.max(-10, Math.min(10, x / 24));
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * 카드 더미(낱말카드, 미리보기 공용). 누르거나 Space로 뒤집고, 끌거나 튕기거나 화살표로 던진다. 뒤 카드가 끄는 만큼 올라온다.
 * turn이 바뀌면 새 카드. 던지면 onToss는 바로 한 번 부르고, 날아가는 카드는 잔상으로만 그린다.
 */
export function Deck({ ref, card, turn, dir, peek, onToss, onFlip, right, stamps, tools, className }: {
  ref?: Ref<DeckHandle>; card: VocabCard; turn: number; dir: Dir;
  /** 그쪽으로 던지면 나올 카드 */
  peek: (side: Side) => VocabCard | undefined;
  onToss: (side: Side) => void;
  /** 뒤집는 순간(앞뒤 모두). 누르는 동작 안에서 불러야 휴대폰에서 소리가 난다 */
  onFlip?: () => void;
  /** 오른쪽 화살표 키가 던지는 쪽 */
  right: Side;
  /** 왼쪽 몰라요, 오른쪽 알아요 표시 */
  stamps?: boolean; tools?: ReactNode; className: string;
}) {
  const [flippedAt, setFlippedAt] = useState<number | null>(null);
  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [ghosts, setGhosts] = useState<Ghost[]>([]);
  const [from, setFrom] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const start = useRef<{ id: number; x: number; y: number } | null>(null);
  const trail = useRef<{ t: number; x: number }[]>([]);
  const moved = useRef(false);
  const held = useRef(false); // dragging과 같은 값. 다시 그리기 전에 손을 떼도 맞게
  const tossed = useRef<number | null>(null);
  const flipped = flippedAt === turn;
  const width = () => box.current?.offsetWidth ?? 400;
  const near = (x: number) => Math.min(1, Math.abs(x) / (width() * FAR));

  const flip = () => { setFlippedAt(flipped ? null : turn); onFlip?.(); };
  const drop = () => { start.current = null; held.current = false; setDragging(false); setDx(0); };
  const toss = (side: Side) => {
    if (tossed.current === turn) return;
    tossed.current = turn;
    if (!still()) setGhosts((g) => [...g, { id: turn, card, flipped, side, x: dx, width: width() }]);
    setFrom(near(dx));
    drop();
    onToss(side);
  };
  useImperativeHandle(ref, () => ({ toss }));

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target;
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement) return;
      if (e.key === " ") {
        // Tab으로 고른 버튼의 Space는 그 버튼 것
        if (t instanceof HTMLButtonElement || t instanceof HTMLAnchorElement) return;
        e.preventDefault(); flip();
      } else if (e.key === "ArrowRight") { e.preventDefault(); toss(right); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); toss(right === 1 ? -1 : 1); }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  });

  const down = (e: PointerEvent) => {
    if (e.button !== 0 || start.current) return;
    start.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    trail.current = [{ t: e.timeStamp, x: e.clientX }];
    moved.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    const s = start.current;
    if (!s || s.id !== e.pointerId) return;
    const x = e.clientX - s.x, y = e.clientY - s.y;
    if (!held.current) {
      if (Math.max(Math.abs(x), Math.abs(y)) < 8) return;
      moved.current = true;
      if (Math.abs(y) > Math.abs(x)) { start.current = null; return; } // 세로는 긴 뜻 읽기
      held.current = true;
      setDragging(true);
    }
    trail.current = [...trail.current.filter((p) => e.timeStamp - p.t < 80), { t: e.timeStamp, x: e.clientX }];
    setDx(x);
  };
  const up = (e: PointerEvent) => {
    const s = start.current;
    if (!s || s.id !== e.pointerId) return;
    if (!held.current) { start.current = null; return; }
    const x = e.clientX - s.x, side: Side = x < 0 ? -1 : 1;
    const p = trail.current.find((q) => e.timeStamp - q.t < 80);
    const speed = p && e.timeStamp > p.t ? (e.clientX - p.x) / (e.timeStamp - p.t) : 0;
    const flick = Math.abs(x) >= FLICK_MIN && speed * side >= FLICK;
    // 넘길 만큼 끌었어도 놓기 직전에 되돌리는 중이면 그만둔 것
    if (flick || (Math.abs(x) > width() * FAR && speed * side > -FLICK)) toss(side); else drop();
  };

  const p = dragging ? near(dx) : 0;
  const under = peek(dx > 0 ? 1 : dx < 0 ? -1 : right);
  return (
    <div className="-mx-4 overflow-x-clip px-4 xl:-mx-32 xl:px-32">
      <div ref={box} className={clsx("relative select-none", className)}>
        {under && (
          <div aria-hidden className={clsx("pointer-events-none absolute inset-0 origin-bottom", !dragging && "transition-transform duration-200 ease-out motion-reduce:transition-none")}
            style={{ transform: `translateY(${10 * (1 - p)}px) scale(${0.95 + 0.05 * p})` }}>
            {/* 글자는 끄는 동안만: 뒤집는 중간에 다음 단어가 비치지 않게 */}
            <Face card={under} lang={dir} blank={!dragging} />
          </div>
        )}
        <div key={turn} className={clsx("absolute inset-0 origin-bottom", turn > 0 && "vocab-rise")} style={{ "--y0": `${10 * (1 - from)}px`, "--s0": 0.95 + 0.05 * from } as CSSProperties}>
          <div role="button" tabIndex={0} aria-label="뒤집기" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={drop} onLostPointerCapture={() => { if (start.current) drop(); }}
            onClick={() => { if (!moved.current) flip(); }} onKeyDown={(e) => { if (e.key === "Enter" && !e.repeat) flip(); }}
            className={clsx("size-full cursor-pointer touch-pan-y rounded-3xl", !dragging && "transition-transform duration-200 ease-out motion-reduce:transition-none")}
            style={{ transform: dx ? `translateX(${dx}px) rotate(${tilt(dx)}deg)` : "translateX(0)" }}>
            <Flip card={card} dir={dir} flipped={flipped} />
            {stamps && <Stamp side={dx < 0 ? -1 : 1} show={near(dx)} />}
          </div>
        </div>
        {ghosts.map((g) => (
          <div key={g.id} aria-hidden className="vocab-toss pointer-events-none absolute inset-0"
            onAnimationEnd={() => setGhosts((all) => all.filter((x) => x.id !== g.id))}
            style={{ "--x0": `${g.x}px`, "--r0": `${tilt(g.x)}deg`, "--x1": `${g.side * g.width * 1.1}px`, "--r1": `${g.side * 14}deg` } as CSSProperties}>
            <Flip card={g.card} dir={dir} flipped={g.flipped} />
            {stamps && <Stamp side={g.side} show={1} />}
          </div>
        ))}
        {tools}
      </div>
    </div>
  );
}

function Flip({ card, dir, flipped }: { card: VocabCard; dir: Dir; flipped: boolean }) {
  return (
    <div className="size-full [perspective:1200px]">
      <div className={clsx("relative size-full transition-transform duration-300 ease-out [transform-style:preserve-3d] motion-reduce:transition-none", flipped && "[transform:rotateY(180deg)]")}>
        <Face card={card} lang={dir} hidden={flipped} />
        <Face card={card} lang={dir === "en" ? "ko" : "en"} back hidden={!flipped} />
      </div>
    </div>
  );
}

function Stamp({ side, show }: { side: Side; show: number }) {
  return (
    <span className={clsx("pointer-events-none absolute top-5 rounded-md border-2 bg-surface-100 px-2 py-0.5 text-sm font-semibold",
      side < 0 ? "right-5 rotate-6 border-destructive text-destructive" : "left-5 -rotate-6 border-success text-success")}
      style={{ opacity: show }} aria-hidden>{side < 0 ? "몰라요" : "알아요"}</span>
  );
}

function Face({ card, lang, back, hidden, blank }: { card: VocabCard; lang: Dir; back?: boolean; hidden?: boolean; blank?: boolean }) {
  const text = lang === "en" ? card.word : displayMeaning(card.meaning);
  return (
    <div aria-hidden={hidden} className={clsx("absolute inset-0 flex flex-col items-center overflow-y-auto rounded-3xl border border-default bg-surface-100 p-8 shadow-sm [backface-visibility:hidden]",
      back && "[transform:rotateY(180deg)]")}>
      {!blank && <span lang={lang} className={clsx("mt-auto whitespace-pre-line text-center leading-snug text-foreground",
        lang === "en" ? "text-4xl font-semibold" : text.length > 24 ? "text-xl" : "text-3xl")}>
        {lang === "ko" ? text.replace(/;\s*/g, ";\n") : text}
      </span>}
      {back && <Related card={card} />}
      <span className="mb-auto" />
    </div>
  );
}
