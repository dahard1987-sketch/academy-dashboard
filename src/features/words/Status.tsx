"use client";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Check } from "lucide-react";
import type { WordResult } from "@core";

type R = Partial<WordResult>;
export type WordState = "pass" | "retest" | "repass" | "refail" | "unable" | "leniency" | "ticket" | null;
export const LABEL: Record<Exclude<WordState, null>, string> = {
  pass: "통과", retest: "재시험", repass: "재통과", refail: "미통과", unable: "잔류불가", leniency: "봐줌", ticket: "면제권",
};
const TONE: Record<Exclude<WordState, null>, string> = {
  pass: "text-success-600", repass: "text-success-600", retest: "text-warning-600 bg-warning-200", refail: "text-destructive-600 bg-destructive-200",
  unable: "text-destructive-600 bg-destructive-200", leniency: "text-foreground-light bg-surface-300", ticket: "text-foreground-light bg-surface-300",
};

/** 점수·기준·예외로 상태를 정한다. 봐줌·면제권은 점수와 상관없이 통과 */
export function wordState(r: R | undefined, cut: number | null): WordState {
  if (r?.override) return r.override;
  if (r?.score == null || cut == null) return null;
  if (r.score >= cut) return "pass";
  return r.retest_result === "pass" ? "repass" : r.retest_result === "fail" ? "refail" : r.retest_result === "unable" ? "unable" : "retest";
}

/** 상태 표시. 통과는 체크만, 봐야 할 것(재시험, 미통과, 잔류불가)만 색 칸으로. 누르면 봐줌·면제권·재시험 결과를 고른다 */
export function StatusChip({ r, cut, save }: { r?: R; cut: number | null; save: (p: R) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  const st = wordState(r, cut);
  if (r?.score == null && !r?.override) return null;
  const failed = r?.score != null && cut != null && r.score < cut;
  const opt = (label: string, on: boolean, p: R) => (
    <button type="button" onClick={() => { save(p); setOpen(false); }}
      className={clsx("rounded-lg px-2 py-1.5 text-left text-caption touch:py-3", on ? "bg-surface-300 text-foreground" : "text-foreground-light hover:bg-surface-200")}>{label}</button>
  );
  return (
    <div ref={box} className="relative min-w-0 flex-1">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-label={st ? LABEL[st] : "상태"} aria-expanded={open}
        className={clsx("tabular flex h-8 w-full items-center justify-center whitespace-nowrap rounded-lg text-caption touch:h-11", st ? TONE[st] : "text-foreground-lighter", (!st || st === "pass" || st === "repass") && "hover:bg-surface-300")}>
        {st === "pass" ? <Check size={16} strokeWidth={2.5} /> : st ? LABEL[st] : "-"}{st === "repass" && r?.retest_score != null && ` ${r.retest_score}`}
      </button>
      {open && (
        <div className="absolute right-0 top-full z-20 mt-1 flex w-32 flex-col gap-0.5 rounded-xl border bg-background-alternative p-1 shadow-overlay">
          {opt("자동", !r?.override, { override: null })}
          {opt("봐줌", r?.override === "leniency", { override: "leniency" })}
          {opt("면제권", r?.override === "ticket", { override: "ticket" })}
          {failed && !r?.override && (<>
            <div className="my-0.5 border-t" />
            {opt("재통과", r?.retest_result === "pass", { retest_result: "pass" })}
            {opt("미통과", r?.retest_result === "fail", { retest_result: "fail", retest_score: null })}
            {opt("잔류불가", r?.retest_result === "unable", { retest_result: "unable", retest_score: null })}
            {r?.retest_result === "pass" && (
              <input aria-label="재시험 점수" type="number" placeholder="재시험 점수" defaultValue={r.retest_score ?? ""}
                onBlur={(e) => save({ retest_score: e.target.value === "" ? null : Number(e.target.value) })}
                className="mt-0.5 h-8 rounded-lg border border-border-control bg-control px-2 text-right text-caption text-foreground outline-none" />
            )}
          </>)}
        </div>
      )}
    </div>
  );
}
