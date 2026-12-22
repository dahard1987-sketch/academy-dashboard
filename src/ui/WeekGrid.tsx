"use client";
import clsx from "clsx";
import { useState } from "react";
import { Pencil } from "lucide-react";
import { DAY_LABEL, hhmm, toMin, today, weekdayOf } from "@core";
import { dotOf, pack, tintOf, type GridSlot, type SlotLabel } from "./timetableLayout";

/** 15분 이하 칸(단어시험 등)은 수업 칸과 나란히 쪼개지 않고 얇은 띠로 */
const isShort = (s: GridSlot) => toMin(s.end_time) - toMin(s.start_time) <= 15;

/** 주간 시간표. 칸 클릭 = onSelect(정보), 연필 아이콘이나 우클릭 = onEdit(수정) */
export function WeekGrid<S extends GridSlot>({
  slots, days, label, onSelect, onEdit, selectedId, nowMin,
}: {
  slots: S[]; days: number[]; label: SlotLabel<S>; onSelect?: (s: S) => void; onEdit?: (s: S) => void; selectedId?: number; nowMin?: number;
}) {
  const H = 84;
  const mins = slots.flatMap((s) => [toMin(s.start_time), toMin(s.end_time)]);
  const from = Math.floor(Math.min(14 * 60, ...mins) / 60);
  const to = Math.ceil(Math.max(19 * 60, ...mins) / 60);
  const hours = Array.from({ length: to - from }, (_, i) => from + i);
  const todayWd = weekdayOf(today());
  const [mobileDay, setMobileDay] = useState(days.includes(todayWd) ? todayWd : days[0]);
  const top = (m: number) => ((m - from * 60) / 60) * H;
  const edit = (s: S) => (onEdit ? (e: React.MouseEvent) => { e.preventDefault(); onEdit(s); } : undefined);

  return (
    <>
      <div className="hidden md:block">
        <div className="grid border-b" style={{ gridTemplateColumns: `48px repeat(${days.length}, minmax(0,1fr))` }}>
          <div />
          {days.map((d) => (
            <div key={d} className={clsx("py-2 text-center text-xs", d === todayWd ? "text-brand-600" : "text-foreground-lighter")}>
              {DAY_LABEL[d]}{d === todayWd && " · 오늘"}
            </div>
          ))}
        </div>
        <div className="relative grid" style={{ gridTemplateColumns: `48px repeat(${days.length}, minmax(0,1fr))`, height: hours.length * H }}>
          <div className="relative">
            {hours.map((h, i) => i > 0 && <span key={h} className="tabular absolute right-2 -translate-y-1/2 text-[11px] text-foreground-muted" style={{ top: i * H }}>{h}:00</span>)}
          </div>
          {days.map((d) => (
            <div key={d} className={clsx("relative overflow-hidden border-l border-border-muted", d === todayWd && "bg-brand-200")}>
              {hours.map((h, i) => <div key={h} className="pointer-events-none absolute inset-x-0 border-t border-border-muted" style={{ top: i * H }} />)}
              {pack(slots.filter((s) => s.weekday === d && !isShort(s))).map(({ s, lane, lanes }) => {
                const l = label(s);
                const h = top(toMin(s.end_time)) - top(toMin(s.start_time)) - 2;
                return (
                  <div key={s.id} onContextMenu={edit(s)}
                    className={clsx("group absolute z-[1] overflow-hidden rounded-md border text-left", tintOf(l.colorKey),
                      selectedId === s.id && "ring-2 ring-brand", onSelect && "hover:shadow-xs")}
                    style={{ top: top(toMin(s.start_time)) + 1, height: Math.max(18, h),
                      left: `calc(${(lane / lanes) * 100}% + 2px)`, width: `calc(${100 / lanes}% - 4px)` }}>
                    <button type="button" disabled={!onSelect} onClick={onSelect ? () => onSelect(s) : undefined}
                      className="block h-full w-full px-1.5 py-1 text-left disabled:cursor-default">
                      <p className="truncate text-[12px] leading-4 text-foreground">{l.title}</p>
                      <p className="tabular truncate text-[11px] leading-4 text-foreground-lighter">{hhmm(s.start_time)}–{hhmm(s.end_time)}</p>
                      {h >= 50 && <p className="truncate text-[11px] leading-4 text-foreground-lighter">{l.sub}</p>}
                    </button>
                    {onEdit && (
                      <button type="button" aria-label="수정" onClick={() => onEdit(s)}
                        className="absolute right-1 top-1 hidden rounded p-0.5 text-foreground-lighter hover:bg-surface-300 hover:text-foreground group-hover:block">
                        <Pencil size={12} />
                      </button>
                    )}
                  </div>
                );
              })}
              {pack(slots.filter((s) => s.weekday === d && isShort(s))).map(({ s, lane, lanes }) => {
                const l = label(s);
                return (
                  <button key={s.id} type="button" title={`${l.title} ${hhmm(s.start_time)}–${hhmm(s.end_time)}`}
                    onClick={onSelect ? () => onSelect(s) : undefined} onContextMenu={edit(s)}
                    className="absolute z-[2] flex items-center gap-1 overflow-hidden rounded-sm border border-dashed border-foreground-muted bg-surface-200 px-1.5 text-left text-[10px] leading-none text-foreground-light"
                    style={{ top: top(toMin(s.start_time)), height: Math.max(12, top(toMin(s.end_time)) - top(toMin(s.start_time))),
                      left: `calc(${(lane / lanes) * 100}% + 2px)`, width: `calc(${100 / lanes}% - 4px)` }}>
                    <span className="tabular shrink-0">{hhmm(s.start_time)}</span><span className="truncate">{l.short ?? l.title}</span>
                  </button>
                );
              })}
              {d === todayWd && nowMin != null && nowMin > from * 60 && nowMin < to * 60 && (
                <div className="pointer-events-none absolute inset-x-0 z-10 h-[2px] bg-brand" style={{ top: top(nowMin) }}>
                  <span className="absolute -left-1 -top-[3px] h-2 w-2 rounded-full bg-brand" />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="md:hidden">
        <div className="scrollbar-none -mx-1 flex gap-1 overflow-x-auto px-1 pb-3">
          {days.map((d) => (
            <button key={d} onClick={() => setMobileDay(d)}
              className={clsx("h-9 w-11 shrink-0 rounded-md border text-sm", mobileDay === d ? "border-foreground-muted bg-surface-300 text-foreground" : "text-foreground-lighter")}>
              {DAY_LABEL[d]}
            </button>
          ))}
        </div>
        <ul className="space-y-1.5">
          {slots.filter((s) => s.weekday === mobileDay).sort((a, b) => toMin(a.start_time) - toMin(b.start_time)).map((s) => {
            const l = label(s);
            const Tag = onSelect ? "button" : "div";
            return (
              <li key={s.id}>
                <Tag onClick={onSelect ? () => onSelect(s) : undefined} className="flex w-full items-center gap-3 rounded-md border bg-surface-100 px-3 py-2 text-left">
                  <span className="tabular w-12 shrink-0 text-xs text-foreground-light">{hhmm(s.start_time)}<span className="block text-foreground-muted">{hhmm(s.end_time)}</span></span>
                  <span className={clsx("h-2 w-2 shrink-0 rounded-full", dotOf(l.colorKey))} />
                  <span className="min-w-0 flex-1"><span className="block truncate text-sm text-foreground">{l.title}</span><span className="block truncate text-xs text-foreground-lighter">{l.sub}</span></span>
                </Tag>
              </li>
            );
          })}
          {slots.filter((s) => s.weekday === mobileDay).length === 0 && <li className="rounded-md border border-dashed px-4 py-6 text-center text-sm text-foreground-lighter">수업 없음</li>}
        </ul>
      </div>
    </>
  );
}
