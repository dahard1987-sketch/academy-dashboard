"use client";
import clsx from "clsx";
import { Maximize2, Minimize2 } from "lucide-react";
import { createContext, useContext, useEffect } from "react";

export type Focus = { on: boolean; toggle: () => void; mount: () => () => void };
export const FocusContext = createContext<Focus | null>(null);

/** 학습 전체화면 켜고 끄기. 학습 화면 안의 오른쪽 맨 위에 둔다(어느 화면이든 같은 자리). 이 단추가 없는 화면(오류 등)에서는 틀이 메뉴와 막대를 다시 보인다 */
export function FocusButton({ className }: { className?: string }) {
  const f = useContext(FocusContext), mount = f?.mount;
  useEffect(() => mount?.(), [mount]);
  if (!f) return null;
  const label = f.on ? "축소" : "전체화면", I = f.on ? Minimize2 : Maximize2;
  return (
    <button type="button" onClick={f.toggle} onMouseDown={(e) => e.preventDefault()} aria-label={label} title={label}
      className={clsx("inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-full text-sm font-semibold text-foreground-light hover:bg-surface-200 hover:text-foreground lg:px-3", className)}><I size={18} /><span className="hidden lg:inline">{label}</span></button>
  );
}
