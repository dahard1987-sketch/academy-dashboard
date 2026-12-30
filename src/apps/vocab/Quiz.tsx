"use client";
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import clsx from "clsx";
import { ArrowRight, Check, X } from "lucide-react";
import type { Dir, VocabCard } from "@features/vocab";
import { hideWord } from "@core";
import { panelOpen } from "@ui";
import { AnswerInput } from "./AnswerInput";
import { answerOf, choicesFor, promptOf, typingOk } from "./engine";
import { muted, prefs } from "./prefs";
import { ding } from "./sfx";
import { Speak } from "./Speak";
import { announce, hush, say } from "./speech";
import "./motion.css";

/** brief: 익힌 만큼 줄인 뜻(줄이지 않으면 undefined). 답한 뒤에는 전체 뜻도 보인다 */
type Props = { card: VocabCard; pool: VocabCard[]; dir: Dir; onAnswer: () => void; brief: (c: VocabCard) => string | undefined };

const HOLD = 350;

/** 채점 순간 알림. 기록은 여기서 바로 남고, onAnswer는 화면을 다음 문제로 넘기기만 한다 */
export const Judged = createContext<(ok: boolean) => void>(() => undefined);

/** 맞으면 소리와 함께 잠깐 뒤 다음, 틀리면 정답을 보이고 Enter나 계속 버튼으로 다음.
 *  voice: 채점하면(맞든 틀리든) 정답을 한 번 읽어 줄 것. 맞혔을 때 약속(Promise)을 주면 끝날 때까지 기다린다(그동안도 Enter와 계속으로 넘어간다).
 *  copies: 틀리면 따라 써야 넘어간다(Enter로 건너뛰지 않는다) */
export function useFeedback(onAnswer: () => void, voice?: (ok: boolean) => Promise<void> | void, copies?: boolean) {
  const [ok, set] = useState<boolean | null>(null);
  const judged = useContext(Judged);
  const heard = useRef<Promise<void> | void>(undefined);
  const setOk = (v: boolean) => {
    set(v); judged(v); ding(v);
    if (prefs().sound && !muted()) heard.current = voice?.(v);
  };
  const next = () => { if (ok !== null) onAnswer(); };
  useEffect(() => {
    if (ok !== true) return;
    let live = true;
    void Promise.all([new Promise((r) => setTimeout(r, 650)), heard.current]).then(() => { if (live) onAnswer(); });
    return () => { live = false; };
  }, [ok, onAnswer]);
  useEffect(() => {
    if (ok === null || (copies && !ok)) return;
    const on = (e: KeyboardEvent) => { if (panelOpen()) return; if (e.key === "Enter" && !e.repeat && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); onAnswer(); } };
    const t = setTimeout(() => window.addEventListener("keydown", on), HOLD); // 답을 낸 Enter가 이어져 정답을 못 보고 넘어가지 않게
    return () => { clearTimeout(t); window.removeEventListener("keydown", on); };
  }, [ok, onAnswer, copies]);
  return { ok, setOk, next };
}

/** 푼 카드가 왼쪽으로 빠지는 잔상. 화면은 이미 다음 문제다 */
function leave(el: HTMLElement) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const r = el.getBoundingClientRect(), copy = el.cloneNode(true) as HTMLElement;
  copy.querySelectorAll("[data-continue]").forEach((x) => x.remove());
  copy.inert = true;
  copy.classList.add("vocab-leave");
  Object.assign(copy.style, { position: "fixed", left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, margin: "0", zIndex: "20", pointerEvents: "none" });
  copy.addEventListener("animationend", (e) => { if (e.target === copy) copy.remove(); });
  setTimeout(() => copy.remove(), 600);
  document.body.append(copy);
}

