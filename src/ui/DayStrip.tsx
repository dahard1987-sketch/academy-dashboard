"use client";
import clsx from "clsx";
import Link from "next/link";
import { fmtMin, hhmm, toMin } from "@core";
import { pack, tintOf, type GridSlot, type SlotLabel } from "./timetableLayout";

/** 오늘 시간축 + '지금' 선 */
/** href: 수업 칸을 누르면 갈 곳(반 화면 등) */
export function DayStrip<S extends GridSlot>({ slots, label, nowMin, href }: { slots: S[]; label: SlotLabel<S>; nowMin: number; href?: (s: S) => string | null }) {
  if (slots.length === 0) return <p className="py-6 text-center text-sm text-foreground-lighter">오늘 수업 없음</p>;
  const mins = slots.flatMap((s) => [toMin(s.start_time), toMin(s.end_time)]);
  const from = Math.floor(Math.min(...mins) / 60) * 60, to = Math.ceil(Math.max(...mins) / 60) * 60;
  const pct = (m: number) => ((m - from) / (to - from)) * 100;
  const hours = Array.from({ length: (to - from) / 60 + 1 }, (_, i) => from + i * 60);
  return (
    <div className="scrollbar-none -mx-5 overflow-x-auto px-5">
      <div className="relative min-w-[640px] pt-6">
        {hours.map((h) => (
          <div key={h} className="absolute bottom-0 top-0 border-l border-border-muted" style={{ left: `${pct(h)}%` }}>
            <span className="tabular absolute left-1 top-0 text-[11px] text-foreground-muted">{h / 60}</span>
          </div>
        ))}
        <div className="relative h-[60px]">
          {pack(slots).map(({ s, lane, lanes }) => {
            const l = label(s); const st = toMin(s.start_time), en = toMin(s.end_time);
            const live = st <= nowMin && nowMin < en;
            const go = href?.(s);
            const props = {
              className: clsx("absolute z-[1] flex flex-col justify-center overflow-hidden rounded-md border px-2", tintOf(l.colorKey), en <= nowMin && "opacity-50", live && "ring-2 ring-brand", go && "hover:brightness-95"),
              style: { left: `${pct(st)}%`, width: `calc(${pct(en) - pct(st)}% - 3px)`, top: `${(lane / lanes) * 100}%`, height: `calc(${100 / lanes}% - 2px)` },
            };
            const body = (<>
              <p className="truncate text-[12px] text-foreground">{l.title}</p>
              {lanes === 1 && <p className="tabular truncate text-[11px] text-foreground-lighter">{hhmm(s.start_time)}–{hhmm(s.end_time)} · {l.sub}</p>}
            </>);
            return go ? <Link key={s.id} href={go} prefetch={false} {...props}>{body}</Link> : <div key={s.id} {...props}>{body}</div>;
          })}
        </div>
        {nowMin > from && nowMin < to && (
          <div className="pointer-events-none absolute bottom-0 top-4 z-10 w-0" style={{ left: `${pct(nowMin)}%` }}>
            <div className="absolute bottom-0 top-2 -ml-px w-[2px] bg-brand" />
            <span className="tabular absolute -top-1 -translate-x-1/2 rounded bg-brand px-1.5 py-0.5 text-[11px] text-white">{fmtMin(nowMin)}</span>
          </div>
        )}
      </div>
    </div>
  );
}
