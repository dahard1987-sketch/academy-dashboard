import clsx from "clsx";
import { today } from "@core";

export const daysLeft = (due: string) => Math.round((Date.parse(due) - Date.parse(today())) / 864e5);
export const dueLabel = (due: string) => { const d = daysLeft(due); return d < 0 ? `D+${-d}` : d === 0 ? "오늘" : d === 1 ? "내일" : `D-${d}`; };

/** 급함의 색: 오늘(지난 것도) 빨강, 내일 주황, 2에서 3일 노랑, 그 뒤 보라(큰 카드)와 회색(작은 카드) */
export function dueTone(due: string) {
  const d = daysLeft(due);
  if (d <= 0) return { solid: "bg-destructive text-white", soft: "bg-destructive/10 text-destructive-600", bar: "bg-destructive" };
  if (d === 1) return { solid: "bg-subject-sci text-white", soft: "bg-subject-sci/10 text-subject-sci", bar: "bg-subject-sci" };
  if (d <= 3) return { solid: "bg-warning text-[#3a2500]", soft: "bg-warning/15 text-warning-600", bar: "bg-warning" };
  return { solid: "bg-brand text-white", soft: "bg-surface-200 text-foreground-light", bar: "bg-foreground-muted" };
}

export function DueChip({ due, className }: { due: string; className?: string }) {
  return <span className={clsx("tabular inline-flex h-7 shrink-0 items-center rounded-lg px-2.5 text-sm font-bold", dueTone(due).soft, className)}>{dueLabel(due)}</span>;
}
