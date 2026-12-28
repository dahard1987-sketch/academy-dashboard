"use client";
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import clsx from "clsx";
import { ArrowRight, Check, X } from "lucide-react";
import type { Dir, VocabCard } from "@features/vocab";
import { answerOf, choicesFor, promptOf, typingOk } from "./engine";
import { Speak } from "./Speak";
import "./motion.css";

/** clue: 뜻 하나만 줄 때 그 뜻(뜻 보고 영어 문제). 답한 뒤에는 전체 뜻도 보인다 */
type Props = { card: VocabCard; pool: VocabCard[]; dir: Dir; onAnswer: () => void; clue?: string };

/** 채점 순간 알림. 기록은 여기서 바로 남고, onAnswer는 화면을 다음 문제로 넘기기만 한다 */
export const Judged = createContext<(ok: boolean) => void>(() => undefined);

/** 맞으면 잠깐 뒤 다음, 틀리면 정답을 보이고 Enter나 계속 버튼으로 다음 */
export function useFeedback(onAnswer: () => void) {
  const [ok, set] = useState<boolean | null>(null);
  const judged = useContext(Judged);
  const setOk = (v: boolean) => { set(v); judged(v); };
  const next = () => { if (ok !== null) onAnswer(); };
  useEffect(() => {
    if (ok !== true) return;
    const t = setTimeout(() => onAnswer(), 650);
    return () => clearTimeout(t);
  }, [ok, onAnswer]);
  useEffect(() => {
    if (ok !== false) return;
    const on = (e: KeyboardEvent) => { if (e.key === "Enter" && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); onAnswer(); } };
    const t = setTimeout(() => window.addEventListener("keydown", on), 50);
    return () => { clearTimeout(t); window.removeEventListener("keydown", on); };
  }, [ok, onAnswer]);
  return { ok, setOk, next };
}

/** 문제 카드: 흰 카드 하나에 문제와 답. 답한 뒤(done)에는 들어오는 움직임을 끈다(안에 있는 계속 띠의 fixed가 어긋나지 않게) */
export function QCard({ card, children, speak, done }: { card: VocabCard; children: ReactNode; speak?: boolean; done: boolean }) {
  return (
    <div className={clsx("relative flex flex-col gap-6 rounded-3xl border border-default bg-surface-100 p-6 shadow-sm sm:p-8", !done && "vocab-enter")}>
      {speak && <div className="absolute right-3 top-3"><Speak card={card} /></div>}
      {children}
    </div>
  );
}

function Prompt({ text, lang, full }: { text: string; lang: "en" | "ko"; full?: string }) {
  if (full && full !== text) return (
    <div className="flex flex-col gap-2 py-8">
      <p lang={lang} className="text-3xl font-bold leading-snug text-foreground">{text}</p>
      <p className="text-base text-foreground-light">{full}</p>
    </div>
  );
  return <p lang={lang} className={clsx("py-8 leading-snug text-foreground", lang === "en" ? "text-4xl font-bold" : text.length > 24 ? "text-xl font-semibold" : "text-3xl font-bold")}>{text}</p>;
}

/** 틀렸을 때 아래 띠: 계속 */
export function Continue({ onNext }: { onNext: () => void }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-default bg-surface-100">
      <div className="mx-auto flex max-w-2xl justify-end px-4 py-3">
        <button type="button" onClick={onNext} autoFocus className="inline-flex h-12 items-center gap-2 rounded-xl bg-brand px-7 font-bold text-white hover:bg-brand-hover">
          계속<ArrowRight size={18} />
        </button>
      </div>
    </div>
  );
}

/** 철자 차이: 편집 거리(인접 교환 포함)로 맞춰 정답에서 다른 글자 위치를 찾는다.
 *  거리가 정답 길이의 1/3 이하(최소 1)이고 답 길이가 정답의 2/3 이상일 때만. 아니면 null(많이 틀린 답엔 표시 없음) */
export function spellMarks(mine: string, answer: string): boolean[] | null {
  const a = mine.toLowerCase(), b = answer.toLowerCase(), la = a.length, lb = b.length;
  const d = Array.from({ length: la + 2 }, () => new Array<number>(lb + 2).fill(0));
  for (let i = la; i >= 0; i--) for (let j = lb; j >= 0; j--) {
    if (i === la || j === lb) { d[i][j] = la - i + lb - j; continue; }
    d[i][j] = Math.min(d[i + 1][j] + 1, d[i][j + 1] + 1, d[i + 1][j + 1] + (a[i] === b[j] ? 0 : 1));
    if (a[i] !== b[j] && a[i] === b[j + 1] && a[i + 1] === b[j]) d[i][j] = Math.min(d[i][j], d[i + 2][j + 2] + 1);
  }
  if (d[0][0] > Math.max(1, Math.floor(lb / 3)) || la * 3 < lb * 2) return null;
  const mark = new Array<boolean>(lb).fill(false);
  let i = 0, j = 0;
  while (i < la && j < lb) {
    if (a[i] === b[j] && d[i][j] === d[i + 1][j + 1]) { i++; j++; }
    else if (a[i] === b[j + 1] && a[i + 1] === b[j] && d[i][j] === d[i + 2][j + 2] + 1) { mark[j] = mark[j + 1] = true; i += 2; j += 2; }
    else if (d[i][j] === d[i + 1][j + 1] + 1) { mark[j] = true; i++; j++; }
    else if (d[i][j] === d[i][j + 1] + 1) { mark[j] = true; j++; }
    else i++;
  }
  for (; j < lb; j++) mark[j] = true;
  return mark;
}

