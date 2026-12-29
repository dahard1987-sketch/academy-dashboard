"use client";
import { useState } from "react";
import { RotateCcw, X } from "lucide-react";
import { changed } from "@core";
import { myReset } from "@features/vocab";

/** 학생: 암기도 초기화. 누르면 그 자리에서 이 세트인지 모든 세트인지 고른다 */
export function MyReset({ test, onDone }: { test: number; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const run = async (one: boolean) => {
    setBusy(true); setFailed(false);
    try { await myReset(one ? test : undefined); await changed.records(); setOpen(false); onDone(); } catch { setFailed(true); }
    setBusy(false);
  };
  const pick = "inline-flex h-10 flex-1 items-center justify-center whitespace-nowrap rounded-xl bg-destructive-200 px-4 text-sm font-bold text-destructive-600 transition hover:bg-destructive hover:text-white disabled:opacity-50";
  return (
    <div className="flex h-10 items-center gap-2">
      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className="-ml-2 inline-flex h-10 items-center gap-1.5 rounded-xl px-2 text-sm font-semibold text-foreground-lighter hover:text-foreground"><RotateCcw size={15} />암기도 초기화</button>
      ) : <>
        <button type="button" onClick={() => void run(true)} disabled={busy} className={pick}>이 세트</button>
        <button type="button" onClick={() => void run(false)} disabled={busy} className={pick}>모든 세트</button>
        <button type="button" onClick={() => setOpen(false)} disabled={busy} aria-label="닫기" className="inline-flex size-10 items-center justify-center rounded-xl text-foreground-light hover:bg-surface-200"><X size={18} /></button>
      </>}
      {failed && <span role="alert" className="text-xs text-destructive-600">다시 눌러 줘</span>}
    </div>
  );
}
