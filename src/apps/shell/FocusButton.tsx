"use client";
import clsx from "clsx";
import { Maximize, Minimize } from "lucide-react";
import { createContext, useContext, useEffect } from "react";

export type Focus = { on: boolean; toggle: () => void; mount: () => () => void };
export const FocusContext = createContext<Focus | null>(null);

/** 학습 전체화면 켜고 끄기. 위쪽 막대가 아니라 학습 화면 안에 둔다. 이 단추가 없는 화면(오류 등)에서는 틀이 메뉴와 막대를 다시 보인다 */
export function FocusButton({ className }: { className?: string }) {
  const f = useContext(FocusContext), mount = f?.mount;
  useEffect(() => mount?.(), [mount]);
  if (!f) return null;
  const label = f.on ? "전체화면 끝내기" : "전체화면", I = f.on ? Minimize : Maximize;
  return (
    <button type="button" onClick={f.toggle} onMouseDown={(e) => e.preventDefault()} aria-label={label} title={label}
      className={clsx("inline-flex size-9 shrink-0 items-center justify-center rounded-full text-foreground-muted hover:bg-surface-200 hover:text-foreground", className)}><I size={17} /></button>
  );
}
