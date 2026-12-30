"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import type { VocabCard } from "@features/vocab";
import { blankOf, examplesOf, shuffle } from "./engine";
import { checkForm } from "./forms";
import { muted, prefs } from "./prefs";
import { Hot } from "@ui";
import { SubmitMark } from "./AnswerInput";
import { Ghost, useCopy } from "./copy";
import { Continue, QCard, useFeedback } from "./Quiz";
import { cueSentence, hush, playSentence, say } from "./speech";

/** 예문 빈칸 쓰기: 우리말 해석(굵은 부분이 빈칸)을 보고 예문 속 빈칸에 바로 쓴다. 예문이 여럿이면 무작위 하나.
 *  같은 단어인데 형태만 다르면(operate / operated) "형태" 표시 후 한 번 더 고치게 한다. 고쳐서 맞히면 맞음 */
export function ExampleQuiz({ card, onAnswer }: { card: VocabCard; onAnswer: () => void }) {
  const ex = useMemo(() => shuffle(examplesOf(card))[0], [card]);
  const blanks = useMemo(() => (ex ? ex.en.filter((s) => s[0]).map((s) => s[1].trim()) : []), [ex]);
  // 맞히면 문장을, 틀리면 정답 단어를 읽어 준다. 문장 음성이 없으면 단어만
  const sound = useRef<HTMLAudioElement | null>(null);
  const [reading, setReading] = useState(false);
  const { ok, setOk, next } = useFeedback(onAnswer, (right) => {
    if (!right || !sound.current) { void say(card); return; }
    setReading(true);
    return playSentence(sound.current);
  }, true);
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
  useLayoutEffect(() => { refs.current[0]?.focus({ preventScroll: true }); }, []);
  // 틀린 빈칸만 흐린 정답 위에 따라 쓴다
  const wrong = ok === false, same = (k: number) => vals[k].trim().toLowerCase() === blanks[k].toLowerCase();
  const every = blanks.every((_, k) => same(k));
  const copy = useCopy(blanks.map((w, k) => (same(k) && !every ? null : w)), wrong, next);
  const open = wrong ? copy.fits.indexOf(false) : -1;
  useLayoutEffect(() => { if (open >= 0) refs.current[open]?.focus({ preventScroll: true }); }, [open]);
  if (!ex) return null;

  const text = vals.map((v) => v.trim()).join(" ").trim();
  const filled = vals.every((v) => v.trim());
  const submit = () => {
    if (ok !== null || !filled) return;
    const r = checkForm(vals, blanks);
    if (r === "form" && !form) { setForm(true); setTried(text); refs.current[0]?.select(); return; }
    setOk(r === "ok");
  };
  let b = -1;
  return (
    <form onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <QCard card={card} done={ok !== null} typed>
        <div className="flex min-h-40 flex-col justify-center gap-4 py-1 touch:min-h-0 touch:gap-2 touch:py-0 desk:gap-8">
        <p lang="en" className="text-2xl leading-[2.2] text-foreground touch:text-xl touch:leading-[1.9] desk:text-4xl desk:leading-[2]">
          {ex.en.map(([bold, t], i) => {
            if (!bold) return <span key={i}>{t}</span>;
            const k = ++b, word = blanks[k], again = wrong && !(same(k) && !every);
            return (
              <span key={i}>
                {t.match(/^\s*/)![0]}
                <span className="relative inline-block">
                <input data-land enterKeyHint={k < blanks.length - 1 || wrong ? "next" : "done"} ref={(el) => { refs.current[k] = el; }} value={ok === null ? vals[k] : again ? copy.typed[k] : word} aria-label="빈칸" lang="en"
                    onChange={(e) => { if (again) copy.set(k, e.target.value); if (ok !== null) return; const v = [...vals]; v[k] = e.target.value; setVals(v); }}
                    onKeyDown={(e) => { if (e.key === "Enter" && k < blanks.length - 1) { e.preventDefault(); refs.current[k + 1]?.focus(); } }}
                    autoCapitalize="off" autoComplete="off" autoCorrect="off" spellCheck={false}
                    style={{ width: `${blankWidth(word)}ch` }}
                    className={clsx("mx-0.5 inline-block border-0 border-b-2 bg-transparent px-1 font-bold leading-normal outline-none focus-visible:shadow-none",
                      !again && "text-center", again ? clsx("text-transparent", copy.done || copy.fits[k] ? "border-success caret-transparent" : "border-brand caret-brand") : ok !== null ? "border-success !bg-success/10 text-success caret-transparent" : form ? "border-warning text-brand" : "border-foreground-light text-brand focus:border-brand")} />
                {again && <Ghost answer={word} typed={copy.typed[k]} done={copy.fits[k]} className="mx-0.5 px-1 font-bold leading-normal" />}
                </span>
                {t.match(/\s*$/)![0]}
              </span>
            );
          })}
        </p>
        <p className="text-lg leading-relaxed text-foreground-light touch:text-base desk:text-2xl desk:leading-relaxed">
          {ex.ko.map(([bold, t], i) => (bold ? <Hot key={i}>{t}</Hot> : <span key={i}>{t}</span>))}
        </p>
      </div>
        <div className="flex min-h-11 items-center gap-3 desk:min-h-14">
          {form && ok === null && <>
            <span className="inline-flex rounded-md bg-warning/15 px-2 py-1 text-sm font-bold text-warning">형태</span>
            <Matched tried={tried} answer={blankOf(ex)} />
          </>}
          {ok === false && <span lang="en" className="vocab-shake min-w-0 flex-1 break-words text-xl font-semibold text-destructive desk:text-3xl">{text}</span>}
          <span className="ml-auto"><SubmitMark ok={copy.done || ok} disabled={!filled} /></span>
        </div>
        {ok && reading && <Continue onNext={next} />}
      </QCard>
    </form>
  );
}

/** 빈칸 폭(ch). 글자 수가 드러나지 않게 몇 단계로만 넓힌다 */
const blankWidth = (word: string) => [12, 20, 30].find((w) => word.length + 2 <= w) ?? word.length + 2;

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