/** 문제 카드: 흰 카드 하나에 문제와 답. 답한 뒤(done)에는 들어오는 움직임을 끈다(안에 있는 계속 띠의 fixed가 어긋나지 않게) */
export function QCard({ card, children, speak, done, typed }: { /** 쓰는 문제: 손으로 쓰는 기기에서는 자판 위에 다 들어가게 낮춘다 */ typed?: boolean; card: VocabCard; children: ReactNode; speak?: boolean; done: boolean }) {
  const box = useRef<HTMLDivElement>(null), left = useRef(done);
  left.current = done;
  useLayoutEffect(() => { const el = box.current; return () => { if (el && left.current) leave(el); }; }, []);
  return (
    <div ref={box} data-keep className={clsx("relative flex flex-col gap-6 rounded-3xl border border-default bg-surface-100 p-6 shadow-sm sm:p-8 desk:p-12", typed && "touch:gap-3 touch:p-4", !done && "vocab-enter")}>
      {speak && <div className="absolute right-3 top-3"><Speak card={card} /></div>}
      {children}
    </div>
  );
}

/** 문제 글. full: 답한 뒤 보일 전체 뜻. 자리는 처음부터 잡아 둔다 */
function Prompt({ text, lang, full, open, typed }: { typed?: boolean; text: string; lang: "en" | "ko"; full?: string; open?: boolean }) {
  return (
    <div className={clsx("flex min-h-36 flex-col justify-center gap-2 py-4 big:min-h-52", typed && "touch:min-h-24 touch:py-1")}>
      <p lang={lang} className={clsx("leading-snug text-foreground", lang === "en" ? "text-4xl font-bold big:text-6xl" : text.length > 24 ? "text-xl font-semibold big:text-3xl" : "text-3xl font-bold big:text-5xl", typed && "touch:big:text-3xl")}>{text}</p>
      {full && full !== text && <p aria-hidden={!open} className={clsx("text-base text-foreground-light big:text-xl", !open && "invisible")}>{full}</p>}
    </div>
  );
}

const touch = () => window.matchMedia("(pointer: coarse)").matches;
/** 아래 띠: 계속. 손으로 누르는 기기에서는 쓰던 칸에서 초점을 뺏지 않는다(자판이 닫히지 않게). 답을 낸 Enter를 누르고 있어도 눌리지 않는다 */
export function Continue({ onNext }: { onNext: () => void }) {
  const born = useRef(performance.now());
  return (
    <div data-continue className="vocab-up fixed inset-x-0 bottom-0 z-30 border-t border-default bg-surface-100 pb-[var(--safe-b)]">
      <div className="mx-auto flex max-w-5xl justify-end px-4 py-3">
        <button type="button" onClick={onNext} onMouseDown={(e) => e.preventDefault()} onKeyDown={(e) => { if (e.repeat || performance.now() - born.current < HOLD) e.preventDefault(); }} autoFocus={!touch()} className="inline-flex h-12 items-center gap-2 rounded-xl bg-brand px-7 font-bold text-white hover:bg-brand-hover">
          계속<ArrowRight size={18} />
        </button>
      </div>
    </div>
  );
}

/** 보기 하나. mark: 채점 전 null */
export function OptionButton({ n, text, lang, mark, onClick }: { n: number; text: string; lang: "en" | "ko"; mark: "right" | "wrong" | "off" | null; onClick: () => void }) {
  // 앞 문제를 누른 자리에 마우스나 손가락 강조가 남아 이미 고른 것처럼 보이지 않게: 마우스를 실제로 움직인 뒤에만 강조
  const [near, setNear] = useState(false);
  return (
    <button type="button" data-land onClick={onClick} onPointerMove={(e) => { if (!near && e.pointerType === "mouse" && (e.movementX || e.movementY)) setNear(true); }} onPointerLeave={() => setNear(false)} disabled={mark !== null}
      className={clsx("flex min-h-16 items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left big:min-h-24 big:gap-4 big:px-6 transition duration-150 enabled:active:scale-[0.98]",
        mark === "right" ? "border-success bg-success/10" : mark === "wrong" ? "vocab-shake border-destructive bg-destructive/10" : mark ? "border-default opacity-50" : near ? "border-brand bg-brand/5" : "border-default bg-surface-100")}>
      <span className={clsx("tabular inline-flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold big:size-9 big:text-base",
        mark === "right" ? "bg-success text-white" : mark === "wrong" ? "bg-destructive text-white" : "bg-surface-200 text-foreground-lighter")}>
        {mark === "right" ? <Check size={16} strokeWidth={3} className="vocab-bump" /> : mark === "wrong" ? <X size={16} strokeWidth={3} /> : n}</span>
      <span lang={lang} className="text-base font-semibold text-foreground sm:text-lg big:text-2xl">{text}</span>
    </button>
  );
}

