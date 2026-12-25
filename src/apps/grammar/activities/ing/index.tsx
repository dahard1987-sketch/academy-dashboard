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
  return (
    <div className="flex flex-col gap-6">
      <p className="text-center text-2xl leading-relaxed text-foreground sm:text-3xl">
        {pre}<span className="rounded bg-brand-200 px-1 font-semibold text-brand-600">{mark}</span>{post}
      </p>
      <div className="grid grid-cols-2 gap-3">
        {(["gerund", "participle"] as const).map((v) => (
          <button key={v} type="button" disabled={!!answered} onClick={() => onAnswer(v)}
            className={clsx("h-20 rounded-lg border text-lg transition-colors",
              !answered && "bg-surface-100 text-foreground hover:bg-surface-300",
              answered && v === item.answer && "border-2 border-success-500 bg-success-200 text-success-600",
              answered && v === answered && v !== item.answer && "border-2 border-destructive-500 bg-destructive-200 text-destructive-600",
              answered && v !== item.answer && v !== answered && "opacity-50")}>
            {LABEL[v]}
          </button>
        ))}
      </div>
    </div>
  );
}

function Explain({ item }: { item: IngItem }) {
  return (
    <dl className="grid grid-cols-[3rem_1fr] gap-x-3 gap-y-1.5 text-sm">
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
  defaults: { version: 1, questionCount: 10, passCorrect: 8, params: { gerundCount: 5 } },
  prepare: (config, seed) => {
    const next = rng(seed);
    const n = config.questionCount;
    const g = Math.min(n, Number(config.params?.gerundCount ?? Math.ceil(n / 2)));
    const pick = (a: IngAnswer, k: number) => shuffle(ING_ITEMS.filter((x) => x.answer === a), next).slice(0, k);
    return shuffle([...pick("gerund", g), ...pick("participle", n - g)], next);
  },
  grade: (item, a) => item.answer === a,
  Question,
  Explain,
};
