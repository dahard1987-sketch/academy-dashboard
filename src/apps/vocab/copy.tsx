"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import clsx from "clsx";
import { typingOk } from "./engine";
import { trace } from "./trace";

/** 따라 쓸 글자. 괄호 설명과 a[b]의 b를 빼고 a/b는 앞엣것만. 그렇게 줄인 답이 정답으로 안 쳐지면 그대로 */
export function plainAnswer(word: string) {
  const s = word.normalize("NFKC").replace(/\([^)]*\)/g, " ").replace(/\[[^\]]*\]/g, "").replace(/~|\.{2,}/g, " ").replace(/\bto[- ]v\b/gi, "to");
  const tidy = (t: string) => t.replace(/\s+/g, " ").trim();
  return [tidy(s), tidy(s.replace(/(\S+?)\/\S+/g, "$1")), tidy(s.split("/")[0])].find((t) => t && !/[/()[\]]/.test(t) && typingOk(t, word)) ?? word;
}

const DONE = 450;

/** 틀린 칸을 다시 쓴다: 칸에 흐리게 깔린 정답을 앞에서부터 채워 간다. answers의 null은 맞은 칸. 다 채우면 잠깐 뒤 onDone */
export function useCopy(answers: (string | null)[], on: boolean, onDone: () => void) {
  const [typed, setTyped] = useState<string[]>(() => answers.map(() => ""));
  const [misses, setMisses] = useState<number[]>(() => answers.map(() => 0)); // 틀리게 친 횟수: 칠 글자를 다시 튕긴다
  const n = answers.map((a, k) => (a === null ? 0 : trace(a, typed[k]).n));
  const fits = answers.map((a, k) => a === null || n[k] >= [...a].length);
  const done = on && fits.every(Boolean);
  const go = useRef(onDone);
  useEffect(() => { go.current = onDone; });
  useEffect(() => { if (!done) return; const t = setTimeout(() => go.current(), DONE); return () => clearTimeout(t); }, [done]);
  return {
    typed, n, fits, done, misses, /** 쓰는 칸 */ at: on ? fits.indexOf(false) : -1, /** 남은 칸 수: 줄어들 때마다 쓰는 칸으로 옮긴다 */ left: fits.filter((f) => !f).length,
    onChange: (k: number) => (e: React.ChangeEvent<HTMLInputElement>) => {
      const a = answers[k], v = e.target.value;
      if (a === null || fits[k]) return; // 다 채운 칸은 그대로
      const t = trace(a, v), busy = (e.nativeEvent as InputEvent).isComposing;
      if (t.miss) setMisses((all) => all.map((m, i) => (i === k ? m + 1 : m)));
      if (t.bad && v.length - typed[k].length > 1) return; // 자동 완성이나 붙여넣기로 틀린 말이 한꺼번에 들어온 것
      // 조합 중에는 자판이 가진 글자를 건드리지 않는다. 아니면 틀린 글자를 바로 지운다
      setTyped((all) => all.map((x, i) => (i === k ? (busy ? v : [...a].slice(0, t.n).join("")) : x)));
    },
  };
}

/** 입력칸 위에 겹치는 정답: 채운 만큼 진하게, 남은 글자는 흐리게. 입력칸 글자와 커서는 투명으로 두고 커서는 여기에 그린다. 틀리게 치면 칠 글자만 잠깐 붉어진다 */
export function Ghost({ answer, n, misses, marks, done, here, className }: { answer: string; n: number; misses: number; /** 앞에서 틀린 글자 */ marks?: boolean[]; done: boolean; here: boolean; className: string }) {
  // 좁은 칸의 긴 답: 다 보이게 글씨를 줄인다
  const box = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = box.current, text = el?.firstElementChild;
    if (!el || !text) return;
    const css = getComputedStyle(el), room = el.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight) - 3, wide = text.getBoundingClientRect().width;
    if (wide > room) el.style.fontSize = `${parseFloat(css.fontSize) * room / wide}px`;
  }, []);
  return (
    <span ref={box} aria-hidden lang="en" className={clsx("vocab-show pointer-events-none absolute inset-0 flex items-center overflow-hidden whitespace-pre", className)}>
      <span>
        {[...answer].map((c, i) => (
          <span key={i === n ? `at${misses}` : i} className={clsx("relative transition-colors duration-100", done ? "text-success-600" : i < n ? "text-foreground" : "text-foreground/30",
            i >= n && marks?.[i] && c.trim() && "underline decoration-success decoration-[3px] underline-offset-4", i === n && misses > 0 && "vocab-miss")}>
            {here && i === n && <i className="vocab-caret absolute -left-px top-[0.1em] h-[1.05em] w-0.5 bg-brand" />}{c}
          </span>
        ))}
      </span>
    </span>
  );
}