const clueOf = (c: VocabCard, brief: Props["brief"]) => { const b = brief(c); return b && hideWord(b, c.word); };
/** 객관식: 보기 4개, 숫자 키 1에서 4 */
export function Choice({ card, pool, dir, onAnswer, brief }: Props) {
  const clue = dir === "ko" ? clueOf(card, brief) : undefined;
  const label = (o: VocabCard) => (dir === "en" ? hideWord(brief(o) || answerOf(o, dir), o.word) : answerOf(o, dir));
  const options = useMemo(() => choicesFor(card, pool, dir, label), [card, pool, dir]); // eslint-disable-line react-hooks/exhaustive-deps -- 답한 뒤 보기가 다시 섞이지 않게
  // 영어를 보고 뜻을 고를 때는 문제가 뜨자마자 읽는다. 뜻을 보고 영어를 고를 때만 답한 뒤에(먼저 읽으면 답이 들린다)
  useEffect(() => { if (dir !== "en") return; announce(card, dir); return hush; }, [card, dir]);
  const { ok, setOk, next } = useFeedback(onAnswer, () => { if (dir !== "en") void say(card); });
  const [picked, setPicked] = useState<string | null>(null);
  const pick = (id: string) => { if (ok !== null) return; setPicked(id); setOk(id === card.id); };
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (panelOpen()) return; const n = Number(e.key); if (n >= 1 && n <= options.length) pick(options[n - 1].id); };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  });
  return (
    <QCard card={card} speak={dir === "en"} done={ok !== null}>
      <Prompt text={clue ?? promptOf(card, dir)} lang={dir} full={dir === "en" ? brief(card) && answerOf(card, dir) : clue && promptOf(card, dir)} open={ok !== null} />
      <div className="grid gap-3 sm:grid-cols-2">
        {options.map((o, i) => <OptionButton key={o.id} n={i + 1} text={label(o)} lang={dir === "en" ? "ko" : "en"} onClick={() => pick(o.id)}
          mark={ok === null ? null : o.id === card.id ? "right" : o.id === picked ? "wrong" : "off"} />)}
      </div>
      {ok === false && <Continue onNext={next} />}
    </QCard>
  );
}

/** 쓰기: 뜻 보고 영어 쓰기. 오타는 오답 */
export function Typing({ card, dir, onAnswer, brief }: Omit<Props, "pool">) {
  const clue = clueOf(card, brief);
  const { ok, setOk, next } = useFeedback(onAnswer, () => { void say(card); }, true);
  const [text, setText] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => { input.current?.focus({ preventScroll: true }); }, []); // 앞 문제의 칸이 빠지는 그 순간 옮겨 자판이 닫히지 않게
  const submit = () => { if (ok === null && text.trim()) setOk(typingOk(text, card.word)); };
  return (
    <QCard card={card} done={ok !== null} typed>
      <Prompt typed text={clue ?? promptOf(card, dir)} lang={dir} full={clue && promptOf(card, dir)} open={ok !== null} />
      <AnswerInput value={text} onChange={setText} onSubmit={submit} ok={ok} inputRef={input} answer={card.word} onCopied={next} />
    </QCard>
  );
}
