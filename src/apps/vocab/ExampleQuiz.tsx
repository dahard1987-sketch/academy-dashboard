"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { ArrowRight, Check, X } from "lucide-react";
import type { VocabCard } from "@features/vocab";
import { blankOf, examplesOf, shuffle } from "./engine";
import { checkForm } from "./forms";
import { useFeedback } from "./Quiz";

/** 예문 빈칸 쓰기: 우리말 해석(굵은 부분이 빈칸)을 보고 예문 속 빈칸에 바로 쓴다. 예문이 여럿이면 무작위 하나.
 *  같은 단어인데 형태만 다르면(operate / operated) "형태" 표시 후 한 번 더 고치게 한다. 고쳐서 맞히면 맞음 */
export function ExampleQuiz({ card, onAnswer }: { card: VocabCard; onAnswer: (ok: boolean) => void }) {
  const ex = useMemo(() => shuffle(examplesOf(card))[0], [card]);
  const blanks = useMemo(() => (ex ? ex.en.filter((s) => s[0]).map((s) => s[1].trim()) : []), [ex]);
  const { ok, setOk, next } = useFeedback(onAnswer);
  const [vals, setVals] = useState<string[]>(() => blanks.map(() => ""));
  const [form, setForm] = useState(false);
  const [tried, setTried] = useState("");
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  useEffect(() => { refs.current[0]?.focus(); }, []);
  if (!ex) return null;

  const text = vals.map((v) => v.trim()).join(" ").trim();
  const filled = vals.every((v) => v.trim());
  const submit = () => {
    if (ok !== null || !filled) return;
    const r = checkForm(text, blankOf(ex));
    if (r === "form" && !form) { setForm(true); setTried(text); refs.current[0]?.select(); return; }
    setOk(r === "ok");
  };
  let b = -1;
  return (
    <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="flex flex-col gap-5">
      <div className="flex min-h-40 flex-col justify-center gap-4 rounded-2xl border border-default bg-surface-100 p-8">
        <p lang="en" className="text-2xl leading-[2.4] text-foreground">
          {ex.en.map(([bold, t], i) => {
            if (!bold) return <span key={i}>{t}</span>;
            const k = ++b, word = blanks[k];
            return (
              <span key={i}>
                {t.match(/^\s*/)![0]}
                {ok === null ? (
                  <input ref={(el) => { refs.current[k] = el; }} value={vals[k]} aria-label="빈칸" lang="en"
                    onChange={(e) => { const v = [...vals]; v[k] = e.target.value; setVals(v); }}
                    onKeyDown={(e) => { if (e.key === "Enter" && k < blanks.length - 1) { e.preventDefault(); refs.current[k + 1]?.focus(); } }}
                    autoCapitalize="off" autoComplete="off" autoCorrect="off" spellCheck={false}
                    style={{ width: `${Math.max(word.length, 4) + 2}ch` }}
                    className={clsx("mx-0.5 inline-block border-0 border-b-2 bg-transparent px-1 text-center font-semibold text-brand outline-none",
                      form ? "border-warning" : "border-foreground-light focus:border-brand")} />
                ) : (
                  <span className={clsx("mx-0.5 inline-block border-b-2 px-1 text-center font-semibold", ok ? "border-success text-success" : "border-destructive text-destructive")}
                    style={{ minWidth: `${Math.max(word.length, 4) + 2}ch` }}>{word}</span>
                )}
                {t.match(/\s*$/)![0]}
              </span>
            );
          })}
        </p>
        <p className="text-base text-foreground-light">
          {ex.ko.map(([bold, t], i) => (bold ? <b key={i} className="font-semibold text-foreground">{t}</b> : <span key={i}>{t}</span>))}
        </p>
      </div>
      <div className="flex min-h-14 items-center gap-3">
        {form && ok === null && <>
          <span className="inline-flex rounded-md bg-warning/15 px-2 py-1 text-sm font-medium text-warning">형태</span>
          <Matched tried={tried} answer={blankOf(ex)} />
        </>}
        {ok === false && (
          <span className="flex min-w-0 flex-1 items-center gap-3 text-lg">
            <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-destructive text-white"><X size={18} strokeWidth={3} /></span>
            <span lang="en" className="line-through decoration-destructive/60 text-foreground-light">{text}</span>
          </span>
        )}
        {ok === false ? (
          <button type="button" onClick={next} autoFocus aria-label="다음"
            className="ml-auto inline-flex h-12 items-center gap-2 rounded-lg bg-brand px-5 text-white hover:bg-brand-hover">
            <ArrowRight size={18} /><kbd className="rounded border border-white/40 px-1.5 text-[11px] text-white/80">Enter</kbd>
          </button>
        ) : (
          <button type="submit" disabled={ok !== null || !filled} aria-label="확인"
            className="ml-auto inline-flex size-12 items-center justify-center rounded-lg bg-brand text-white hover:bg-brand-hover disabled:opacity-40">
            {ok === true ? <Check size={20} /> : <ArrowRight size={20} />}
          </button>
        )}
      </div>
    </form>
  );
}

/** 형태 오류 때 쓴 답: 정답과 앞에서부터 같은 글자는 초록, 그 뒤는 빨강(정답은 보이지 않는다) */
function Matched({ tried, answer }: { tried: string; answer: string }) {
  const a = tried.toLowerCase(), b = answer.toLowerCase().replace(/\s+/g, " ");
  let n = 0;
  while (n < a.length && n < b.length && a[n] === b[n]) n++;
  return (
    <span lang="en" className="text-lg font-semibold">
      <span className="text-success">{tried.slice(0, n)}</span><span className="text-destructive underline decoration-wavy underline-offset-4">{tried.slice(n)}</span>
      {n === a.length && n < b.length && <span className="text-destructive">_</span>}
    </span>
  );
}
