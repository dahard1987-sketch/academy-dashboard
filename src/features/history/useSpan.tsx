"use client";
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { addDays, mdLabel, today } from "@core";
import { Button } from "@ui";

export const SPAN = 14;
/** 2주씩 앞뒤로 */
export function useSpan() {
  const [back, setBack] = useState(0);
  const to = addDays(today(), -back * SPAN), from = addDays(to, 1 - SPAN);
  const days = Array.from({ length: SPAN }, (_, i) => addDays(from, i));
  const bar = (
    <div className="flex items-center gap-1.5">
      <Button size="tiny" aria-label="앞 2주" onClick={() => setBack(back + 1)}><ChevronLeft size={14} /></Button>
      <span className="tabular w-36 text-center text-xs text-foreground-light">{mdLabel(from)} – {mdLabel(to)}</span>
      <Button size="tiny" aria-label="뒤 2주" disabled={!back} onClick={() => setBack(back - 1)}><ChevronRight size={14} /></Button>
    </div>
  );
  return { from, to, days, bar };
}

export const minutes = (ms: number) => (ms > 0 ? Math.max(1, Math.round(ms / 60_000)) : 0);
