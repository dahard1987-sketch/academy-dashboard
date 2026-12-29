"use client";
import { useEffect, useImperativeHandle, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode, type Ref, type SyntheticEvent } from "react";
import clsx from "clsx";
import type { Dir, VocabCard } from "@features/vocab";
import { panelOpen } from "@ui";
import { Related } from "./Related";
import { displayMeaning } from "@features/vocab";
import "./motion.css";

/** 왼쪽으로 던짐 -1, 오른쪽으로 던짐 1 */
export type Side = -1 | 1;
export type DeckHandle = { toss: (side: Side) => void };
type Ghost = { id: number; card: VocabCard; dir: Dir; flipped: boolean; side: Side; x: number; width: number };

const FAR = 0.25;       // 폭의 이만큼 끌면 넘어간다
const FLICK = 0.5;      // 놓기 직전 속도(px/ms). 짧게 튕겨도 넘어간다
const FLICK_MIN = 30;
const WHEEL = 50;       // 터치패드 두 손가락 밀기가 이만큼 모이면 넘어간다
const WHEEL_REST = 150; // 이만큼 조용해야 다음 밀기(관성으로 여러 장 넘어가지 않게)
const tilt = (x: number) => Math.max(-6, Math.min(6, x / 40));
/** 멀리 끌수록 옅게 */
const faint = (x: number, w: number) => 1 - 0.6 * Math.min(1, Math.max(0, Math.abs(x) / w - 0.12) / 0.6);
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * 카드 더미(낱말카드, 미리보기 공용). 누르거나 Space로 뒤집고, 끌거나 튕기거나 화살표로 던진다. 뒤 카드가 끄는 만큼 올라온다.
 * turn이 바뀌면 새 카드. 던지면 onToss는 바로 한 번 부르고, 날아가는 카드는 잔상으로만 그린다.
 */
