"use client";
import { useMemo } from "react";
import clsx from "clsx";
import { ArrowRight, Check, X } from "lucide-react";
import { Ghost, plainAnswer, useCopy } from "./copy";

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

const marked = (text: string, mark: boolean[], tone: string) =>
  [...text].map((ch, i) => <span key={i} className={clsx(mark[i] && ch.trim() && `font-extrabold underline decoration-[3px] underline-offset-4 ${tone}`)}>{ch}</span>);

/** 쓰는 칸의 모양: 상자 없이 밑줄만 */
export const LINE = "h-11 w-full rounded-none border-0 border-b-2 bg-transparent px-1 text-2xl font-semibold outline-none focus-visible:shadow-none desk:h-16 desk:text-4xl";

/** 답칸 옆 단추 자리: 내기 전에는 확인(쓰기 전에는 흐리게), 채점하면 같은 자리에 체크나 X */
export function SubmitMark({ ok, disabled }: { ok: boolean | null; disabled: boolean }) {
  const box = "inline-flex size-10 shrink-0 items-center justify-center rounded-full desk:size-14";
  if (ok === null) return (
    <button type="submit" data-land disabled={disabled} aria-label="확인" onMouseDown={(e) => e.preventDefault()}
      className={clsx(box, "transition-colors duration-150", disabled ? "text-foreground-muted" : "bg-brand text-white hover:bg-brand-hover")}><ArrowRight size={19} /></button>
  );
  return (
    <span role="img" aria-label={ok ? "맞음" : "틀림"} className={clsx(box, ok ? "text-success" : "text-destructive")}>
      {ok ? <Check size={26} strokeWidth={3} className="vocab-bump" /> : <X size={26} strokeWidth={3} className="vocab-bump" />}
    </span>
  );
}

/** 틀린 내 답 줄. 틀리기 전에는 보이지 않지만 자리는 늘 차지한다(채점해도 카드가 움직이지 않게) */
export function AnswerRow({ show, children }: { show: boolean; children?: React.ReactNode }) {
  return (
    <span aria-hidden={!show} className={clsx("flex min-h-10 min-w-0 items-center px-1 pt-1 text-xl font-bold text-destructive desk:min-h-14 desk:text-3xl", !show && "invisible")}>
      <span lang="en" className="min-w-0 break-words">{children}</span>
    </span>
  );
}

/** 영어 입력칸(쓰기, 듣기 공용). 채점한 뒤에도 같은 칸이 남아 휴대폰 자판이 닫혔다 열리지 않는다. Enter로 제출. 틀리면 내 답은 아래 줄로 내려가고, 칸에 흐리게 나온 정답 위로 한 번 따라 쓰면 onCopied.
 *  거의 맞은 답이면 다른 글자에 밑줄(빠뜨린 글자는 정답 쪽, 더 쓴 글자는 내 답 쪽) */
export function AnswerInput({ value, onChange, onSubmit, ok, inputRef, answer, onCopied }: {
  value: string; onChange: (v: string) => void; onSubmit: () => void; ok: boolean | null; inputRef: React.RefObject<HTMLInputElement | null>; answer: string; onCopied: () => void;
}) {
  const mine = value.trim(), plain = useMemo(() => plainAnswer(answer), [answer]);
  const wrong = ok === false, copy = useCopy([plain], wrong, onCopied);
  const [a, b] = useMemo(() => {
    const right = ok === false ? spellMarks(mine, plain) : null;
    return [right ?? [], (right && spellMarks(plain, mine)) ?? []];
  }, [ok, mine, plain]);
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (!wrong) onSubmit(); }} className="flex flex-col">
      <div className="flex items-center gap-3">
        <div className={clsx("relative min-w-0 flex-1", ok === false && "vocab-shake")}>
          <input ref={inputRef} data-land value={wrong ? copy.typed[0] : value} onChange={(e) => { if (ok === null) onChange(e.target.value); else if (wrong) copy.set(0, e.target.value); }} lang="en" enterKeyHint={wrong ? "next" : "done"}
            autoCapitalize="off" autoComplete="off" autoCorrect="off" spellCheck={false} aria-label="영어"
            className={clsx(LINE, wrong ? clsx("text-transparent", copy.done ? "border-success caret-transparent" : "border-brand caret-brand") : ok ? "border-success text-success-600 caret-transparent" : "border-strong text-foreground focus:border-brand")} />
          {wrong && <Ghost answer={plain} typed={copy.typed[0]} marks={a} done={copy.done} className="px-1 text-2xl font-semibold desk:text-4xl" />}
        </div>
        <SubmitMark ok={copy.done || ok} disabled={!mine} />
      </div>
      <AnswerRow show={wrong}>{marked(mine, b, "decoration-destructive")}</AnswerRow>
    </form>
  );
}
