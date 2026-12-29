"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import clsx from "clsx";
import { typingOk } from "./engine";

/** 따라 쓸 글자. 괄호 설명과 a[b]의 b를 빼고 a/b는 앞엣것만. 그렇게 줄인 답이 정답으로 안 쳐지면 그대로 */
export function plainAnswer(word: string) {
  const s = word.normalize("NFKC").replace(/\([^)]*\)/g, " ").replace(/\[[^\]]*\]/g, "").replace(/~|\.{2,}/g, " ").replace(/\bto[- ]v\b/gi, "to");
  const tidy = (t: string) => t.replace(/\s+/g, " ").trim();
  return [tidy(s), tidy(s.replace(/(\S+?)\/\S+/g, "$1")), tidy(s.split("/")[0])].find((t) => t && !/[/()[\]]/.test(t) && typingOk(t, word)) ?? word;
}

const flat = (t: string) => t.normalize("NFKC").replace(/[\u2018\u2019`]/g, "'").replace(/\s+/g, " ").trim().toLowerCase();
const DONE = 450;

/** 틀린 칸을 흐린 정답 위에 한 번 따라 쓴다. answers의 null은 맞은 칸. 다 맞게 쓰면 잠깐 뒤 onDone */
export function useCopy(answers: (string | null)[], on: boolean, onDone: () => void) {
  const [typed, setTyped] = useState<string[]>(() => answers.map(() => ""));
  const fits = answers.map((a, k) => a === null || flat(typed[k]) === flat(a));
  const done = on && fits.every(Boolean);
  const go = useRef(onDone);
  useEffect(() => { go.current = onDone; });
  useEffect(() => { if (!done) return; const t = setTimeout(() => go.current(), DONE); return () => clearTimeout(t); }, [done]);
  return { typed, fits, done, set: (k: number, v: string) => { if (!done) setTyped((all) => all.map((x, i) => (i === k ? v : x))); } };
}

/** 입력칸 위에 겹치는 글자: 친 글자(맞으면 진하게, 틀리면 빨갛게)와 아직 안 친 정답(흐리게). 입력칸 글자는 투명으로 둔다 */
export function Ghost({ answer, typed, marks, done, className }: { answer: string; typed: string; /** 앞에서 틀린 글자 */ marks?: boolean[]; done: boolean; className: string }) {
  const chars = [...answer], mine = [...typed];
  // 좁은 칸의 긴 답: 다 보이게 글씨를 줄인다. 밑의 입력칸도 같이(커서 자리), 칸 높이는 그대로
  const box = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = box.current, text = el?.firstElementChild, input = el?.parentElement?.querySelector("input");
    if (!el || !text || !input) return;
    const css = getComputedStyle(el), room = el.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight) - 3, wide = text.getBoundingClientRect().width;
    if (wide <= room) return;
    input.style.height = `${input.offsetHeight}px`;
    const size = parseFloat(css.fontSize) * room / wide;
    el.style.fontSize = `${size}px`;
    input.style.fontSize = `${Math.max(16, size)}px`; // 16px보다 작으면 아이폰이 화면을 확대한다
  }, []);
  const same = (a: string, b?: string) => b !== undefined && flat(a) === flat(b);
  return (
    <span ref={box} aria-hidden lang="en" className={clsx("pointer-events-none absolute inset-0 flex items-center overflow-hidden whitespace-pre", className)}>
      <span>
        {mine.map((c, i) => <span key={i} className={done ? "text-success-600" : same(c, chars[i]) ? "text-foreground" : "text-destructive"}>{c}</span>)}
        {chars.slice(mine.length).map((c, i) => <span key={`g${i}`} className={clsx("text-foreground/25", marks?.[mine.length + i] && c.trim() && "underline decoration-success decoration-[3px] underline-offset-4")}>{c}</span>)}
      </span>
    </span>
  );
}
