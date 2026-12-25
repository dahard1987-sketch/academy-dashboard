"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { ArrowRight, Check, X } from "lucide-react";
import type { Dir, VocabCard } from "@features/vocab";
import { answerOf, choicesFor, promptOf, typingOk } from "./engine";
import { Speak } from "./Speak";

type Props = { card: VocabCard; pool: VocabCard[]; dir: Dir; onAnswer: (ok: boolean) => void };

/** 맞으면 잠깐 뒤 다음, 틀리면 정답을 보이고 Enter나 버튼으로 다음 */
export function useFeedback(onAnswer: (ok: boolean) => void) {
  const [ok, setOk] = useState<boolean | null>(null);
  const next = () => { if (ok !== null) onAnswer(ok); };
  useEffect(() => {
    if (ok !== true) return;
    const t = setTimeout(() => onAnswer(true), 650);
    return () => clearTimeout(t);
  }, [ok, onAnswer]);
  useEffect(() => {
    if (ok !== false) return;
    const on = (e: KeyboardEvent) => { if (e.key === "Enter" && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); onAnswer(false); } };
    const t = setTimeout(() => window.addEventListener("keydown", on), 50);
    return () => { clearTimeout(t); window.removeEventListener("keydown", on); };
  }, [ok, onAnswer]);
  return { ok, setOk, next };
}

function Prompt({ card, dir }: { card: VocabCard; dir: Dir }) {
  const t = promptOf(card, dir);
  return (
    <div className="flex min-h-40 items-center justify-center gap-2 rounded-2xl border border-default bg-surface-100 p-8">
      <span lang={dir === "en" ? "en" : "ko"} className={clsx("text-center leading-snug text-foreground", dir === "en" ? "text-4xl font-semibold" : t.length > 24 ? "text-xl" : "text-3xl")}>{t}</span>
      {dir === "en" && <Speak card={card} />}
    </div>
  );
}

export function Wrong({ card, dir, onNext }: { card: VocabCard; dir: Dir; onNext: () => void }) {
  return (
    <div className="flex items-center gap-4 rounded-xl border-l-4 border-destructive bg-surface-100 p-4">
      <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-destructive text-white"><X size={18} strokeWidth={3} /></span>
      <span lang={dir === "en" ? "ko" : "en"} className="min-w-0 flex-1 text-lg font-medium text-foreground">{answerOf(card, dir)}</span>
      <button type="button" onClick={onNext} autoFocus aria-label="다음"
        className="inline-flex h-11 items-center gap-2 rounded-lg bg-brand px-5 text-white hover:bg-brand-hover">
        <ArrowRight size={18} /><kbd className="rounded border border-white/40 px-1.5 text-[11px] text-white/80">Enter</kbd>
      </button>
    </div>
  );
}

/** 객관식: 보기 4개, 숫자 키 1에서 4. 처음엔 아무것도 고르지 않은 상태 */
export function Choice({ card, pool, dir, onAnswer }: Props) {
  const options = useMemo(() => choicesFor(card, pool, dir), [card, pool, dir]);
  const { ok, setOk, next } = useFeedback(onAnswer);
  const [picked, setPicked] = useState<string | null>(null);
  const pick = (id: string) => { if (ok !== null) return; setPicked(id); setOk(id === card.id); };
  useEffect(() => {
    const on = (e: KeyboardEvent) => { const n = Number(e.key); if (n >= 1 && n <= options.length) pick(options[n - 1].id); };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  });
  return (
    <div className="flex flex-col gap-5">
      <Prompt card={card} dir={dir} />
      <div className="grid gap-3 sm:grid-cols-2">
        {options.map((o, i) => {
          const show = ok !== null && (o.id === card.id || o.id === picked);
          return (
            <button key={o.id} type="button" onClick={() => pick(o.id)} disabled={ok !== null}
              className={clsx("flex min-h-14 items-center gap-3 rounded-lg border px-4 py-3 text-left transition-colors",
                show && o.id === card.id ? "border-success bg-success/10" : show ? "border-destructive bg-destructive/10" : "border-default bg-surface-100 hover:border-brand")}>
              <kbd className="text-xs text-foreground-lighter">{i + 1}</kbd>
              <span lang={dir === "en" ? "ko" : "en"} className="text-base text-foreground">{answerOf(o, dir)}</span>
              {show && o.id === card.id && <Check size={18} className="ml-auto text-success" />}
            </button>
          );
        })}
      </div>
      <div className="min-h-[4.5rem]">{ok === false && <Wrong card={card} dir={dir} onNext={next} />}</div>
    </div>
  );
}

/** 쓰기: 뜻 보고 영어 쓰기. 오타는 오답 */
export function Typing({ card, dir, onAnswer }: Omit<Props, "pool">) {
  const { ok, setOk, next } = useFeedback(onAnswer);
  const [text, setText] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { input.current?.focus(); }, []);
  const submit = () => { if (ok === null && text.trim()) setOk(typingOk(text, card.word)); };
  return (
    <div className="flex flex-col gap-5">
      <Prompt card={card} dir={dir} />
      <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="flex gap-2">
        <input ref={input} value={text} onChange={(e) => setText(e.target.value)} readOnly={ok !== null} lang="en"
          autoCapitalize="off" autoComplete="off" autoCorrect="off" spellCheck={false} aria-label="영어"
          className={clsx("h-14 min-w-0 flex-1 rounded-lg border bg-surface-100 px-4 text-xl text-foreground outline-none focus:border-brand",
            ok === true ? "border-success" : ok === false ? "border-destructive line-through decoration-destructive/60" : "border-default")} />
        <button type="submit" disabled={ok !== null || !text.trim()} aria-label="확인"
          className="inline-flex size-14 items-center justify-center rounded-lg bg-brand text-white hover:bg-brand-hover disabled:opacity-40">
          {ok === true ? <Check size={20} /> : <ArrowRight size={20} />}
        </button>
      </form>
      <div className="min-h-[4.5rem]">{ok === false && <Wrong card={card} dir="ko" onNext={next} />}</div>
    </div>
  );
}
