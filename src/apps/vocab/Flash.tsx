"use client";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { Dir, VocabCard } from "@features/vocab";
import { Related } from "./Related";
import { Speak } from "./Speak";
import { displayMeaning } from "./senses";

/** 낱말카드 한 장: 눌러서 위아래로 뒤집기, 왼쪽 몰라요, 오른쪽 알아요(버튼, 화살표 키, 끌기). Space 뒤집기 */
export function Flash({ card, dir, onSort }: { card: VocabCard; dir: Dir; onSort: (know: boolean) => void }) {
  const [flipped, setFlipped] = useState(false);
  const [dx, setDx] = useState(0);
  const [leaving, setLeaving] = useState<0 | 1 | -1>(0);
  const start = useRef<number | null>(null);
  const moved = useRef(false);

  const sort = (know: boolean) => {
    if (leaving) return;
    setLeaving(know ? 1 : -1);
    setTimeout(() => { onSort(know); }, 180);
  };

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === " ") { e.preventDefault(); setFlipped((f) => !f); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); sort(false); }
      else if (e.key === "ArrowRight") { e.preventDefault(); sort(true); }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  });

  const front = dir === "en" ? card.word : displayMeaning(card.meaning);
  const back = dir === "en" ? displayMeaning(card.meaning) : card.word;
  const x = leaving ? leaving * 480 : dx;
  const hint = Math.min(1, Math.abs(dx) / 120);

  return (
    <div className="flex flex-col gap-5">
      <div className="relative h-[min(52dvh,22rem)] select-none [perspective:1200px]"
        onPointerDown={(e) => { start.current = e.clientX; moved.current = false; (e.target as Element).setPointerCapture?.(e.pointerId); }}
        onPointerMove={(e) => { if (start.current === null) return; const d = e.clientX - start.current; if (Math.abs(d) > 6) moved.current = true; setDx(d); }}
        onPointerUp={() => {
          const d = dx; start.current = null; setDx(0);
          if (Math.abs(d) > 110) sort(d > 0); else if (!moved.current) setFlipped((f) => !f);
        }}
        onPointerCancel={() => { start.current = null; setDx(0); }}>
        <div className={clsx("relative size-full cursor-pointer", start.current === null && "transition-transform duration-200 ease-out")}
          style={{ transform: `translateX(${x}px) rotate(${x / 30}deg)`, opacity: leaving ? 0 : 1 }}>
          <div className={clsx("relative size-full transition-transform duration-300 [transform-style:preserve-3d]", flipped && "[transform:rotateX(180deg)]")}>
            <Face text={front} lang={dir === "en" ? "en" : "ko"} />
            <Face text={back} lang={dir === "en" ? "ko" : "en"} back={card} />
          </div>
          <span className="pointer-events-none absolute left-5 top-5 rounded-md border-2 border-destructive px-2 py-0.5 text-sm font-semibold text-destructive"
            style={{ opacity: dx < 0 ? hint : 0 }}>몰라요</span>
          <span className="pointer-events-none absolute right-5 top-5 rounded-md border-2 border-success px-2 py-0.5 text-sm font-semibold text-success"
            style={{ opacity: dx > 0 ? hint : 0 }}>알아요</span>
        </div>
        <div className="absolute bottom-3 right-3" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
          <Speak card={card} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={() => sort(false)}
          className="inline-flex h-14 items-center justify-center gap-2 rounded-xl border-2 border-default bg-surface-100 font-bold text-foreground transition-colors hover:border-destructive hover:text-destructive">
          <ArrowLeft size={18} />몰라요
        </button>
        <button type="button" onClick={() => sort(true)}
          className="inline-flex h-14 items-center justify-center gap-2 rounded-xl border-2 border-default bg-surface-100 font-bold text-foreground transition-colors hover:border-success hover:text-success">
          알아요<ArrowRight size={18} />
        </button>
      </div>
    </div>
  );
}

function Face({ text, lang, back }: { text: string; lang: "en" | "ko"; back?: VocabCard }) {
  return (
    <div className={clsx("absolute inset-0 flex flex-col items-center overflow-y-auto rounded-2xl border border-default bg-surface-100 p-8 shadow-sm [backface-visibility:hidden]",
      back && "[transform:rotateX(180deg)]")}>
      <span lang={lang} className={clsx("mt-auto whitespace-pre-line text-center leading-snug text-foreground",
        lang === "en" ? "text-4xl font-semibold" : text.length > 24 ? "text-xl" : "text-3xl")}>
        {lang === "ko" ? text.replace(/;\s*/g, ";\n") : text}
      </span>
      {back && <Related card={back} />}
      <span className="mb-auto" />
    </div>
  );
}
