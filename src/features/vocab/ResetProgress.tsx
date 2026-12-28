"use client";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Eraser, Undo2, Users } from "lucide-react";
import { changed } from "@core";
import { VocabBar } from "./DaysPicker";
import { resetProgress, markUndo, undoReset, useUndos, type Progress } from "./api";

/** student가 없으면 반 전체 */
type Who = { test: number; student?: string; name: string };

/** 처음 누르면 열리고, 밖을 누르거나 Esc면 닫힌다. 열린 뒤 지우개를 눌러야 지운다. 지운 뒤에는 그 자리에 되돌리기가 남는다 */
function useReset({ test, student }: Who) {
  const undo = !!useUndos().data?.has(`${test}:${student ?? "*"}`);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const out = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); setOpen(false); } };
    document.addEventListener("mousedown", out);
    document.addEventListener("keydown", esc, true);
    return () => { document.removeEventListener("mousedown", out); document.removeEventListener("keydown", esc, true); };
  }, [open]);
  const run = async (kind: "reset" | "undo") => {
    setBusy(true); setErr(null);
    try { await (kind === "undo" ? undoReset : resetProgress)(test, student); markUndo(`${test}:${student ?? "*"}`, kind === "reset"); await changed.vocabProgress(student); return true; } catch (e) { setErr((e as Error).message); return false; } finally { setBusy(false); }
  };
  return { open, setOpen, busy, err, box, run, undo };
}
const Err = ({ children }: { children: string }) => <span role="alert" className="break-words px-1 text-xs text-destructive-600">{children}</span>;
const Tool = ({ label, tone, busy, onClick, children }: { label: string; tone: "plain" | "danger" | "undo"; busy: boolean; onClick: () => void; children: React.ReactNode }) => (
  <button type="button" aria-label={label} disabled={busy} onClick={onClick}
    className={clsx("inline-flex size-7 shrink-0 items-center justify-center rounded-full transition duration-150 active:scale-90 disabled:opacity-40 motion-reduce:transform-none",
      tone === "danger" ? "bg-destructive-200 text-destructive-600 hover:bg-destructive hover:text-white" : tone === "undo" ? "text-brand-600 hover:bg-brand/10" : "text-foreground-lighter hover:bg-surface-300 hover:text-foreground")}>{children}</button>
);

/** 단어시험 표의 진도 막대(학생 칸, 맨 아래 반 전체). 누르면 바로 아래에 진도와 지우개, 되돌리기. people: 반 전체에서 진도가 있는 학생 수 */
export function ProgressReset({ p, people, ...who }: Who & { p?: Progress; people?: number }) {
  const r = useReset(who);
  if (!p?.total) return null;
  if (!p.seen && !r.undo) return <VocabBar p={p} />;
  return (
    <span ref={r.box} className="relative block">
      <button type="button" onClick={() => r.setOpen(!r.open)} aria-expanded={r.open} aria-label={`${who.name} 단어 진도 ${p.known}/${p.total}`}
        className="-mb-1.5 -mt-0.5 block w-full rounded pb-1.5 pt-0.5 hover:bg-surface-300"><VocabBar p={p} /></button>
      {r.open && (
        <span className="absolute left-1/2 top-full z-20 mt-2 flex -translate-x-1/2 flex-col rounded-2xl border bg-background-alternative p-1 shadow-overlay">
          <span className="flex items-center gap-1">
            {people !== 0 && <span className="tabular inline-flex items-center gap-1 whitespace-nowrap px-2 text-xs text-foreground-light">{people == null ? `${p.known}/${p.total}` : <><Users size={13} />{people}</>}</span>}
            {r.undo && <Tool label={`${who.name} 리셋 되돌리기`} tone="undo" busy={r.busy} onClick={() => void r.run("undo").then((ok) => ok && r.setOpen(false))}><Undo2 size={15} /></Tool>}
            {p.seen > 0 && <Tool label={`${who.name} 단어 진도 리셋`} tone="danger" busy={r.busy} onClick={() => void r.run("reset")}><Eraser size={15} /></Tool>}
          </span>
          {r.err && <Err>{r.err}</Err>}
        </span>
      )}
    </span>
  );
}

/** 단어 세트 줄 끝. 지우개를 누르면 빨갛게 되고, 한 번 더 누르면 지운다. 지운 뒤에는 같은 자리가 되돌리기 */
export function ResetIcon({ some, ...who }: Who & { /** 지울 진도가 있음 */ some: boolean }) {
  const r = useReset(who);
  return (
    <span ref={r.box} className="flex min-w-7 shrink-0 items-center justify-end">
      {r.err && <Err>{r.err}</Err>}
      {r.undo && <Tool label={`${who.name} 리셋 되돌리기`} tone="undo" busy={r.busy} onClick={() => void r.run("undo")}><Undo2 size={15} /></Tool>}
      {some && <Tool label={`${who.name} ${r.open ? "단어 진도 " : ""}리셋`} tone={r.open ? "danger" : "plain"} busy={r.busy}
        onClick={() => { if (!r.open) r.setOpen(true); else void r.run("reset").then(() => r.setOpen(false)); }}><Eraser size={15} /></Tool>}
    </span>
  );
}
