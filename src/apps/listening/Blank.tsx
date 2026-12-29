"use client";
import { memo, useRef, useState } from "react";
import clsx from "clsx";
import { sameWord } from "@features/listening";
import { toEnglish } from "./hangul";

/** 이 칸 다음(또는 앞)의 아직 못 맞힌 칸으로. 없으면 false */
function hop(el: HTMLInputElement, step: 1 | -1) {
  const all = [...(el.closest("[data-sheet]")?.querySelectorAll<HTMLInputElement>("input[data-blank]") ?? [])];
  let i = all.indexOf(el) + step;
  while (all[i]?.readOnly) i += step;
  all[i]?.focus();
  return !!all[i];
}
const next = (el: HTMLInputElement) => { if (!hop(el, 1)) el.blur(); };

/** 빈칸 단어 하나. 칸을 떠나거나 띄어쓰기, Enter를 누르면 채점. 맞으면 잠기고, 틀리면 다시 눌렀을 때 비워진다 */
export const Blank = memo(function Blank({ i, answer, label, saved, help = 0, onCommit }: { i: number; answer: string; label: string; saved?: string; /** 2 글자 수, 3 첫 글자 */ help?: number; onCommit: (i: number, v: string | null) => void }) {
  const [v, setV] = useState(saved ?? "");
  const [ok, setOk] = useState<boolean | null>(saved ? sameWord(saved, answer) : null);
  const [flash, setFlash] = useState(false); // 방금 채점했을 때만. 저장된 답을 불러올 때는 움직이지 않는다
  // 채점하고 바로 다음 칸으로 옮기면 화면이 바뀌기 전에 이 칸의 onBlur가 또 온다. 한 번만 채점한다
  const last = useRef(ok), pressed = useRef(false), space = useRef(false);
  const mark = (r: boolean | null) => { last.current = r; setOk(r); setFlash(r !== null); };
  const grade = (raw: string) => {
    if (last.current !== null) return last.current;
    const s = toEnglish(raw).trim();
    setV(s);
    if (!s) return null;
    const r = sameWord(s, answer);
    mark(r); onCommit(i, s);
    return r;
  };
  /** 틀린 답을 고치기 시작하면 저장된 것도 지운다(제출하고 돌아왔을 때 되살아나지 않게) */
  const drop = () => { if (last.current === false) onCommit(i, null); mark(null); };
  const retry = () => { if (last.current === false) { setV(""); drop(); } };
  /** 한글 자판으로 친 것을 영어로. 커서는 그 자리에 */
  const type = (el: HTMLInputElement) => {
    const s = el.value, e = toEnglish(s), at = toEnglish(s.slice(0, el.selectionStart ?? s.length)).length;
    setV(e);
    if (e !== s) requestAnimationFrame(() => { if (document.activeElement === el) el.setSelectionRange(at, at); });
  };
  return (
    <input data-i={i} data-blank="" value={v} readOnly={ok === true} tabIndex={ok ? -1 : 0} maxLength={32} lang="en" aria-label={label} aria-invalid={ok === false || undefined}
      autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} enterKeyHint="next"
      // 화면을 밀거나 구간을 끌려고 짚은 것만으로 틀린 답을 지우지 않는다. 눌렀을 때 비운다
      placeholder={help < 2 ? undefined : [...answer].map((c, k) => (k === 0 && help > 2 ? c : /[a-z0-9]/i.test(c) ? "_" : c)).join(" ")}
      onPointerDown={() => { pressed.current = true; }} onPointerUp={() => { pressed.current = false; }} onPointerCancel={() => { pressed.current = false; }}
      onFocus={() => { if (!pressed.current) retry(); pressed.current = false; }}
      onClick={() => { pressed.current = false; retry(); }}
      onChange={(e) => {
        if (ok) return;
        const typing = (e.nativeEvent as InputEvent).isComposing, s = e.target.value;
        drop();
        // 휴대폰 자판은 띄어쓰기 키를 알려 주지 않을 때가 있어 글자로도 본다
        if (typing) setV(s); else if ((e.nativeEvent as InputEvent).data === " " && s.endsWith(" ")) { grade(s); next(e.target); } else type(e.target);
      }}
      onCompositionEnd={(e) => {
        const el = e.currentTarget, go = space.current;
        space.current = false;
        queueMicrotask(() => { if (last.current === true) return; if (go && document.activeElement === el) { grade(el.value); next(el); } else type(el); });
      }}
      onBlur={(e) => { pressed.current = false; grade(e.target.value); }}
      onKeyDown={(e) => {
        const el = e.currentTarget;
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        if (e.nativeEvent.isComposing) { if (e.code === "Space") space.current = true; return; } // 조합이 끝난 다음 채점
        if (e.key === "Tab") { grade(el.value); if (hop(el, e.shiftKey ? -1 : 1)) e.preventDefault(); return; }
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        const r = grade(el.value);
        if (e.key === " " || r) next(el);
      }}
      onAnimationEnd={(e) => { if (e.animationName === "listen-glow" || e.animationName === "listen-ink") setFlash(false); }}
      className={clsx("mx-0.5 h-8 min-w-[3.25em] max-w-[min(11em,56vw)] rounded-md border-0 border-b-2 px-1.5 text-center font-semibold outline-none placeholder:font-medium placeholder:text-foreground-lighter [field-sizing:content] focus-visible:shadow-none data-[on]:ring-2 data-[on]:ring-brand",
        flash && (ok ? "listen-right" : "listen-wrong"),
        ok ? "cursor-pointer border-success bg-success/15 text-success-600" : ok === false ? "border-destructive bg-surface-200 text-foreground" : "border-border-stronger bg-surface-200 text-foreground focus:border-brand focus:bg-brand/10")} />
  );
});
