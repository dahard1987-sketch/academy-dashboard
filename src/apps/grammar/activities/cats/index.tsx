"use client";
import { useEffect, useState } from "react";
import clsx from "clsx";
import { Check } from "lucide-react";
import { panelOpen } from "@ui";
import { Choices } from "../../choice";
import type { Activity } from "../../types";
import { catItems, readOk, type CatItem, type ReadItem, type SayItem } from "./boards";
import { Cat, type Move } from "./Cat";

type Ask<I> = { item: I; answered?: string; onAnswer: (a: string) => void };
const WIDTH: Record<number, string> = { 2: "max-w-[14rem] grid-cols-2", 3: "max-w-[20rem] grid-cols-3", 6: "max-w-[17rem] grid-cols-3", 9: "max-w-[13rem] grid-cols-3 sm:max-w-[15rem]" };
// 판이 바뀌어도 아래 보기가 움직이지 않게 높이를 고정한다
const Field = ({ n, children }: { n: number; children: React.ReactNode }) => (
  <div className="flex h-52 items-center sm:h-60"><div className={clsx("mx-auto grid w-full gap-x-2 gap-y-1", WIDTH[n])}>{children}</div></div>
);

/** 고른 말의 뜻대로 움직일 고양이: the가 붙으면 남은 전부, 없는 말이면 갸웃 */
function reaction(item: SayItem, answered: string): { cats: number[]; move: Move } | null {
  if (answered === item.answer) return item.end ? { cats: item.now, move: "jump" } : null;
  const left = [...item.now, ...item.rest];
  if (item.done.length && item.rest.length && answered === (item.noun ? "the other" : "the others")) return { cats: left, move: "jump" };
  return { cats: item.now, move: "tilt" };
}

function Say({ item, answered, onAnswer }: Ask<SayItem>) {
  const wrong = answered !== undefined && answered !== item.answer;
  // 틀리면 고른 말대로 먼저 움직이고, 이어서 바른 말대로 다시 뛴다
  const [fixed, setFixed] = useState(false);
  useEffect(() => { if (!wrong) return; const t = setTimeout(() => setFixed(true), 1100); return () => clearTimeout(t); }, [wrong]);
  const act = answered === undefined ? null : fixed ? { cats: item.now, move: "jump" as Move } : reaction(item, answered);
  const noun = item.pair[0].split(" ").pop();
  return (
    <div className="flex flex-col gap-6">
      <Field n={item.coats.length}>
        {item.coats.map((coat, i) => {
          const move = act?.cats.includes(i) ? act.move : undefined;
          return <Cat key={`${i}-${fixed}`} coat={coat} done={item.done.includes(i)} ring={item.now.includes(i)} draw={!item.again && !fixed} move={move} delay={move === "jump" ? act!.cats.indexOf(i) * 45 : 0} />;
        })}
      </Field>
      <p className="flex h-12 items-end justify-center gap-3 text-3xl font-semibold tracking-tight text-foreground">
        <span className={clsx("min-w-[9.5rem] border-b-4 pb-1 text-center leading-none", !answered ? "border-brand" : wrong && !fixed ? "border-destructive text-destructive-600" : "border-success text-success-600")}>{(fixed ? item.answer : answered) ?? "\u00a0"}</span>
        {item.noun ? <span className={clsx("pb-2 leading-none", item.again && "cat-come")}>{item.noun}</span>
          : item.again && <span aria-hidden className="w-0 pb-2 leading-none"><span className="cat-drop inline-block">{noun}</span></span>}
      </p>
      <Choices options={item.options.map((o) => ({ value: o, label: o }))} answer={item.answer} answered={answered} onAnswer={onAnswer} />
    </div>
  );
}

function Read({ item, answered, onAnswer }: Ask<ReadItem>) {
  const [on, setOn] = useState<number[]>([]);
  const picked = answered === undefined ? on : answered.split(",").map(Number);
  const submit = () => { if (on.length && answered === undefined) onAnswer([...on].sort((a, b) => a - b).join(",")); };
  useEffect(() => {
    if (answered !== undefined) return;
    const key = (e: KeyboardEvent) => { if (!panelOpen() && e.key === "Enter" && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); submit(); } };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  return (
    <div className="flex flex-col gap-6">
      <Field n={item.coats.length}>
        {item.coats.map((coat, i) => {
          const done = item.done.includes(i), sel = picked.includes(i);
          return (
            <button key={i} type="button" disabled={done || answered !== undefined} aria-pressed={sel} aria-label={`고양이 ${i + 1}`} className="rounded-full"
              onClick={() => setOn((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i]))}>
              <Cat coat={coat} done={done} ring={sel} draw move={answered === undefined || done ? undefined : sel ? "jump" : "sleep"} />
            </button>
          );
        })}
      </Field>
      <p className="flex h-12 flex-wrap items-end justify-center gap-x-3 text-2xl font-semibold leading-none tracking-tight text-foreground sm:text-3xl">
        <span className="text-brand-600">{item.say}</span><span>The others sleep.</span>
      </p>
      <button type="button" onClick={submit} disabled={!on.length || answered !== undefined} aria-label="확인"
        className="mx-auto inline-flex h-20 w-full max-w-xs items-center justify-center rounded-xl bg-brand text-white transition-colors hover:bg-brand-hover disabled:opacity-30"><Check size={26} strokeWidth={3} /></button>
    </div>
  );
}

/** 해설: 말 두 꼴(짝의 첫 문항이면 다음 답이 보이지 않게 지금 꼴만), 또는 누가 뛰고 누가 자는지. 설명 글은 없다 */
function Explain({ item }: { item: CatItem }) {
  if (item.kind === "say") return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xl font-semibold text-foreground">
      {item.pair.map((w, i) => (item.end || (i === 0) === !!item.noun) && <span key={i} className={clsx("rounded-md px-2 py-0.5", (i === 0) === !!item.noun ? "bg-success-200 text-success-600" : "text-foreground-light")}>{w}</span>)}
    </p>
  );
  const n = item.many ? 2 : 1;
  const row = (text: string, spots: number[], sleep?: boolean) => (
    <div className="flex items-center gap-2"><span className="w-28 font-semibold text-foreground">{text}</span>{spots.map((i) => <span key={i} className="w-9"><Cat coat={item.coats[i]} move={sleep ? "sleep" : undefined} ring={!sleep} /></span>)}</div>
  );
  return <div className="flex flex-col gap-1">{row(item.many ? "Others" : "Another", item.rest.slice(0, n))}{row("The others", item.rest.slice(n), true)}</div>;
}

const COUNT = catItems(1).length;

/** 고양이 훈련법: 동그라미를 보고 one, some, another, other(s), the other(s)를 고르면 고양이가 그 말대로 움직인다 */
export const cats: Activity<CatItem, string> = {
  key: "cats", label: "고양이 훈련법", contentVersion: 1, maxQuestions: COUNT,
  defaults: { version: 1, questionCount: COUNT, passCorrect: Math.ceil(COUNT * 0.8) },
  prepare: (_, seed) => catItems(seed),
  grade: (item, a) => (item.kind === "say" ? a === item.answer : readOk(item, a)),
  flow: (item) => (item.kind === "say" && !item.end ? 450 : 950),
  Question: ({ item, ...p }) => (item.kind === "say" ? <Say item={item} {...p} /> : <Read item={item} {...p} />),
  Explain,
};
