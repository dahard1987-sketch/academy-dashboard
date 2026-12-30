"use client";
import { useEffect, useState } from "react";
import clsx from "clsx";
import { Check } from "lucide-react";
import { panelOpen } from "@ui";
import { Rows } from "../../choice";
import type { Activity } from "../../types";
import { rng, shuffle } from "../../rng";
import { SENTENCES } from "./data";
import { PartsLine, ROLE_TONE, srcOf, wordsOf, type Role, type Src } from "./words";

const ROLES: Role[] = ["S", "V", "O", "C", "M"];
const NAME: Record<Role, string> = { S: "주어", V: "동사", O: "목적어", C: "보어", M: "수식어" };
type Item = { id: string; src: Src; answer: string };
/** 답: 성분이 있는 단어 순서대로 역할 글자를 이은 문자열 */
const key = (s: Src) => wordsOf(s).filter((w) => w.role).map((w) => w.role).join("");
/** 답 문자열을 단어 위치별 역할로(문장부호는 빈칸) */
const spread = (s: Src, a: string) => { let k = 0; return wordsOf(s).map((w) => (w.role ? ((a[k++] ?? "") as Role | "") : "")); };

function Question({ item, answered, onAnswer }: { item: Item; answered?: string; onAnswer: (a: string) => void }) {
  const words = wordsOf(item.src);
  const [tool, setTool] = useState<Role>("S");
  const [paint, setPaint] = useState<(Role | "")[]>(() => words.map(() => ""));
  const full = words.every((w, i) => !w.role || paint[i]);
  const submit = () => { if (full && !answered) onAnswer(words.map((w, i) => (w.role ? paint[i] : "")).join("")); };
  useEffect(() => {
    if (answered) return;
    const on = (e: KeyboardEvent) => { if (panelOpen()) return; const r = ROLES[Number(e.key) - 1]; if (r) setTool(r); if (e.key === "Enter" && full && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); submit(); } };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  });
  if (answered) {
    const got = spread(item.src, answered);
    return <div className="flex flex-col items-center gap-6 text-2xl font-semibold sm:text-3xl"><PartsLine words={words} roles={got} wrong={words.map((w, i) => !!w.role && got[i] !== w.role)} /></div>;
  }
  return (
    <div className="flex flex-col gap-8">
      <p className="flex flex-wrap justify-center gap-y-3 text-2xl font-semibold sm:text-3xl">
        {words.map((w, i) => w.role ? (
          <button key={i} type="button" onClick={() => setPaint((p) => p.map((x, j) => (j === i ? (x === tool ? "" : tool) : x)))}
            className={clsx("ml-1.5 rounded-md px-1.5 py-0.5 transition-colors", paint[i] ? ROLE_TONE[paint[i] as Role] : "text-foreground hover:bg-surface-200")}>
            {w.text}
          </button>
        ) : <span key={i} className="-ml-0.5 self-end py-0.5 text-foreground">{w.text}</span>)}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        {ROLES.map((r, i) => (
          <button key={r} type="button" onClick={() => setTool(r)} aria-pressed={tool === r}
            className={clsx("relative flex h-14 w-20 flex-col items-center justify-center rounded-xl border-2 text-sm font-semibold", ROLE_TONE[r],
              tool === r ? "border-foreground" : "border-transparent opacity-70 hover:opacity-100")}>
            <kbd className="absolute left-1.5 top-1 text-[10px] font-normal opacity-60">{i + 1}</kbd>
            {r}<span className="text-xs font-normal">{NAME[r]}</span>
          </button>
        ))}
        <button type="button" onClick={submit} disabled={!full} aria-label="확인"
          className="ml-2 inline-flex h-14 w-14 items-center justify-center rounded-xl bg-brand text-white transition-colors hover:bg-brand-hover disabled:opacity-30">
          <Check size={22} strokeWidth={3} />
        </button>
      </div>
    </div>
  );
}

const pool: Item[] = SENTENCES.map((_, s) => { const src = srcOf(s); return { id: `pt-${s}`, src, answer: key(src) }; });

/** 문장 성분 구분: 모든 단어를 S, V, O, C, M으로 칠하고 확인. 전부 맞아야 1점 */
export const parts: Activity<Item, string> = {
  key: "parts", label: "문장 성분 구분", contentVersion: 1, maxQuestions: pool.length,
  defaults: { version: 1, questionCount: 10, passCorrect: 0 }, retry: true,
  prepare: (c, seed) => shuffle(pool, rng(seed)).slice(0, c.questionCount),
  grade: (item, a) => a.length === item.answer.length && /^[SVOCM]*$/.test(a) && a === item.answer,
  Question,
  Explain: ({ item }) => <Rows rows={[["정답", <PartsLine key="p" words={wordsOf(item.src)} />], ["해석", item.src[1]]]} />,
};
