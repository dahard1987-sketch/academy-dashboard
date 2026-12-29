"use client";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { StudentLink } from "@entities/student";
import type { Answers, Paper } from "./api";
import { circled, isFinal, markOf, scoreOf, type Answer, type ExamItem } from "./grade";
import { ItemBar } from "./ItemBar";
import { Total, Wrong } from "./Result";

export type Pupil = { id: string; name_ko: string; name_en: string | null };
const none: Answer = { response: null, mark: null, points: null };

/**
 * 학생 × 문항 표. 칸을 고르고 숫자만 치면 다음 칸으로 간다.
 * 객관식 1-5, 0은 무응답. 서술형 1 맞음, 2 부분, 3 틀림. 화살표로 옮기고 Backspace로 지운다
 */
export function ScoreGrid({ paper, pupils, answers }: { paper: Paper; pupils: Pupil[]; answers: Answers }) {
  const [at, setAt] = useState({ row: 0, col: 0 });
  const grid = useRef<HTMLDivElement>(null);
  const { items } = paper;
  const item = items[Math.min(at.col, items.length - 1)], who = pupils[Math.min(at.row, pupils.length - 1)];
  const cell = (no: number, sid: string) => answers.cell(paper.id, no, sid);
  useEffect(() => { grid.current?.querySelector("[aria-selected=true]")?.scrollIntoView({ block: "nearest", inline: "nearest" }); }, [at]);
  if (!item || !who) return null;

  const move = (step: number) => setAt((p) => {
    const n = p.row * items.length + p.col + step;
    return n < 0 || n >= pupils.length * items.length ? p : { row: Math.floor(n / items.length), col: n % items.length };
  });
  const put = (a: Answer) => { answers.save(paper.id, item.no, who.id, a); move(1); };
  const now = cell(item.no, who.id).a;
  const onKey = (e: React.KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const go = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
    const digit = e.code.match(/^(?:Digit|Numpad)([0-5])$/)?.[1]; // 한글 상태여도 되게 자판 자리로
    if (go) setAt((p) => ({ row: Math.max(0, Math.min(pupils.length - 1, p.row + go[0])), col: Math.max(0, Math.min(items.length - 1, p.col + go[1])) }));
    else if (e.key === "Backspace" || e.key === "Delete") { if (now) answers.save(paper.id, item.no, who.id, null); else if (e.key === "Backspace") move(-1); }
    else if (digit && !e.shiftKey && item.kind === "choice") put({ ...none, response: digit === "0" ? null : digit });
    else if (digit && !e.shiftKey && Number(digit) >= 1 && Number(digit) <= 3) put({ ...none, response: now?.response ?? null, mark: (["right", "partial", "wrong"] as const)[Number(digit) - 1] });
    else return;
    e.preventDefault();
  };
  return (
    <>
      <ItemBar key={`${paper.id}|${item.no}|${who.id}`} item={item} name={who.name_ko} {...cell(item.no, who.id)} onPick={(a) => { put(a); grid.current?.focus({ preventScroll: true }); }} onSave={(a) => answers.save(paper.id, item.no, who.id, a)} />
      <div ref={grid} role="grid" aria-label={`${paper.subject} 답`} tabIndex={0} onKeyDown={onKey} className="group/grid overflow-x-auto outline-none">
        <table className="border-separate border-spacing-0 text-sm">
          <thead>
            <tr className="text-xs text-foreground-lighter">
              <th className="sticky left-0 z-[2] min-w-[112px] border-b bg-background px-4 text-left font-normal sm:min-w-[148px]">학생</th>
              {items.map((i, c) => (
                <th key={i.no} className={clsx("h-12 w-10 min-w-10 border-b border-l px-1 text-center font-normal", c === at.col && "bg-surface-200 text-foreground")}>
                  <span className="tabular block text-foreground">{i.no}</span><span className="block">{i.kind === "choice" ? circled(i.answer) : "서"}</span>
                </th>
              ))}
              <th className="min-w-20 border-b border-l px-3 text-right font-normal">점수</th>
              <th className="min-w-40 border-b border-l px-3 text-left font-normal">틀린 문항</th>
            </tr>
          </thead>
          <tbody>
            {pupils.map((s, r) => {
              const score = scoreOf(items, (no) => cell(no, s.id).a);
              return (
                <tr key={s.id}>
                  <td className="sticky left-0 z-[1] border-b bg-background px-4 text-foreground"><StudentLink s={s}>{s.name_ko}{s.name_en && <span className="ml-1 hidden text-xs text-foreground-lighter sm:inline">{s.name_en}</span>}</StudentLink></td>
                  {items.map((i, c) => <Cell key={i.no} item={i} {...cell(i.no, s.id)} label={`${s.name_ko} ${i.no}번`} on={r === at.row && c === at.col} onClick={() => setAt({ row: r, col: c })} />)}
                  <td className="border-b border-l px-3 text-right"><Total s={score} /></td>
                  <td className="border-b border-l px-3"><Wrong s={score} /></td>
                </tr>
              );
            })}
            <tr className="tabular text-xs text-foreground-lighter">
              <td className="sticky left-0 z-[1] bg-background px-4 py-2">틀린 학생</td>
              {items.map((i) => { const n = pupils.filter((s) => { const m = markOf(i, cell(i.no, s.id).a); return m === "wrong" || m === "partial"; }).length; return <td key={i.no} className="border-l py-2 text-center">{n || ""}</td>; })}
              <td className="border-l px-3 py-2 text-right"><Average list={pupils.map((s) => scoreOf(items, (no) => cell(no, s.id).a))} /></td><td className="border-l" />
            </tr>
          </tbody>
        </table>
      </div>
    </>
  );
}

/** 점수가 다 정해진 학생들의 평균 */
export function Average({ list }: { list: ReturnType<typeof scoreOf>[] }) {
  const done = list.filter(isFinal);
  return <>{done.length ? `평균 ${Math.round((done.reduce((a, s) => a + s.score, 0) / done.length) * 10) / 10}` : ""}</>;
}

function Cell({ item, a, error, on, label, onClick }: { item: ExamItem; a?: Answer; error?: string; on: boolean; label: string; onClick: () => void }) {
  const m = markOf(item, a);
  return (
    <td role="gridcell" aria-label={label} aria-selected={on} onClick={onClick}
      className={clsx("tabular h-9 cursor-pointer select-none border-b border-l text-center", error ? "bg-destructive-500 text-white" : m === "wrong" ? "bg-destructive-200 font-semibold text-destructive-600" : m === "partial" ? "bg-warning-200 font-semibold text-warning-600" : "text-foreground-light",
        on && "shadow-[inset_0_0_0_2px_rgb(var(--brand)/0.4)] group-focus/grid:shadow-[inset_0_0_0_2px_rgb(var(--brand))]")}>
      {!a ? "" : item.kind === "choice" ? circled(a.response) : m === "right" ? "O" : m === "wrong" ? "X" : m === "partial" ? a.points ?? "△" : "·"}
    </td>
  );
}
