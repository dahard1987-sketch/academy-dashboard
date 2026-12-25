"use client";
import clsx from "clsx";
import { useRouter } from "next/navigation";
import { DAY_LABEL, addDays, to, today, weekdayOf } from "@core";
import { DOT, eventTitle, weekBars, type CalItem } from "@features/calendar";

/** 이번 주(일요일부터 토요일) 일정 띠. 날짜를 누르면 그 날 학원 일정으로 */
export const weekSunday = (d: string) => addDays(d, -weekdayOf(d));
export function WeekStrip({ events }: { events: CalItem[] }) {
  const router = useRouter();
  const t = today();
  const sun = weekSunday(t);
  const bars = weekBars(sun, events);
  const lanes = Math.max(1, ...bars.map((b) => b.lane + 1));
  return (
    <div className="relative" style={{ height: 30 + lanes * 22 + 6 }}>
      <div className="absolute inset-0 grid grid-cols-7">
        {Array.from({ length: 7 }, (_, i) => {
          const d = addDays(sun, i);
          return (
            <button key={d} onClick={() => router.push(to.calendar(d))} className={clsx("flex flex-col items-start justify-start border-r px-2 pt-1.5 text-left last:border-r-0", d === t && "bg-brand-200")}>
              <span className={clsx("tabular text-xs", d === t ? "text-brand-600" : i === 0 ? "text-destructive-600" : "text-foreground-light")}>{DAY_LABEL[i]} {Number(d.slice(8))}</span>
            </button>
          );
        })}
      </div>
      {bars.map((b) => (
        <div key={b.e.id} title={eventTitle(b.e)}
          className={clsx("absolute flex items-center gap-1 truncate rounded px-1.5 text-[11px] leading-4 text-foreground", b.span > 1 ? "border bg-surface-200" : "")}
          style={{ top: 30 + b.lane * 22, height: 20, left: `calc(${(b.col / 7) * 100}% + 3px)`, width: `calc(${(b.span / 7) * 100}% - 6px)` }}>
          <span className={clsx("h-1.5 w-1.5 shrink-0 rounded-full", DOT[b.e.kind])} /><span className="truncate">{eventTitle(b.e)}</span>
        </div>
      ))}
    </div>
  );
}
