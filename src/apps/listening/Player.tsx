"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Admonition } from "@ui";
import { groupsOf, heard, sameWord, tokensOf, type Heard, type ListeningSet, type Token } from "@features/listening";
import { useClock } from "@features/study";
import { Bar } from "./Bar";
import { createPlayer, IDLE, type Player as P } from "./playback";
import { QuestionCard } from "./Sheet";

export type Vals = Record<number, string>;
export type Result = { score: number; maxScore: number; payload: { wrong: string[]; ms: number } };
const NONE: Vals = {};

/** 받아쓰기 화면 하나. 단어를 누르면 거기부터 재생, 번호와 화자는 그 구간 반복, 단어를 두 번 누르면 그 단어만 반복(이어 다른 단어를 누르면 거기까지), 끌면 그만큼 반복 */
export function Player({ set, vals, ms, pass, unsaved, onChange, onFinish }: { set: ListeningSet; vals: Vals; ms: number; pass: number; unsaved?: boolean; onChange: (v: Vals, ms: number) => void; onFinish?: (r: Result) => void }) {
  const tokens = useMemo(() => tokensOf(set.script), [set]);
  const groups = useMemo(() => groupsOf(tokens), [tokens]);
  const byQ = useMemo(() => set.script.map((_, q) => tokens.filter((t) => t.q === q)), [set, tokens]);
  const [s, setS] = useState(IDLE);
  const [loop, setLoop] = useState<string | null>(null);
  const [speed, setSpeed] = useState(1);
  const root = useRef<HTMLDivElement>(null), player = useRef<P>(null);
  const tap = useRef<{ i: number; at: number } | null>(null), one = useRef<Heard | null>(null); // 방금 누른 단어, 혼자 반복 중인 단어
  const drag = useRef<{ a: Heard; b: Heard; moved: boolean } | null>(null), skip = useRef(false);

  // 재생 표시는 그때그때 바뀌어 화면을 다시 그리지 않고 단어에 직접 붙인다
  const paint = useCallback((name: "on" | "in", from: number, to: number) => {
    root.current?.querySelectorAll(`[data-${name}]`).forEach((x) => x.removeAttribute(`data-${name}`));
    for (let i = from; i <= to; i++) root.current?.querySelector(`[data-i="${i}"]`)?.setAttribute(`data-${name}`, "");
  }, []);
  useEffect(() => {
    const p = createPlayer(set, tokens, (n) => { setS(n); if (!n.loop) { setLoop(null); one.current = null; } paint("in", ...(n.loop ?? [0, -1])); }, (i) => paint("on", i ?? 0, i ?? -1));
    player.current = p;
    p.preload(0);
    return p.destroy;
  }, [set, tokens, paint]);
  const following = s.on && !s.loop ? s.q : null;
  useEffect(() => {
    if (following === null) return;
    const el = root.current?.querySelector(`#q${following + 1}`), b = el?.getBoundingClientRect();
    if (b && (b.top < 100 || b.top > window.innerHeight - 160) && !(b.top < 100 && b.bottom > window.innerHeight / 2)) el!.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [following]);

  // 저장: 채점할 때마다 답과 쓴 시간
  const [step, setStep] = useState(0), clock = useClock(String(step));
  const now = useRef({ vals, ms }); now.current = { vals, ms };
  const commit = useCallback((i: number, v: string) => {
    const n = { vals: { ...now.current.vals, [i]: v }, ms: now.current.ms + clock() };
    now.current = n; // 같은 순간에 두 칸이 채점돼도 앞 것을 잃지 않게
    setStep((x) => x + 1); onChange(n.vals, n.ms);
  }, [clock, onChange]);
  const wrong = [...groups].filter(([, ts]) => !ts.every((t) => vals[t.i] !== undefined && sameWord(vals[t.i], t.text))).map(([id]) => id);
  const marks = set.script.map((_, q) => !wrong.some((id) => id.startsWith(`${q + 1}.`)));
  const send = () => {
    player.current?.stop();
    onFinish?.({ score: groups.size - wrong.length, maxScore: groups.size, payload: { wrong, ms: ms + clock() } });
  };

  const repeat = (name: string | null, ts: Token[]) => {
    const h = ts.filter(heard);
    if (!h.length) return;
    if (name && name === loop) { player.current?.stop(); return; }
    tap.current = null; one.current = null;
    player.current?.loop(h[0], h[h.length - 1]); setLoop(name);
  };
  const press = (e: React.MouseEvent) => {
    if (skip.current) { skip.current = false; return; }
    const el = e.target as HTMLElement, name = el.closest<HTMLElement>("[data-loop]")?.dataset.loop;
    if (name) {
      const [q, k] = name.split(":").map(Number);
      repeat(name, groups.get(name) ?? (k === undefined ? byQ[q] : byQ[q].filter((t) => t.turn === k)));
      return;
    }
    const at = el.closest<HTMLElement>("[data-i]"), t = at ? tokens[Number(at.dataset.i)] : undefined;
    if (!heard(t)) return;
    const twice = tap.current?.i === t.i && e.timeStamp - tap.current.at < 500;
    tap.current = twice ? null : { i: t.i, at: e.timeStamp };
    if (twice) { player.current?.loop(t, t); setLoop(null); one.current = t; return; }
    if (one.current && one.current.q === t.q && one.current.i !== t.i) { const a = one.current; repeat(null, a.i < t.i ? tokens.slice(a.i, t.i + 1) : tokens.slice(t.i, a.i + 1)); return; }
    if (s.loop && t.i >= s.loop[0] && t.i <= s.loop[1]) return; // 반복하는 동안 그 안의 칸에 답을 쓴다
    player.current?.from(t);
  };
  const under = (e: React.PointerEvent) => { const x = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest<HTMLElement>("[data-i]"); const t = x ? tokens[Number(x.dataset.i)] : undefined; return heard(t) ? t : undefined; };
  const down = (e: React.PointerEvent) => { skip.current = false; const t = e.pointerType === "mouse" && e.button === 0 ? under(e) : undefined; drag.current = t ? { a: t, b: t, moved: false } : null; };
  const move = (e: React.PointerEvent) => {
    const d = drag.current; if (!d) return;
    const t = under(e); if (!t || t.q !== d.a.q || t.i === d.b.i) return;
    d.b = t; d.moved = true;
    window.getSelection()?.removeAllRanges();
    paint("in", Math.min(d.a.i, t.i), Math.max(d.a.i, t.i));
  };
  const up = () => {
    const d = drag.current; drag.current = null;
    if (!d?.moved) return;
    skip.current = true; // 놓을 때 따라오는 누름은 무시
    repeat(null, d.a.i < d.b.i ? tokens.slice(d.a.i, d.b.i + 1) : tokens.slice(d.b.i, d.a.i + 1));
  };
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (e.key === "Escape") player.current?.stop(); };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);

  return (
    <div ref={root} data-sheet="" className="flex w-full flex-col gap-4">
      <Bar s={s} speed={speed} marks={marks} got={groups.size - wrong.length} total={groups.size} pass={pass} unsaved={unsaved}
        onPlay={() => { if (s.on) player.current?.toggle(); else player.current?.question(Math.max(0, marks.indexOf(false))); }}
        onStop={() => player.current?.stop()} onSpeed={(r) => { setSpeed(r); player.current?.speed(r); }}
        onGo={(q) => { player.current?.preload(q); root.current?.querySelector(`#q${q + 1}`)?.scrollIntoView({ block: "start", behavior: "smooth" }); }} onSend={onFinish && send} />
      {s.failed && <Admonition type="destructive" title="음원을 불러오지 못했어" />}
      <div onClick={press} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { drag.current = null; }} className="flex flex-col gap-4">
        {set.script.map((x, q) => (
          <QuestionCard key={q} q={q} x={x} tokens={byQ[q]} vals={vals ?? NONE} playing={s.q === q} loop={loop} onCommit={commit} />
        ))}
      </div>
    </div>
  );
}
