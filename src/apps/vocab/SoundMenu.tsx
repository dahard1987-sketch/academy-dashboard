"use client";
import { useState } from "react";
import clsx from "clsx";
import { AudioLines, Check, VolumeX } from "lucide-react";
import { KEYS, setPref, unmute, useMuted, usePrefs, type KeySound } from "./prefs";
import { clack, ding } from "./sfx";

/** 효과음 고르기: 채점음 켜고 끄기, 자판 소리 종류. 고르면 바로 들려준다. 소리를 쉬는 중(muted)이면 다시 켜는 단추 */
export function SoundMenu() {
  const { fx, keys } = usePrefs();
  const [open, setOpen] = useState(false);
  const quiet = useMuted();
  if (quiet) return <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { unmute(); if (fx) ding(true); }} aria-label="소리 켜기" className="-mr-2 inline-flex size-9 items-center justify-center rounded-full text-warning-600 hover:bg-surface-200"><VolumeX size={17} /></button>;
  const row = "flex h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-semibold text-foreground hover:bg-surface-200";
  const mark = (on: boolean) => <Check size={16} strokeWidth={3} className={clsx("ml-auto text-brand-600", !on && "invisible")} />;
  return (
    <div className="relative -mr-2" onMouseDown={(e) => e.preventDefault()} onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}>
      <button type="button" onClick={() => setOpen(!open)} aria-label="효과음" title="효과음" aria-expanded={open}
        className={clsx("inline-flex size-9 items-center justify-center rounded-full hover:bg-surface-200", fx || keys !== "off" ? "text-brand-600" : "text-foreground-muted")}><AudioLines size={17} /></button>
      {open && <>
        <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
        <div className="absolute right-0 top-10 z-50 w-40 rounded-xl border border-default bg-surface-100 p-1.5 shadow-overlay">
          <button type="button" aria-pressed={fx} onClick={() => { setPref("fx", !fx); if (!fx) ding(true); }} className={row}>채점음{mark(fx)}</button>
          <div role="radiogroup" aria-label="키보드 소리" className="mt-1 border-t border-default pt-1">
            {(Object.keys(KEYS) as KeySound[]).map((k) => (
              <button key={k} type="button" role="radio" aria-checked={keys === k} onClick={() => { setPref("keys", k); for (const t of [0, 130, 250, 400]) setTimeout(clack, t); }} className={row}>{KEYS[k]}{mark(keys === k)}</button>
            ))}
          </div>
        </div>
      </>}
    </div>
  );
}
