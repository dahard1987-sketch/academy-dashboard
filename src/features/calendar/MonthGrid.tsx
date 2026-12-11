"use client";
import clsx from "clsx";
import { addDays, today } from "@core";
import { weekBars, type Ev } from "./layout";
import { eventTitle } from "./format";

export type CalItem = Ev & { kind: string; title: string; title_ko?: string | null };
const BAR: Record<string, string> = {
  holiday: "bg-destructive-200 text-destructive-600 border-destructive/40", exam: "bg-warning-200 text-warning-600 border-warning/40",
  event: "bg-brand-200 text-brand-600 border-brand/40", session: "bg-brand-200/60 text-foreground-light border-brand/25",
  consultation: "bg-surface-300 text-foreground border-subject-sci/50", meeting: "bg-surface-300 text-foreground border-subject-kor/50",
  staff: "bg-surface-300 text-foreground border-subject-math/50",
};
export const DOT: Record<string, string> = {
  holiday: "bg-destructive", exam: "bg-warning", event: "bg-brand", session: "bg-brand/50", no_word_test: "bg-foreground-muted",
  staff: "bg-subject-math", meeting: "bg-subject-kor", consultation: "bg-subject-sci", lesson_no: "bg-border-stronger", weekly_focus: "bg-border-stronger",
};
const LANES = 3, ROW = 18, HEAD = 26;

/** 달력: 여러 날 일정은 칸을 가로지르는 띠, 하루 일정은 점 + 제목 */
export function MonthGrid({ month, events, selected, onSelect }: { month: string; events: CalItem[]; selected: string; onSelect: (d: string) => void }) {
  const t = today();
  const first = `${month}-01`;
  const start = addDays(first, -new Date(first + "T00:00").getDay());
  const weeks: string[] = [];
  for (let w = start; w.slice(0, 7) <= month; w = addDays(w, 7)) weeks.push(w);

  return (
    <div>
      {weeks.map((sun) => {
        const bars = weekBars(sun, events);
        const hiddenAt = (c: number) => bars.filter((b) => b.lane >= LANES && b.col <= c && c < b.col + b.span).length;
        return (
          <div key={sun} className="relative border-b last:border-b-0" style={{ height: HEAD + LANES * ROW + 22 }}>
            <div className="absolute inset-0 grid grid-cols-7">
              {Array.from({ length: 7 }, (_, i) => {
                const d = addDays(sun, i), out = d.slice(0, 7) !== month, n = hiddenAt(i);
                const holiday = events.some((e) => e.kind === "holiday" && e.start_date <= d && d <= e.end_date);
                return (
                  <button key={d} onClick={() => onSelect(d)}
                    className={clsx("relative flex flex-col items-start justify-start border-r p-1 text-left last:border-r-0", out && "bg-surface-75", d === selected && "bg-surface-200")}>
                    <span className={clsx("tabular inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs",
                      d === t ? "bg-brand text-white" : out ? "text-foreground-muted" : holiday || i === 0 ? "text-destructive-600" : "text-foreground-light")}>
                      {Number(d.slice(8))}
                    </span>
                    {n > 0 && <span className="absolute bottom-1 left-1.5 text-[11px] text-foreground-muted">+{n}</span>}
                  </button>
                );
              })}
            </div>
            {bars.filter((b) => b.lane < LANES).map((b) => {
              const multi = b.e.start_date !== b.e.end_date;
              return (
                <button key={`${b.e.id}-${sun}`} onClick={() => onSelect(b.e.start_date < sun ? sun : b.e.start_date)}
                  className={clsx("absolute flex items-center gap-1 truncate px-1.5 text-left text-[11px] leading-4",
                    multi ? clsx("border", BAR[b.e.kind] ?? "bg-surface-300 text-foreground-light border-border", b.head ? "rounded-l-md" : "border-l-0", b.tail ? "rounded-r-md" : "border-r-0")
                      : "text-foreground-light hover:text-foreground")}
                  style={{ top: HEAD + b.lane * ROW, height: ROW - 2, left: `calc(${(b.col / 7) * 100}% + ${b.head ? 3 : 0}px)`,
                    width: `calc(${(b.span / 7) * 100}% - ${(b.head ? 3 : 0) + (b.tail ? 3 : 0)}px)` }}>
                  {!multi && <span className={clsx("h-1.5 w-1.5 shrink-0 rounded-full", DOT[b.e.kind])} />}
                  <span className="hidden truncate sm:inline">{eventTitle(b.e)}</span>
                </button>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
