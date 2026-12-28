"use client";
import { useMemo } from "react";
import clsx from "clsx";
import { ArrowRight, Check, X } from "lucide-react";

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

/** 답칸 옆 단추 자리: 내기 전에는 확인, 채점하면 같은 자리에 체크나 X */
export function SubmitMark({ ok, disabled }: { ok: boolean | null; disabled: boolean }) {
  if (ok === null) return (
    <button type="submit" disabled={disabled} aria-label="확인"
      className="inline-flex size-14 shrink-0 items-center justify-center rounded-xl bg-brand text-white hover:bg-brand-hover disabled:opacity-40"><ArrowRight size={20} /></button>
  );
  return (
    <span role="img" aria-label={ok ? "맞음" : "틀림"} className={clsx("inline-flex size-14 shrink-0 items-center justify-center rounded-xl text-white", ok ? "bg-success" : "bg-destructive")}>
      {ok ? <Check size={26} strokeWidth={3} className="vocab-bump" /> : <X size={26} strokeWidth={3} className="vocab-bump" />}
    </span>
  );
}

/** 정답 줄. 틀리기 전에는 보이지 않지만 자리는 늘 차지한다(채점해도 카드가 움직이지 않게) */
export function AnswerRow({ show, children }: { show: boolean; children?: React.ReactNode }) {
  return (
    <div aria-hidden={!show} className={clsx("flex min-h-14 min-w-0 items-center gap-2 rounded-xl border-2 border-success bg-success/10 px-4 py-2 text-xl font-semibold text-foreground", !show && "invisible")}>
      <Check size={20} strokeWidth={3} className="shrink-0 text-success" /><span lang="en" className="min-w-0 break-words">{children}</span>
    </div>
  );
}

/** 영어 입력칸(쓰기, 듣기 공용). Enter로 제출. 틀리면 내 답이 그 자리에서 빨갛게 되고 아래 줄에 정답.
 *  거의 맞은 답이면 다른 글자에 밑줄(빠뜨린 글자는 정답 쪽, 더 쓴 글자는 내 답 쪽) */
export function AnswerInput({ value, onChange, onSubmit, ok, inputRef, answer }: {
  value: string; onChange: (v: string) => void; onSubmit: () => void; ok: boolean | null; inputRef: React.RefObject<HTMLInputElement | null>; answer: string;
}) {
  const mine = value.trim();
  const [a, b] = useMemo(() => {
    const right = ok === false ? spellMarks(mine, answer) : null;
    return [right ?? [], (right && spellMarks(answer, mine)) ?? []];
  }, [ok, mine, answer]);
  const box = "h-14 min-w-0 flex-1 rounded-xl border-2 px-4 text-xl font-semibold text-foreground";
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit(); }} className="flex flex-col gap-2.5">
      <div className="flex gap-2">
        {ok === false ? <div lang="en" className={`${box} vocab-shake flex items-center overflow-hidden whitespace-pre border-destructive bg-destructive/10`}><span className="truncate">{marked(mine, b, "decoration-destructive")}</span></div>
          : <input ref={inputRef} value={value} onChange={(e) => onChange(e.target.value)} readOnly={ok !== null} lang="en"
            autoCapitalize="off" autoComplete="off" autoCorrect="off" spellCheck={false} aria-label="영어"
            className={clsx(box, "outline-none focus-visible:shadow-none", ok ? "border-success bg-success/10" : "border-default bg-surface-100 focus:border-brand")} />}
        <SubmitMark ok={ok} disabled={!mine} />
      </div>
      <AnswerRow show={ok === false}>{marked(answer, a, "decoration-success")}</AnswerRow>
    </form>
  );
}
