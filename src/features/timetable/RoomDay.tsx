"use client";
import clsx from "clsx";
import { hhmm, toMin } from "@core";
import { pack, tintOf } from "@ui";
import { ClassLink } from "@entities/class";
import { RoomLink } from "@entities/room";
import { CLOSE, OPEN, occupancy } from "./occupancy";
import type { Slot } from "./api";

const pct = (m: number) => ((m - OPEN) / (CLOSE - OPEN)) * 100;
export const HOURS = Array.from({ length: Math.floor((CLOSE - OPEN) / 60) + 1 }, (_, i) => Math.ceil(OPEN / 60) * 60 + i * 60).filter((h) => h <= CLOSE);
const ROW = 52; // 한 줄 높이(px)

/** 시간 눈금 */
export function HourAxis() {
  return (
    <div className="relative ml-24 h-5">
      {HOURS.map((h) => <span key={h} className="tabular absolute -translate-x-1/2 text-[11px] text-foreground-muted" style={{ left: `${pct(h)}%` }}>{h / 60}</span>)}
    </div>
  );
}

/** 교실 하나의 하루. 같은 시간에 쓰는 반은 위아래 줄로 나란히 */
export function RoomDay({ room, slots, className, nowMin }: { room: { id: string; name: string }; slots: Slot[]; className: (id: string) => string; nowMin?: number }) {
  const inside = slots.filter((s) => toMin(s.end_time) > OPEN && toMin(s.start_time) < CLOSE);
  const placed = pack(inside);
  const lanes = Math.max(1, ...placed.map((p) => p.lanes));
  return (
    <div className="flex items-stretch">
      <div className="w-24 shrink-0 py-2 pr-3">
        <RoomLink r={room} className="text-sm text-foreground" />
        <p className="tabular text-xs text-foreground-lighter">{occupancy(slots)}%</p>
      </div>
      <div className="relative flex-1 rounded-md border border-border-muted bg-surface-75" style={{ height: lanes * ROW + 4 }}>
        {HOURS.map((h) => <div key={h} className="absolute bottom-0 top-0 border-l border-border-muted" style={{ left: `${pct(h)}%` }} />)}
        {placed.map(({ s, lane }) => {
          const a = Math.max(OPEN, toMin(s.start_time)), b = Math.min(CLOSE, toMin(s.end_time));
          return (
            <div key={s.id} className={clsx("absolute overflow-hidden rounded border px-1.5", tintOf(s.class_id))}
              style={{ left: `${pct(a)}%`, width: `${pct(b) - pct(a)}%`, top: 2 + lane * ROW, height: ROW - 4 }}>
              <ClassLink c={{ id: s.class_id, name: className(s.class_id) }} className="block truncate pt-0.5 text-[11px] text-foreground" />
              <p className="tabular truncate text-[10px] text-foreground-lighter">{hhmm(s.start_time)}–{hhmm(s.end_time)}{s.courses?.name && ` · ${s.courses.name}`}</p>
            </div>
          );
        })}
        {nowMin != null && nowMin > OPEN && nowMin < CLOSE && <div className="pointer-events-none absolute bottom-0 top-0 z-10 w-px bg-brand" style={{ left: `${pct(nowMin)}%` }} />}
      </div>
    </div>
  );
}
