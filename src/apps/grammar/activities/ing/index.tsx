import { useEffect } from "react";
import clsx from "clsx";
import type { Activity } from "../../types";
import { rng, shuffle } from "../../rng";
import { ING_ITEMS } from "./data";
import type { IngAnswer, IngItem } from "./types";

const LABEL: Record<IngAnswer, string> = { gerund: "동명사", participle: "현재분사" };

/** "[Reading] books" → 앞, 표시 부분, 뒤 */
const split = (m: string) => { const a = m.indexOf("["), b = m.indexOf("]"); return [m.slice(0, a), m.slice(a + 1, b), m.slice(b + 1)] as const; };

/** text 안의 mark 부분만 굵게 */
function Emph({ text, mark }: { text: string; mark?: string }) {
  const i = mark ? text.indexOf(mark) : -1;
  if (!mark || i < 0) return <>{text}</>;
  return <>{text.slice(0, i)}<strong className="font-semibold text-brand-600">{mark}</strong>{text.slice(i + mark.length)}</>;
}

function Question({ item, answered, onAnswer }: { item: IngItem; answered?: IngAnswer; onAnswer: (a: IngAnswer) => void }) {
  const [pre, mark, post] = split(item.marked);
  const keys = ["gerund", "participle"] as const;
  useEffect(() => {
    if (answered) return;
    const on = (e: KeyboardEvent) => { const v = keys[Number(e.key) - 1]; if (v) onAnswer(v); };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  });
  return (
    <div className="flex flex-col gap-10">
      <p className="text-balance text-center text-3xl font-semibold leading-snug tracking-tight text-foreground sm:text-4xl">
        {pre}<span className="text-brand-600 underline decoration-brand decoration-4 underline-offset-8">{mark}</span>{post}
      </p>
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        {keys.map((v, i) => {
          const right = answered && v === item.answer, wrong = answered && v === answered && v !== item.answer;
          return (
            <button key={v} type="button" disabled={!!answered} onClick={() => onAnswer(v)}
              className={clsx("relative flex h-24 items-center justify-center rounded-xl border-2 text-xl font-semibold transition-[transform,border-color,color] duration-100 sm:h-28 sm:text-2xl",
                !answered && "border-control bg-surface-75 text-foreground hover:-translate-y-0.5 hover:border-brand hover:text-brand-600 active:translate-y-0",
                right && "border-success bg-success-200 text-success-600",
                wrong && "border-destructive bg-destructive-200 text-destructive-600",
                answered && !right && !wrong && "border-control text-foreground-lighter opacity-60")}>
              <kbd className="absolute left-3 top-3 rounded border border-current px-1.5 text-xs font-normal opacity-50">{i + 1}</kbd>
              {LABEL[v]}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Explain({ item }: { item: IngItem }) {
  return (
    <dl className="grid grid-cols-[3rem_1fr] gap-x-3 gap-y-2 text-[15px]">
      <dt className="text-foreground-lighter">정답</dt><dd className="text-foreground">{LABEL[item.answer]}</dd>
      <dt className="text-foreground-lighter">해석</dt><dd className="text-foreground"><Emph text={item.translation} mark={item.focus} /></dd>
      <dt className="text-foreground-lighter">설명</dt><dd className="text-foreground"><Emph text={item.explain} mark={item.explainFocus} /></dd>
    </dl>
  );
}

/** 동명사/현재분사. params.gerundCount개는 동명사, 나머지는 현재분사 */
export const ing: Activity<IngItem, IngAnswer> = {
  key: "ing",
  label: "동명사 / 현재분사",
  contentVersion: 1,
  maxQuestions: ING_ITEMS.length,
  defaults: { version: 1, questionCount: 10, passCorrect: 8, params: { gerundCount: 5 } },
  prepare: (config, seed) => {
    const next = rng(seed);
    const n = config.questionCount;
    const g = Math.min(n, Number(config.params?.gerundCount ?? Math.ceil(n / 2)));
    const pool = (a: IngAnswer) => shuffle(ING_ITEMS.filter((x) => x.answer === a), next);
    const [gs, ps] = [pool("gerund"), pool("participle")];
    // 한쪽 문항이 모자라면 다른 쪽으로 채운다(문항 수는 늘 n, 전체 문항 수까지)
    const gk = Math.min(gs.length, Math.max(g, n - ps.length));
    return shuffle([...gs.slice(0, gk), ...ps.slice(0, n - gk)], next);
  },
  grade: (item, a) => item.answer === a,
  Question,
  Explain,
};
