"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import type { VocabCard } from "@features/vocab";
import { panelOpen } from "@ui";
import { AnswerRow, LINE, SubmitMark } from "./AnswerInput";
import { Ghost, useCopy } from "./copy";
import { ding } from "./sfx";
import { Continue, OptionButton, QCard, useFeedback } from "./Quiz";
import { verbChoices, verbOf, verbOk } from "./plan";

type Props = { card: VocabCard; onAnswer: () => void };
/** 불규칙동사. 처음 보는 동사(fresh)는 보기에서 고르고(맞히면 onMet: 쓰기는 다른 동사들 뒤에), 그 뒤로는 과거와 과거분사 쓰기 */
export const VerbQuiz = ({ fresh, onMet, ...p }: Props & { fresh: boolean; onMet: () => void }) => (fresh ? <Pick {...p} onMet={onMet} /> : <Write {...p} />);

const Verb = ({ v }: { v: ReturnType<typeof verbOf> }) => (
  <p lang="en" className="py-6 text-4xl font-bold text-foreground touch:py-2 big:text-6xl">{v.base}{v.gloss && <span lang="ko" className="ml-3 text-lg font-semibold big:text-2xl text-foreground-light">{v.gloss}</span>}</p>
);

function Pick({ card, onAnswer, onMet }: Props & { onMet: () => void }) {
  const v = useMemo(() => verbOf(card), [card]);
  const options = useMemo(() => verbChoices(card), [card]);
  const { ok, setOk, next } = useFeedback(onAnswer);
  const [picked, setPicked] = useState<number | null>(null);
  const met = useRef(onMet);
  met.current = onMet;
  const pick = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    if (options[i].ok) ding(true); else setOk(false);
  };
  const right = picked !== null && options[picked].ok;
  useEffect(() => { if (!right) return; const t = setTimeout(() => met.current(), 650); return () => clearTimeout(t); }, [right]);
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (panelOpen()) return; const n = Number(e.key); if (n >= 1 && n <= options.length) pick(n - 1); };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  });
  return (
    <QCard card={card} done={picked !== null}>
      <Verb v={v} />
      <div className="grid gap-3 sm:grid-cols-2">
        {options.map((o, i) => <OptionButton key={o.text} n={i + 1} lang="en" text={o.text} onClick={() => pick(i)}
          mark={picked === null ? null : o.ok ? "right" : i === picked ? "wrong" : "off"} />)}
      </div>
      {ok === false && <Continue onNext={next} />}
    </QCard>
  );
}

function Write({ card, onAnswer }: Props) {
  const v = useMemo(() => verbOf(card), [card]);
  const { ok, setOk, next } = useFeedback(onAnswer, undefined, true);
  const [vals, setVals] = useState(["", ""]);
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  useLayoutEffect(() => { refs.current[0]?.focus({ preventScroll: true }); }, []);
  const answers = [v.p, v.pp], marks = answers.map((a, k) => verbOk(vals[k], a));
  // 틀린 칸만 흐린 정답 위에 따라 쓴다. 두 가지로 쓰는 답은 앞엣것
  const wrong = ok === false, copy = useCopy(answers.map((a, k) => (marks[k] ? null : a[0])), wrong, next), open = wrong ? copy.fits.indexOf(false) : -1;
  useLayoutEffect(() => { if (open >= 0) refs.current[open]?.focus({ preventScroll: true }); }, [open]);
  const submit = () => { if (ok === null && vals.every((x) => x.trim())) setOk(marks.every(Boolean)); };
  return (
    <QCard card={card} done={ok !== null} typed>
      <Verb v={v} />
      <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="flex items-end gap-4">
        {(["과거", "과거분사"] as const).map((label, k) => (
          <label key={label} className="min-w-0 flex-1 text-sm font-medium text-foreground-lighter big:text-lg">
            {label}
            <span className="relative block">
            <input data-land enterKeyHint={k === 0 || wrong ? "next" : "done"} ref={(el) => { refs.current[k] = el; }} value={wrong && !marks[k] ? copy.typed[k] : vals[k]} lang="en"
              onChange={(e) => { if (wrong && !marks[k]) copy.set(k, e.target.value); if (ok === null) setVals(vals.map((x, j) => (j === k ? e.target.value : x))); }}
              onKeyDown={(e) => { if (e.key === "Enter" && k === 0 && !vals[1].trim()) { e.preventDefault(); refs.current[1]?.focus(); } }}
              autoCapitalize="off" autoComplete="off" autoCorrect="off" spellCheck={false}
              className={clsx(LINE, ok === null ? "border-strong text-foreground focus:border-brand" : marks[k] ? "border-success text-success-600 caret-transparent" : clsx("vocab-shake text-transparent", copy.fits[k] ? "border-success caret-transparent" : "border-brand caret-brand"))} />
            {wrong && !marks[k] && <Ghost answer={answers[k][0]} typed={copy.typed[k]} done={copy.fits[k]} className="px-1 text-2xl font-semibold desk:text-4xl" />}
            {/* 답이 두 가지라는 표시. 쓰는 중에도 쓴 글자 뒤에 남고, 직접 빗금을 치면 사라진다 */}
            {ok === null && answers[k].length > 1 && !vals[k].includes("/") && (
              <span aria-hidden className="pointer-events-none absolute inset-0 flex items-center overflow-hidden whitespace-pre px-1 text-2xl font-semibold text-foreground-muted desk:text-4xl"><span className="invisible">{vals[k]}</span><span className={vals[k] ? "ml-1.5" : undefined}>/</span></span>
            )}
            </span>
            <AnswerRow show={wrong && !marks[k]}>{vals[k].trim()}{answers[k].length > 1 && <span className="ml-3 text-success-600">/ {answers[k].slice(1).join(" / ")}</span>}</AnswerRow>
          </label>
        ))}
        <span className="mb-10 shrink-0 desk:mb-14"><SubmitMark ok={copy.done || ok} disabled={!vals.every((x) => x.trim())} /></span>
      </form>
    </QCard>
  );
}
