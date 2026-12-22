"use client";
// 작은 조작 부품: 소리 고르기, 음량, 켬/끔, 시각 입력
import { useEffect, useRef, useState, type ComponentProps } from "react";
import clsx from "clsx";
import { Button } from "@/components/ui";
import { SOUNDS, hm, soundName } from "./status.ts";

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className={clsx("relative inline-flex h-[18px] w-[30px] shrink-0 items-center rounded-full transition-colors", on ? "bg-brand" : "bg-surface-300")}>
      <span className={clsx("h-[14px] w-[14px] rounded-full bg-white shadow transition-transform", on ? "translate-x-[14px]" : "translate-x-[2px]")} />
    </button>
  );
}

/** 아이콘 버튼. 마우스를 올리거나 키보드로 고르면 이름이 뜬다(꺼진 버튼도). 카드에 잘리지 않게 화면 기준으로 띄운다 */
export function IconButton({ label, ...p }: { label: string } & Omit<ComponentProps<typeof Button>, "aria-label" | "variant">) {
  const [at, setAt] = useState<{ x: number; y: number }>();
  const show = (e: { currentTarget: HTMLElement }) => { const r = e.currentTarget.getBoundingClientRect(); setAt({ x: r.left + r.width / 2, y: r.top - 6 }); };
  const hide = () => setAt(undefined);
  useEffect(() => {
    if (!at) return;
    window.addEventListener("scroll", hide, true);
    return () => window.removeEventListener("scroll", hide, true);
  }, [at]);
  return (
    <span className="inline-flex" onPointerEnter={(e) => e.pointerType !== "touch" && show(e)} onPointerLeave={hide} onPointerDown={hide}
      onFocus={(e) => e.target.matches(":focus-visible") && show(e)} onBlur={hide}>
      <Button variant="text" aria-label={label} {...p} />
      {at && <span aria-hidden style={{ left: at.x, top: at.y }} className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-md border bg-surface-100 px-2 py-1 text-xs text-foreground shadow-lg">{label}</span>}
    </span>
  );
}

/** 음량 0~max. 놓을 때 저장 */
export function Volume({ value, max = 100, onChange, label }: { value: number; max?: number; onChange: (v: number) => void; label: string }) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  const commit = () => v !== value && onChange(v);
  return (
    <span className="inline-flex items-center gap-2">
      <input type="range" min={0} max={max} value={v} aria-label={label} onChange={(e) => setV(Number(e.target.value))}
        onPointerUp={commit} onKeyUp={commit} onBlur={commit} className="h-1 w-24 accent-[#613F80]" />
      <span className="tabular w-7 text-right text-xs text-foreground-light">{v}</span>
    </span>
  );
}

/** 소리 이름을 누르면 아래에 16개 종 + 안내 음성이 펼쳐진다 */
export function SoundPick({ value, onChange, voice = false, label }: { value: string; onChange: (v: string) => void; voice?: boolean; label: string }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);
  return (
    <span ref={box} className="relative inline-block">
      <button type="button" aria-label={label} aria-expanded={open} onClick={() => setOpen(!open)}
        className="h-[26px] rounded-md border border-border-strong px-2 text-xs text-foreground hover:bg-surface-200">{soundName(value)}</button>
      {open && (
        <span className="absolute left-0 top-7 z-20 grid w-[280px] grid-cols-2 gap-1 rounded-md border bg-surface-100 p-1.5 shadow-lg">
          {SOUNDS.filter((s) => voice || s !== "PREVOICE").map((s) => (
            <button key={s} type="button" onClick={() => { onChange(s); setOpen(false); }}
              className={clsx("h-7 truncate rounded px-2 text-left text-xs", s === value ? "bg-brand text-white" : "hover:bg-surface-300")}>
              {soundName(s)}
            </button>
          ))}
        </span>
      )}
    </span>
  );
}

/** HH:MM(24시) 입력. "1430"처럼 숫자만 써도 된다. 나갈 때 저장 */
export function TimeBox({ value, onChange, label }: { value: number; onChange: (m: number) => void; label: string }) {
  const parse = (t: string) => { const x = t.replace(/\D/g, "").padStart(4, "0").slice(-4), h = Number(x.slice(0, 2)), m = Number(x.slice(2)); return h < 24 && m < 60 ? h * 60 + m : null; };
  return (
    <input inputMode="numeric" aria-label={label} defaultValue={hm(value)} key={value}
      onBlur={(e) => { const m = parse(e.target.value); if (m === null || m === value) e.target.value = hm(value); else onChange(m); }}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      className="tabular h-[26px] w-[52px] rounded-md border border-border-control bg-background-field px-1.5 text-center text-xs text-foreground" />
  );
}

/** 한 줄 글자 입력. 나갈 때 저장 */
export function TextBox({ value, onChange, label, className }: { value: string; onChange: (v: string) => void; label: string; className?: string }) {
  return (
    <input aria-label={label} defaultValue={value} key={value}
      onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== value) onChange(v); else e.target.value = value; }}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      className={clsx("h-[26px] rounded-md border border-transparent bg-transparent px-1.5 text-sm text-foreground hover:border-border-control focus:border-border-stronger focus:bg-background-field focus:outline-none", className)} />
  );
}
