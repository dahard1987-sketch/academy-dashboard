"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import type { VocabCard } from "@features/vocab";
import { blankOf, examplesOf, shuffle } from "./engine";
import { checkForm } from "./forms";
import { muted, prefs } from "./prefs";
import { SubmitMark } from "./AnswerInput";
import { Continue, QCard, useFeedback } from "./Quiz";
import { cueSentence, hush, playSentence, say } from "./speech";

/** 예문 빈칸 쓰기: 우리말 해석(굵은 부분이 빈칸)을 보고 예문 속 빈칸에 바로 쓴다. 예문이 여럿이면 무작위 하나.
 *  같은 단어인데 형태만 다르면(operate / operated) "형태" 표시 후 한 번 더 고치게 한다. 고쳐서 맞히면 맞음 */
export function ExampleQuiz({ card, onAnswer }: { card: VocabCard; onAnswer: () => void }) {
  const ex = useMemo(() => shuffle(examplesOf(card))[0], [card]);
  const blanks = useMemo(() => (ex ? ex.en.filter((s) => s[0]).map((s) => s[1].trim()) : []), [ex]);
  // 맞히면 문장을 읽어 준다. 문장 음성이 없으면 단어만
  const sound = useRef<HTMLAudioElement | null>(null);
  const [reading, setReading] = useState(false);
  const { ok, setOk, next } = useFeedback(onAnswer, () => {
    if (!sound.current) { void say(card); return; }
    setReading(true);
    return playSentence(sound.current);
  });
  useEffect(() => {
    if (!ex || !prefs().sound || muted()) return;
    let live = true;
    void cueSentence(ex).then((a) => { if (live) sound.current = a; });
    return () => { live = false; if (sound.current) hush(); };
  }, [ex]);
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
    <form onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <QCard card={card} done={ok !== null}>
        <div className="flex min-h-40 flex-col justify-center gap-4 py-4">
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
                    className={clsx("mx-0.5 inline-block border-0 border-b-2 bg-transparent px-1 text-center font-bold leading-normal text-brand outline-none focus-visible:shadow-none",
                      form ? "border-warning" : "border-foreground-light focus:border-brand")} />
                ) : (
                  <span className={clsx("mx-0.5 inline-block whitespace-nowrap border-b-2 border-success px-1 text-center leading-normal bg-success/10 font-bold text-success")}
                    style={{ width: `${Math.max(word.length, 4) + 2}ch` }}>{word}</span>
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
            <span className="inline-flex rounded-md bg-warning/15 px-2 py-1 text-sm font-bold text-warning">형태</span>
            <Matched tried={tried} answer={blankOf(ex)} />
          </>}
          {ok === false && <span lang="en" className="vocab-shake flex min-h-14 min-w-0 flex-1 items-center break-words rounded-xl border-2 border-destructive bg-destructive/10 px-4 text-xl font-semibold text-foreground">{text}</span>}
          <span className="ml-auto"><SubmitMark ok={ok} disabled={!filled} /></span>
        </div>
        {(ok === false || (ok && reading)) && <Continue onNext={next} />}
      </QCard>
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