export function Deck({ ref, card, turn, dirOf, peek, onToss, onFlip, right, stamps, tools, className }: {
  ref?: Ref<DeckHandle>; card: VocabCard; turn: number;
  /** 그 차례에 그 카드의 앞면 */
  dirOf: (card: VocabCard, turn: number) => Dir;
  /** 그쪽으로 던지면 나올 카드 */
  peek: (side: Side) => VocabCard | undefined;
  onToss: (side: Side) => void;
  /** 뒤집는 순간(앞뒤 모두). 누르는 동작 안에서 불러야 휴대폰에서 소리가 난다 */
  onFlip?: () => void;
  /** 오른쪽 화살표 키가 던지는 쪽 */
  right: Side;
  /** 왼쪽 몰라요, 오른쪽 알아요 표시 */
  stamps?: boolean; tools?: Tools; className: string;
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
  const flipped = flippedAt === turn, dir = dirOf(card, turn);
  const width = () => box.current?.offsetWidth ?? 400;
  const near = (x: number) => Math.min(1, Math.abs(x) / (width() * FAR));

  const flip = () => { setFlippedAt(flipped ? null : turn); onFlip?.(); };
  const drop = () => { start.current = null; held.current = false; setDragging(false); setDx(0); };
  const toss = (side: Side) => {
    if (tossed.current === turn) return;
    tossed.current = turn;
    if (!still()) setGhosts((g) => [...g, { id: turn, card, dir, flipped, side, x: dx, width: width() }]);
    setFrom(near(dx));
    drop();
    onToss(side);
  };
  useImperativeHandle(ref, () => ({ toss }));

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target;
      if (panelOpen() || e.repeat || e.ctrlKey || e.metaKey || e.altKey || t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement) return;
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

  // 터치패드 두 손가락 밀기. 브라우저의 뒤로 가기를 막아야 해서 passive가 아닌 리스너로 단다
  const wheel = useRef({ sum: 0, done: false, t: 0 });
  const onWheel = (e: WheelEvent) => {
    if (e.ctrlKey || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    const w = wheel.current;
    if (e.timeStamp - w.t > WHEEL_REST) { w.sum = 0; w.done = false; }
    w.t = e.timeStamp;
    w.sum += e.deltaX;
    if (w.done || start.current || Math.abs(w.sum) < WHEEL) return;
    w.done = true;
    toss(w.sum > 0 ? -1 : 1);
  };
  const latest = useRef(onWheel);
  useEffect(() => { latest.current = onWheel; });
  useEffect(() => {
    const el = box.current, on = (e: WheelEvent) => latest.current(e);
    el?.addEventListener("wheel", on, { passive: false });
    return () => el?.removeEventListener("wheel", on);
  }, []);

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
      if (Math.abs(y) > Math.abs(x)) return; // 세로는 긴 뜻 읽기. 옆으로 꺾으면 그때부터 끈다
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
    <div className="-mx-4 overflow-x-clip px-4 xl:-mx-16 xl:px-16">
      <div ref={box} className={clsx("relative select-none", className)}>
        {under && (
          <div data-land aria-hidden className={clsx("pointer-events-none absolute inset-0 origin-bottom", !dragging && "transition-transform duration-200 ease-out motion-reduce:transition-none")}
            style={{ transform: `translateY(${10 * (1 - p)}px) scale(${0.95 + 0.05 * p})` }}>
            {/* 글자는 카드를 꽤 치운 뒤에만: 뒤집는 중간이나 옅어진 카드 너머로 다음 단어가 겹쳐 보이지 않게 */}
            <Face card={under} lang={dirOf(under, turn + 1)} hidden tools={tools} dim={dragging ? 1 - Math.min(1, Math.max(0, Math.abs(dx) / width() - 0.35) / 0.3) : 1} />
          </div>
        )}
        <div key={turn} data-land className={clsx("absolute inset-0 origin-bottom", turn > 0 && "vocab-rise")} style={{ "--y0": `${10 * (1 - from)}px`, "--s0": 0.95 + 0.05 * from } as CSSProperties}>
          <div role="button" tabIndex={0} aria-label="뒤집기" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={drop}
            // Safari는 손가락을 댈 때 안쪽 글자의 것이 올라온다. 카드 자신의 것만 본다
            onLostPointerCapture={(e) => { if (start.current && e.target === e.currentTarget) drop(); }}
            onClick={() => { if (!moved.current) flip(); }} onKeyDown={(e) => { if (e.key === "Enter" && !e.repeat) flip(); }}
            className={clsx("size-full cursor-pointer touch-pan-y rounded-3xl", !dragging && "transition-[transform,opacity] duration-200 ease-out motion-reduce:transition-none")}
            style={{ transform: dx ? `translateX(${dx}px) rotate(${tilt(dx)}deg)` : "translateX(0)", opacity: dx ? faint(dx, width()) : 1 }}>
            <Flip card={card} dir={dir} flipped={flipped} tools={tools} dim={stamps ? Math.min(1, near(dx) * 2) : 0} />
            {stamps && <Stamp side={dx < 0 ? -1 : 1} show={near(dx)} />}
          </div>
        </div>
        {ghosts.map((g) => (
          <div key={g.id} inert className="vocab-toss pointer-events-none absolute inset-0"
            onAnimationEnd={() => setGhosts((all) => all.filter((x) => x.id !== g.id))}
            style={{ "--x0": `${g.x}px`, "--r0": `${tilt(g.x)}deg`, "--x1": `${g.side * g.width * 1.1}px`, "--r1": `${g.side * 6}deg`, "--o0": faint(g.x, g.width) } as CSSProperties}>
            <Flip card={g.card} dir={g.dir} flipped={g.flipped} tools={tools} dim={stamps ? 1 : 0} />
            {stamps && <Stamp side={g.side} show={1} />}
          </div>
        ))}
      </div>
    </div>
  );
}

type Tools = (card: VocabCard) => ReactNode;
/** dim: 낱말을 감추는 정도(끄는 동안 답 글자가 그 자리에 뜬다) */
function Flip({ card, dir, flipped, tools, dim }: { card: VocabCard; dir: Dir; flipped: boolean; tools?: Tools; dim?: number }) {
  return (
    <div className="size-full [perspective:2000px]">
      <div className={clsx("relative size-full transition-transform duration-300 ease-in-out [transform-style:preserve-3d] motion-reduce:transition-none", flipped && "[transform:rotateX(180deg)]")}>
        <Face card={card} lang={dir} hidden={flipped} tools={tools} dim={dim} />
        <Face card={card} lang={dir === "en" ? "ko" : "en"} back hidden={!flipped} tools={tools} dim={dim} />
      </div>
    </div>
  );
}

/** 끄는 쪽의 답: 카드에 붙어 같은 각도로 기운다. 테두리가 물들고 낱말 자리에 글자가 뜬다 */
function Stamp({ side, show }: { side: Side; show: number }) {
  return (
    <span className={clsx("pointer-events-none absolute inset-0", side < 0 ? "text-destructive" : "text-success-600")} aria-hidden>
      <span className={clsx("absolute inset-0 rounded-3xl border-[3px]", side < 0 ? "border-destructive" : "border-success")} style={{ opacity: show }} />
      <span className="absolute inset-0 flex items-center justify-center text-4xl font-extrabold" style={{ opacity: Math.max(0, show * 2 - 1) }}>{side < 0 ? "몰라" : "알아"}</span>
    </span>
  );
}

/** 카드 한 면. tools(스피커, 별표)는 면에 붙어 카드와 함께 움직이고 뒤집힌다. 누르면 카드는 뒤집히지 않는다 */
function Face({ card, lang, back, hidden, dim = 0, tools }: { card: VocabCard; lang: Dir; back?: boolean; hidden?: boolean; dim?: number; tools?: Tools }) {
  const text = lang === "en" ? card.word : displayMeaning(card.meaning);
  const stop = (e: SyntheticEvent) => e.stopPropagation();
  return (
    <div inert={hidden} className={clsx("absolute inset-0 rounded-3xl border border-default bg-surface-100 shadow-sm [backface-visibility:hidden]", back && "[transform:rotateX(180deg)]")}>
      <div className="flex size-full flex-col items-center overflow-y-auto touch-pan-y p-8" style={{ opacity: 1 - dim }}>
        <span lang={lang} className={clsx("mt-auto whitespace-pre-line text-center leading-snug text-foreground",
          lang === "en" ? "text-4xl font-semibold big:text-6xl" : text.length > 24 ? "text-xl big:text-3xl" : "text-3xl big:text-5xl", (lang === "en" || text.length <= 24) && "big:leading-tight")}>
          {lang === "ko" ? text.replace(/;\s*/g, ";\n") : text}
        </span>
        {back && <Related card={card} />}
        <span className="mb-auto" />
      </div>
      {tools && <div onPointerDown={stop} onClick={stop} onKeyDown={stop} onMouseDown={(e) => e.preventDefault()}>{tools(card)}</div>}
    </div>
  );
}
