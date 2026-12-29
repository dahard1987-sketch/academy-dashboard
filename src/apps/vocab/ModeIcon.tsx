import clsx from "clsx";
import type { Mode } from "@features/vocab";

/** 학습 방식 심볼(직접 그림, 단색). 흐린 조각은 배경, 진한 조각은 학생이 하는 일 */
export function ModeIcon({ mode, size = 20, className }: { mode: Mode | "again"; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="currentColor" aria-hidden className={clsx("shrink-0", className)}>
      {mode === "flash" && <><rect x="5" y="2" width="12" height="9" rx="2" opacity=".35" /><rect x="3" y="7" width="12" height="9" rx="2" /></>}
      {mode === "choice" && <>
        <rect x="2" y="2" width="7" height="7" rx="2" opacity=".35" /><rect x="11" y="2" width="7" height="7" rx="2" />
        <rect x="2" y="11" width="7" height="7" rx="2" opacity=".35" /><rect x="11" y="11" width="7" height="7" rx="2" opacity=".35" />
      </>}
      {mode === "typing" && <><rect x="2" y="15" width="16" height="3" rx="1.5" opacity=".35" /><rect x="3" y="5" width="8" height="7" rx="2" /><rect x="13" y="3" width="2.5" height="10" rx="1.2" /></>}
      {mode === "example" && <>
        <rect x="2" y="3" width="16" height="3" rx="1.5" opacity=".35" /><rect x="2" y="9" width="4" height="3" rx="1.5" opacity=".35" />
        <rect x="7.5" y="8" width="7" height="5" rx="1.5" /><rect x="16" y="9" width="2" height="3" rx="1" opacity=".35" />
        <rect x="2" y="15" width="10" height="3" rx="1.5" opacity=".35" />
      </>}
      {mode === "irregular" && <>
        <rect x="2" y="2" width="16" height="4" rx="2" opacity=".35" /><rect x="2" y="8" width="7" height="4" rx="2" /><rect x="11" y="8" width="7" height="4" rx="2" />
        <rect x="2" y="14" width="7" height="4" rx="2" opacity=".35" /><rect x="11" y="14" width="7" height="4" rx="2" opacity=".35" />
      </>}
      {mode === "again" && <><path d="M10 2a8 8 0 1 0 8 8h-3a5 5 0 1 1-5-5z" opacity=".35" /><path d="M10 0l6 3.5L10 7z" /></>}
      {mode === "listen" && <>
        <rect x="2" y="8" width="2.5" height="4" rx="1.2" opacity=".35" /><rect x="6" y="5" width="2.5" height="10" rx="1.2" />
        <rect x="10" y="2" width="2.5" height="16" rx="1.2" /><rect x="14" y="6" width="2.5" height="8" rx="1.2" />
      </>}
    </svg>
  );
}
