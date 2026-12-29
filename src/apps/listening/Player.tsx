"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Admonition } from "@ui";
import { groupsOf, heard, hueOf, sameWord, tokensOf, type Heard, type ListeningSet, type Token } from "@features/listening";
import { useClock } from "@features/study";
import { Bar } from "./Bar";
import { createPlayer, IDLE, type Player as P } from "./playback";
import { QuestionCard } from "./Sheet";
import { useRange } from "./useRange";

export type Vals = Record<number, string>;
export type Result = { score: number; maxScore: number; payload: { wrong: string[]; ms: number } };
const NONE: Vals = {};
const go = (el?: Element | null) => el?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });

/** 받아쓰기 화면 하나. 단어를 누르면 거기부터 재생, 번호와 화자는 그 구간 반복, 단어를 두 번 누르면 그 단어만 반복(이어 다른 단어를 누르면 거기까지), 끌면 그만큼 반복 */
export function Player({ set, vals, ms, pass, unsaved, onChange, onFinish }: { set: ListeningSet; vals: Vals; ms: number; pass: number; unsaved?: boolean; onChange: (v: Vals, ms: number) => void; onFinish?: (r: Result) => void }) {
  const tokens = useMemo(() => tokensOf(set.script), [set]);
  const groups = useMemo(() => groupsOf(tokens), [tokens]);
  const byQ = useMemo(() => set.script.map((_, q) => tokens.filter((t) => t.q === q)), [set, tokens]);
  const [s, setS] = useState(IDLE);
  const [loop, setLoop] = useState<string | null>(null);
  const [speed, setSpeed] = useState(1);
  const root = useRef<HTMLDivElement>(null), sheet = useRef<HTMLDivElement>(null), player = useRef<P>(null);
  const tap = useRef<{ i: number; at: number } | null>(null), one = useRef<Heard | null>(null); // 방금 누른 단어, 혼자 반복 중인 단어

  // 재생 표시는 그때그때 바뀌어 화면을 다시 그리지 않고 단어에 직접 붙인다
  const paint = useCallback((name: "on" | "in" | "one", where: string | null) => {
    root.current?.querySelectorAll(`[data-${name}]`).forEach((x) => x.removeAttribute(`data-${name}`));
    if (where) root.current?.querySelectorAll(where).forEach((x) => x.setAttribute(`data-${name}`, ""));
  }, []);
  /** 반복 구간을 칠한다. 단어 하나면 밑줄 */
  const band = useCallback((r: [number, number] | null) => {
    const w: string[] = [];
    if (r) for (let i = r[0]; i <= r[1]; i++) w.push(`[data-c="${i}"]`, ...(i > r[0] ? [`[data-gap="${i}"]`] : []));
    paint("in", w.join() || null); paint("one", r && r[0] === r[1] ? `[data-c="${r[0]}"]` : null);
  }, [paint]);
  useEffect(() => {
    const p = createPlayer(set, tokens, (n) => { setS(n); if (!n.loop) { setLoop(null); one.current = null; } band(n.loop); }, (i) => paint("on", i === null ? null : `[data-i="${i}"]`));
    player.current = p;
    p.preload(0);
    return p.destroy;
  }, [set, tokens, paint, band]);
  const following = s.on && !s.loop ? s.q : null;
  useEffect(() => {
    if (following === null) return;
    const el = root.current?.querySelector(`#q${following + 1}`), b = el?.getBoundingClientRect(), top = root.current?.querySelector("[data-bar]")?.getBoundingClientRect().bottom ?? 0;
    const end = Math.min(window.innerHeight, root.current?.closest("main")?.getBoundingClientRect().bottom ?? Infinity); // 자판이 올라오면 화면 틀이 줄어든다
    if (b && (b.top < top || b.top > end - 160) && !(b.top < top && b.bottom > (top + end) / 2)) go(el!);
  }, [following]);

  // 저장: 채점할 때마다 답과 쓴 시간
  const [step, setStep] = useState(0), clock = useClock(String(step));
  const now = useRef({ vals, ms }); now.current = { vals, ms };
  const [said, setSaid] = useState(""); // 화면 읽기용 정답, 오답
  const commit = useCallback((i: number, v: string | null) => {
    setSaid(v === null ? "" : sameWord(v, tokens[i].text) ? "정답" : "오답");
    const words = { ...now.current.vals };
    if (v === null) delete words[i]; else words[i] = v;
    const n = { vals: words, ms: now.current.ms + clock() };
    now.current = n; // 같은 순간에 두 칸이 채점돼도 앞 것을 잃지 않게
    setStep((x) => x + 1); onChange(n.vals, n.ms);
  }, [clock, onChange, tokens]);
  const wrong = [...groups].filter(([, ts]) => !ts.every((t) => vals[t.i] !== undefined && sameWord(vals[t.i], t.text))).map(([id]) => id);
  const marks = set.script.map((_, q) => !wrong.some((id) => id.startsWith(`${q + 1}.`)));
  const right = (t: Token) => vals[t.i] !== undefined && sameWord(vals[t.i], t.text);
  const filled = byQ.map((ts) => { const b = ts.filter((t) => t.group); return b.length ? b.filter(right).length / b.length : 0; });

  // 막힌 칸 도움: 그 단어만 천천히 되풀이, 글자 수, 첫 글자(네 글자부터) 순으로. 도움을 받아도 맞힌 것이다
  const [cell, setCell] = useState<number | null>(null), [help, setHelp] = useState<Record<number, number>>({});
  const stuck = cell !== null && !right(tokens[cell]) ? tokens[cell] : null;
  const assist = (t: Token) => {
    const n = Math.min((help[t.i] ?? 0) + 1, t.text.length < 4 ? 2 : 3);
    setHelp((h) => ({ ...h, [t.i]: n }));
    if (heard(t) && !(s.on && s.loop?.[0] === t.i && s.loop[1] === t.i)) { tap.current = null; one.current = null; setLoop(null); player.current?.loop(t, t, 0.75); }
    root.current?.querySelector<HTMLInputElement>(`input[data-i="${t.i}"]`)?.focus({ preventScroll: true });
  };

  const send = () => {
    halt.current();
    onFinish?.({ score: groups.size - wrong.length, maxScore: groups.size, payload: { wrong, ms: ms + clock() } });
  };

  const repeat = (name: string | null, ts: Token[]) => {
    const h = ts.filter(heard);
    if (!h.length) return;
    if (name && name === loop) { halt.current(); return; }
    tap.current = null; one.current = null;
    player.current?.loop(h[0], h[h.length - 1]); setLoop(name);
  };
  const press = (e: React.MouseEvent) => {
    if (range.skip.current && e.detail > 0) { range.skip.current = false; return; }
    const el = e.target as HTMLElement, name = el.closest<HTMLElement>("[data-loop]")?.dataset.loop;
    if (name) {
      const [q, k] = name.split(":").map(Number);
      repeat(name, groups.get(name) ?? (k === undefined ? byQ[q] : byQ[q].filter((t) => t.turn === k)));
      return;
    }
    const at = el.closest<HTMLElement>("[data-i]"), typed = e.detail === 0, // 자판으로 누르면 두 번 누르기로 보지 않는다
      t = at ? tokens[Number(at.dataset.i)] : undefined;
    if (!heard(t)) return;
    const twice = !typed && tap.current?.i === t.i && (e.detail === 2 || e.timeStamp - tap.current.at <= 500);
    tap.current = twice || typed ? null : { i: t.i, at: e.timeStamp };
    if (twice) { player.current?.loop(t, t); setLoop(null); one.current = t; return; }
    if (one.current && one.current.q === t.q && one.current.i !== t.i) { const a = one.current; repeat(null, a.i < t.i ? tokens.slice(a.i, t.i + 1) : tokens.slice(t.i, a.i + 1)); return; }
    if (s.loop && t.i >= s.loop[0] && t.i <= s.loop[1]) return; // 반복하는 동안 그 안의 칸에 답을 쓴다
    if (s.loop && t.group && !one.current) return; // 다른 빈칸에 쓰러 가도 반복은 그대로
    player.current?.from(t);
  };
  const range = useRange(sheet, tokens, {
    preview: (a, b) => band(a.i <= b.i ? [a.i, b.i] : [b.i, a.i]),
    cancel: () => band(s.loop),
    pick: (a, b) => repeat(null, a.i <= b.i ? tokens.slice(a.i, b.i + 1) : tokens.slice(b.i, a.i + 1)),
  });
  const halt = useRef(() => {}); // 어디서 멈추든 고르던 구간과 방금 누른 단어를 잊는다
  halt.current = () => { tap.current = null; range.reset(); player.current?.stop(); };
  // 빈칸 밖을 누르면 그 칸을 떠난 것으로(휴대폰은 저절로 떠나지 않는다)
  useEffect(() => {
    const out = (e: PointerEvent) => { const f = document.activeElement; if (f instanceof HTMLInputElement && f.dataset.i && !(e.target as Element).closest?.("input[data-blank], [data-help]")) f.blur(); };
    document.addEventListener("pointerdown", out);
    return () => document.removeEventListener("pointerdown", out);
  }, []);
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (e.key === "Escape" && !(e.target as Element).closest?.("[role=dialog]")) halt.current(); };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);

  return (
    <div ref={root} data-sheet="" className="flex w-full flex-col gap-4">
      <Bar s={s} speed={speed} marks={marks} filled={filled} hue={hueOf(set.sort)} got={groups.size - wrong.length} total={groups.size} pass={pass} unsaved={unsaved}
        onPlay={() => { if (s.on) player.current?.toggle(); else player.current?.question(Math.max(0, marks.indexOf(false))); }}
        onStop={() => halt.current()} onHelp={stuck ? () => assist(stuck) : undefined} onSpeed={(r) => { setSpeed(r); player.current?.speed(r); }}
        onGo={(q) => { player.current?.preload(q); go(root.current?.querySelector(`#q${q + 1}`)); }} onSend={onFinish && send} />
      {s.failed && <Admonition type="destructive" title="음원을 불러오지 못했어" />}
      <p className="sr-only" role="status">{said}</p>
      <div ref={sheet} onClick={press} onFocus={(e) => { const x = e.target as HTMLElement; if (x.dataset.blank !== undefined) setCell(Number(x.dataset.i)); }} onInput={() => { tap.current = null; setSaid(""); }} {...range.handlers} className="flex flex-col gap-4">
        {set.script.map((x, q) => (
          <QuestionCard key={q} q={q} x={x} tokens={byQ[q]} vals={vals ?? NONE} playing={s.q === q} loop={loop} help={help} onCommit={commit} />
        ))}
      </div>
    </div>
  );
}