/** 오답: 내 답 취소선, 아래 정답(거의 맞은 답이면 다른 글자만 보라 면) */
export function Fix({ mine, answer, lang = "en" }: { mine: string; answer: string; lang?: "en" | "ko" }) {
  const mark = useMemo(() => (lang === "en" && mine ? spellMarks(mine, answer) : null) ?? [], [mine, answer, lang]);
  return (
    <div className="flex flex-col gap-2">
      {mine && <span lang={lang} className="vocab-shake px-1 text-lg text-foreground-lighter line-through">{mine}</span>}
      <span lang={lang} className="rounded-xl border-2 border-success bg-success/10 px-4 py-3 text-xl font-bold text-foreground">
        {lang === "en" ? [...answer].map((ch, i) => <span key={i} className={clsx(mark[i] && ch.trim() && "rounded-sm bg-brand px-px text-white")}>{ch}</span>) : answer}
      </span>
    </div>
  );
}

/** 보기 하나. mark: 채점 전 null */
export function OptionButton({ n, text, lang, mark, pop, onClick }: { n: number; text: string; lang: "en" | "ko"; mark: "right" | "wrong" | "off" | null; pop?: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} disabled={mark !== null}
      className={clsx("flex min-h-16 items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left transition duration-150 enabled:active:scale-[0.98]",
        mark === "right" ? clsx("border-success bg-success/10", pop && "vocab-pop") : mark === "wrong" ? "vocab-shake border-destructive bg-destructive/10" : mark ? "border-default opacity-50" : "border-default bg-surface-100 hover:border-brand hover:bg-brand/5")}>
      <span className={clsx("tabular inline-flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold",
        mark === "right" ? "bg-success text-white" : mark === "wrong" ? "bg-destructive text-white" : "bg-surface-200 text-foreground-lighter")}>
        {mark === "right" ? <Check size={16} strokeWidth={3} className="vocab-bump" /> : mark === "wrong" ? <X size={16} strokeWidth={3} /> : n}</span>
      <span lang={lang} className="text-base font-semibold text-foreground sm:text-lg">{text}</span>
    </button>
  );
}

/** 객관식: 보기 4개, 숫자 키 1에서 4 */
export function Choice({ card, pool, dir, onAnswer, clue }: Props) {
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
    <QCard card={card} speak={dir === "en"} done={ok !== null}>
      <Prompt text={clue ?? promptOf(card, dir)} lang={dir} full={clue && ok !== null ? promptOf(card, dir) : undefined} />
      <div className="grid gap-3 sm:grid-cols-2">
        {options.map((o, i) => <OptionButton key={o.id} n={i + 1} text={answerOf(o, dir)} lang={dir === "en" ? "ko" : "en"} onClick={() => pick(o.id)} pop={ok === true}
          mark={ok === null ? null : o.id === card.id ? "right" : o.id === picked ? "wrong" : "off"} />)}
      </div>
      {ok === false && <Continue onNext={next} />}
    </QCard>
  );
}

/** 쓰기: 뜻 보고 영어 쓰기. 오타는 오답 */
export function Typing({ card, dir, onAnswer, clue }: Omit<Props, "pool">) {
  const { ok, setOk, next } = useFeedback(onAnswer);
  const [text, setText] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { input.current?.focus(); }, []);
  const submit = () => { if (ok === null && text.trim()) setOk(typingOk(text, card.word)); };
  return (
    <QCard card={card} done={ok !== null}>
      <Prompt text={clue ?? promptOf(card, dir)} lang={dir} full={clue && ok === false ? promptOf(card, dir) : undefined} />
      {ok === false ? <Fix mine={text.trim()} answer={card.word} /> : <AnswerInput value={text} onChange={setText} onSubmit={submit} ok={ok} inputRef={input} />}
      {ok === false && <Continue onNext={next} />}
    </QCard>
  );
}

/** 영어 입력칸(쓰기, 듣기 공용). Enter로 제출 */
export function AnswerInput({ value, onChange, onSubmit, ok, inputRef }: {
  value: string; onChange: (v: string) => void; onSubmit: () => void; ok: boolean | null; inputRef: React.RefObject<HTMLInputElement | null>;
}) {
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit(); }} className="flex gap-2">
      <input ref={inputRef} value={value} onChange={(e) => onChange(e.target.value)} readOnly={ok !== null} lang="en"
        autoCapitalize="off" autoComplete="off" autoCorrect="off" spellCheck={false} aria-label="영어"
        className={clsx("h-14 min-w-0 flex-1 rounded-xl border-2 bg-surface-100 px-4 text-xl font-semibold text-foreground outline-none focus-visible:shadow-none",
          ok === true ? "vocab-pop border-success bg-success/10" : "border-default focus:border-brand")} />
      <button type="submit" disabled={ok !== null || !value.trim()} aria-label="확인"
        className="inline-flex size-14 shrink-0 items-center justify-center rounded-xl bg-brand text-white hover:bg-brand-hover disabled:opacity-40">
        <ArrowRight size={20} />
      </button>
    </form>
  );
}
