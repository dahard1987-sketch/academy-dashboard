"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { ArrowRight } from "lucide-react";
import type { VocabCard } from "@features/vocab";
import { Continue, OptionButton, QCard, useFeedback } from "./Quiz";
import { verbChoices, verbOf } from "./plan";

const same = (input: string, forms: string[]) => forms.includes(input.trim().toLowerCase());

/** 불규칙동사: 과거와 과거분사 쓰기. 처음 보는 동사(fresh)는 먼저 보기에서 고르고, 맞히면 바로 쓴다 */
export function VerbQuiz({ card, fresh, onAnswer }: { card: VocabCard; fresh: boolean; onAnswer: () => void }) {
  const v = useMemo(() => verbOf(card), [card]);
  const options = useMemo(() => (fresh ? verbChoices(card) : []), [card, fresh]);
  const { ok, setOk, next } = useFeedback(onAnswer);
  const [picked, setPicked] = useState<number | null>(null);
  const [stage, setStage] = useState<"pick" | "write">(fresh ? "pick" : "write");
  const [vals, setVals] = useState(["", ""]);
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  useEffect(() => { if (stage === "write") refs.current[0]?.focus(); }, [stage]);

  const pick = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    if (options[i].ok) setTimeout(() => setStage("write"), 600); else setOk(false);
  };
  useEffect(() => {
    if (stage !== "pick") return;
    const on = (e: KeyboardEvent) => { const n = Number(e.key); if (n >= 1 && n <= options.length) pick(n - 1); };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  });
  const marks = [same(vals[0], v.p), same(vals[1], v.pp)];
  const submit = () => { if (ok === null && vals.every((x) => x.trim())) setOk(marks.every(Boolean)); };
  const answers = [v.p, v.pp];

  return (
    <QCard card={card} done={ok !== null || picked !== null}>
      <div className="py-6">
        <p lang="en" className="text-4xl font-bold text-foreground">{v.base}{v.gloss && <span lang="ko" className="ml-3 text-lg font-semibold text-foreground-light">{v.gloss}</span>}</p>
      </div>
      {stage === "pick" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {options.map((o, i) => <OptionButton key={o.text} n={i + 1} lang="en" text={o.text} onClick={() => pick(i)}
            mark={picked === null ? null : o.ok ? "right" : i === picked ? "wrong" : "off"} pop={options[picked ?? 0]?.ok} />)}
        </div>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="flex items-end gap-2">
          {(["과거", "과거분사"] as const).map((label, k) => (
            <label key={label} className="min-w-0 flex-1 text-sm font-semibold text-foreground-light">
              {label}
              <input ref={(el) => { refs.current[k] = el; }} value={vals[k]} readOnly={ok !== null} lang="en" placeholder={answers[k].length > 1 ? "/" : undefined}
                onChange={(e) => setVals(vals.map((x, j) => (j === k ? e.target.value : x)))}
                onKeyDown={(e) => { if (e.key === "Enter" && k === 0 && !vals[1].trim()) { e.preventDefault(); refs.current[1]?.focus(); } }}
                autoCapitalize="off" autoComplete="off" autoCorrect="off" spellCheck={false}
                className={clsx("mt-1.5 h-14 w-full rounded-xl border-2 bg-surface-100 px-3 text-xl font-semibold text-foreground outline-none focus-visible:shadow-none",
                  ok === null ? "border-default focus:border-brand" : marks[k] ? "border-success bg-success/10" : "vocab-shake border-destructive bg-destructive/10 line-through")} />
            </label>
          ))}
          <button type="submit" disabled={ok !== null || !vals.every((x) => x.trim())} aria-label="확인"
            className="inline-flex size-14 shrink-0 items-center justify-center rounded-xl bg-brand text-white hover:bg-brand-hover disabled:opacity-40"><ArrowRight size={20} /></button>
        </form>
      )}
      {ok === false && stage === "write" && (
        <div className="flex gap-2 pr-16">
          {answers.map((a, k) => <span key={k} lang="en" className="min-w-0 flex-1 rounded-xl border-2 border-success bg-success/10 px-3 py-3 text-xl font-bold text-foreground">{a.join(" / ")}</span>)}
        </div>
      )}
      {ok === false && <Continue onNext={next} />}
    </QCard>
  );
}
