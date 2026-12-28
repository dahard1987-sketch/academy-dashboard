"use client";
import { memo, useRef, useState } from "react";
import clsx from "clsx";
import { sameWord } from "@features/listening";
import { toEnglish } from "./hangul";

/** 이 칸 다음(또는 앞)의 아직 못 맞힌 칸으로 */
function hop(el: HTMLInputElement, step: 1 | -1) {
  const all = [...(el.closest("[data-sheet]")?.querySelectorAll<HTMLInputElement>("input[data-blank]") ?? [])];
  let i = all.indexOf(el) + step;
  while (all[i]?.readOnly) i += step;
  if (all[i]) all[i].focus(); else el.blur();
}

/** 빈칸 단어 하나. 칸을 떠나거나 띄어쓰기, Enter를 누르면 채점. 맞으면 잠기고, 틀리면 다시 눌렀을 때 비워진다 */
export const Blank = memo(function Blank({ i, answer, saved, onCommit }: { i: number; answer: string; saved?: string; onCommit: (i: number, v: string) => void }) {
  const [v, setV] = useState(saved ?? "");
  const [ok, setOk] = useState<boolean | null>(saved ? sameWord(saved, answer) : null);
  // 채점하고 바로 다음 칸으로 옮기면 화면이 바뀌기 전에 이 칸의 onBlur가 또 온다. 한 번만 채점한다
  const last = useRef(ok);
  const mark = (r: boolean | null) => { last.current = r; setOk(r); };
  const grade = (raw: string) => {
    if (last.current !== null) return last.current;
    const s = toEnglish(raw).trim();
    setV(s);
    if (!s) return null;
    const r = sameWord(s, answer);
    mark(r); onCommit(i, s);
    return r;
  };
  return (
    <input data-i={i} data-blank="" value={v} readOnly={ok === true} tabIndex={ok ? -1 : 0} maxLength={32} lang="en" aria-label="빈칸" aria-invalid={ok === false || undefined}
      autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} enterKeyHint="next"
      onFocus={() => { if (ok === false) { setV(""); mark(null); } }}
      onChange={(e) => {
        if (ok) return;
        const composing = (e.nativeEvent as InputEvent).isComposing, s = e.target.value;
        mark(null);
        // 휴대폰 자판은 띄어쓰기 키를 알려 주지 않을 때가 있어 글자로도 본다
        if (!composing && /\s$/.test(s)) { grade(s); hop(e.target, 1); } else setV(composing ? s : toEnglish(s));
      }}
      onBlur={(e) => grade(e.target.value)}
      onKeyDown={(e) => {
        const el = e.currentTarget;
        if (e.altKey || e.ctrlKey || e.metaKey || (e.key !== "Enter" && e.key !== "Tab" && e.key !== " " && e.code !== "Space")) return;
        if (e.key === "Tab") { grade(el.value); if (e.shiftKey || ok !== true) { e.preventDefault(); hop(el, e.shiftKey ? -1 : 1); } return; }
        e.preventDefault();
        const r = grade(el.value);
        if (e.key !== "Enter" || r) hop(el, 1);
      }}
      className={clsx("mx-0.5 h-8 min-w-[3.25em] max-w-[11em] rounded-md border-0 border-b-2 px-1.5 text-center font-semibold outline-none [field-sizing:content] focus-visible:shadow-none data-[on]:ring-2 data-[on]:ring-brand",
        ok ? "cursor-pointer border-success bg-success/15 text-success-600" : ok === false ? "border-destructive bg-destructive/10 text-destructive-600" : "border-border-stronger bg-surface-200 text-foreground focus:border-brand focus:bg-brand/10")} />
  );
});
