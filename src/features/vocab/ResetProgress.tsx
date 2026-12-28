"use client";
import { useEffect, useRef, useState } from "react";
import { RotateCcw, Undo2 } from "lucide-react";
import { changed } from "@core";
import { VocabBar } from "./DaysPicker";
import { resetProgress, undoReset, useUndos, type Progress } from "./api";

type Props = { test: number; student: string; name: string };

/** 처음 누르면 열리고, 밖을 누르거나 Esc면 닫힌다. 열린 뒤 "리셋"을 눌러야 지운다. 지운 뒤에는 그 자리에 "되돌리기"가 남는다 */
function useReset({ test, student }: Props) {
  const undo = !!useUndos().data?.has(`${test}:${student}`);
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
  const toggle = () => { setErr(null); setOpen((o) => !o); };
  const run = async (kind: "reset" | "undo") => {
    setBusy(true); setErr(null);
    try { await (kind === "undo" ? undoReset : resetProgress)(test, student); await changed.vocabProgress(student); if (kind === "undo") setOpen(false); } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  return { open, busy, err, box, toggle, run, undo };
}
const BTN = "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded px-2 py-1 text-xs font-medium disabled:opacity-50";
const Go = ({ r, name, reset }: { r: ReturnType<typeof useReset>; name: string; /** 지울 것이 있음 */ reset: boolean }) => (<>
  {r.undo && <button type="button" onClick={() => void r.run("undo")} disabled={r.busy} aria-label={`${name} 리셋 되돌리기`} className={`${BTN} bg-surface-300 text-foreground hover:bg-brand hover:text-white`}><Undo2 size={12} />되돌리기</button>}
  {reset && <button type="button" onClick={() => void r.run("reset")} disabled={r.busy} aria-label={`${name} 단어 진도 리셋`}
    className={`${BTN} bg-destructive-200 text-destructive-600 hover:bg-destructive hover:text-white`}><RotateCcw size={12} />리셋</button>}
</>);
const Err = ({ children }: { children: string }) => <span role="alert" className="break-words text-xs text-destructive-600">{children}</span>;

/** 단어시험 표 칸의 진도 막대. 누르면 바로 아래에 진도와 리셋 */
export function ProgressReset({ p, ...who }: Props & { p?: Progress }) {
  const r = useReset(who);
  if (!p?.total) return null;
  if (!p.seen && !r.undo) return <VocabBar p={p} />;
  return (
    <span ref={r.box} className="relative block">
      <button type="button" onClick={r.toggle} aria-expanded={r.open} aria-label={`${who.name} 단어 진도 ${p.known}/${p.total}`}
        className="-mb-1.5 -mt-0.5 block w-full rounded pb-1.5 pt-0.5 hover:bg-surface-300"><VocabBar p={p} /></button>
      {r.open && (
        <span className="absolute left-0 top-full z-20 mt-2 flex min-w-32 flex-col gap-1 rounded-md border bg-background-alternative p-1.5 shadow-overlay">
          <span className="flex items-center justify-between gap-2"><span className="tabular pl-1 text-xs text-foreground-light">{p.known}/{p.total}</span><span className="flex gap-1"><Go r={r} name={who.name} reset={p.seen > 0} /></span></span>
          {r.err && <Err>{r.err}</Err>}
        </span>
      )}
    </span>
  );
}

/** 단어 세트 줄 끝의 리셋 아이콘. 누르면 그 위에 "리셋"이 뜬다(줄이 밀리지 않게) */
export function ResetIcon({ some, ...who }: Props & { /** 지울 진도가 있음 */ some: boolean }) {
  const r = useReset(who);
  if (!some && !r.undo) return <span className="w-[26px] shrink-0" />;
  const Icon = some ? RotateCcw : Undo2;
  return (
    <span ref={r.box} className="relative shrink-0">
      <button type="button" onClick={r.toggle} aria-expanded={r.open} aria-label={`${who.name} 리셋`} className="block rounded p-1.5 text-foreground-lighter hover:bg-surface-300 hover:text-foreground"><Icon size={14} /></button>
      {r.open && <span className="absolute right-0 top-1/2 z-10 flex -translate-y-1/2 items-center gap-2 whitespace-nowrap bg-surface-100 pl-6">{r.err && <Err>{r.err}</Err>}<Go r={r} name={who.name} reset={some} /></span>}
    </span>
  );
}
