"use client";
import clsx from "clsx";
import { useState } from "react";
import { Pencil } from "lucide-react";
import { DAY_LABEL, Slot, fmtMin, hhmm, toMin, weekdayOf, today } from "@/lib/data";

const TINTS = [
  "bg-surface-100 [background-image:linear-gradient(rgb(var(--subject-eng)/0.12),rgb(var(--subject-eng)/0.12))] border-subject-eng/35",
  "bg-surface-100 [background-image:linear-gradient(rgb(var(--subject-math)/0.1),rgb(var(--subject-math)/0.1))] border-subject-math/35",
  "bg-surface-100 [background-image:linear-gradient(rgb(var(--subject-kor)/0.1),rgb(var(--subject-kor)/0.1))] border-subject-kor/35",
  "bg-surface-100 [background-image:linear-gradient(rgb(var(--subject-sci)/0.1),rgb(var(--subject-sci)/0.1))] border-subject-sci/35",
];
export const DOTS = ["bg-subject-eng", "bg-subject-math", "bg-subject-kor", "bg-subject-sci"];
const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
export const tintOf = (key: string) => TINTS[hash(key) % TINTS.length];
export const dotOf = (key: string) => DOTS[hash(key) % DOTS.length];

export type SlotLabel = (s: Slot) => { title: string; sub: string; colorKey: string };

/** 같은 요일에 시간이 겹치는 칸을 나란히 */
function pack(items: Slot[]) {
  const sorted = [...items].sort((a, b) => toMin(a.start_time) - toMin(b.start_time) || toMin(b.end_time) - toMin(a.end_time));
  const out: { s: Slot; lane: number; lanes: number }[] = [];
  let group: { s: Slot; lane: number }[] = []; let end = -1;
  const flush = () => { const n = Math.max(1, ...group.map((g) => g.lane + 1)); group.forEach((g) => out.push({ ...g, lanes: n })); group = []; };
  for (const s of sorted) {
    const st = toMin(s.start_time);
    if (st >= end && group.length) flush();
    const laneEnds: number[] = [];
    group.forEach((g) => { laneEnds[g.lane] = Math.max(laneEnds[g.lane] ?? 0, toMin(g.s.end_time)); });
    let lane = laneEnds.findIndex((e) => e <= st);
    if (lane === -1) lane = laneEnds.length;
    group.push({ s, lane }); end = Math.max(end, toMin(s.end_time));
  }
  if (group.length) flush();
  return out;
}

/** 15분 이하 칸(단어시험 등)은 수업 칸과 나란히 쪼개지 않고 얇은 띠로 */
const isShort = (s: Slot) => toMin(s.end_time) - toMin(s.start_time) <= 15;

/** 칸 클릭 = onSelect(정보), 연필 아이콘·우클릭 = onEdit(수정) */
export function WeekGrid({
  slots, days, label, onSelect, onEdit, selectedId, conflicts, nowMin,
}: {
  slots: Slot[]; days: number[]; label: SlotLabel; onSelect?: (s: Slot) => void; onEdit?: (s: Slot) => void; selectedId?: number;
  conflicts?: Set<number>; nowMin?: number;
}) {
  const H = 84;
  const mins = slots.flatMap((s) => [toMin(s.start_time), toMin(s.end_time)]);
  const from = Math.floor(Math.min(14 * 60, ...mins) / 60);
  const to = Math.ceil(Math.max(19 * 60, ...mins) / 60);
  const hours = Array.from({ length: to - from }, (_, i) => from + i);
  const todayWd = weekdayOf(today());
  const [mobileDay, setMobileDay] = useState(days.includes(todayWd) ? todayWd : days[0]);
  const top = (m: number) => ((m - from * 60) / 60) * H;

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
                const l = label(s); const bad = conflicts?.has(s.id);
                const h = top(toMin(s.end_time)) - top(toMin(s.start_time)) - 2;
                return (
                  <div key={s.id} onContextMenu={onEdit ? (e) => { e.preventDefault(); onEdit(s); } : undefined}
                    className={clsx("group absolute z-[1] overflow-hidden rounded-md border text-left",
                      bad ? "border-destructive bg-destructive-200" : tintOf(l.colorKey),
                      selectedId === s.id && "ring-2 ring-brand", onSelect && "hover:shadow-xs")}
                    style={{ top: top(toMin(s.start_time)) + 1, height: Math.max(18, h),
                      left: `calc(${(lane / lanes) * 100}% + 2px)`, width: `calc(${100 / lanes}% - 4px)` }}>
                    <button type="button" disabled={!onSelect} onClick={onSelect ? () => onSelect(s) : undefined}
                      className="block h-full w-full px-1.5 py-1 text-left disabled:cursor-default">
                      <p className="truncate text-[12px] leading-4 text-foreground">{l.title}</p>
                      <p className="tabular truncate text-[11px] leading-4 text-foreground-lighter">{hhmm(s.start_time)}–{hhmm(s.end_time)}</p>
                      {h >= 50 && <p className={clsx("truncate text-[11px] leading-4", bad ? "text-destructive-600" : "text-foreground-lighter")}>{l.sub}</p>}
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
                    onClick={onSelect ? () => onSelect(s) : undefined}
                    onContextMenu={onEdit ? (e) => { e.preventDefault(); onEdit(s); } : undefined}
                    className="absolute z-[2] flex items-center gap-1 overflow-hidden rounded-sm border border-dashed border-foreground-muted bg-surface-200 px-1.5 text-left text-[10px] leading-none text-foreground-light"
                    style={{ top: top(toMin(s.start_time)), height: Math.max(12, top(toMin(s.end_time)) - top(toMin(s.start_time))),
                      left: `calc(${(lane / lanes) * 100}% + 2px)`, width: `calc(${100 / lanes}% - 4px)` }}>
                    <span className="tabular shrink-0">{hhmm(s.start_time)}</span><span className="truncate">{s.courses?.name ?? l.title}</span>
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
                <Tag onClick={onSelect ? () => onSelect(s) : undefined} className={clsx("flex w-full items-center gap-3 rounded-md border bg-surface-100 px-3 py-2 text-left", conflicts?.has(s.id) && "border-destructive")}>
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

/** 오늘 시간축 + '지금' 선 */
export function DayStrip({ slots, label, nowMin }: { slots: Slot[]; label: SlotLabel; nowMin: number }) {
  if (slots.length === 0) return <p className="py-6 text-center text-sm text-foreground-lighter">오늘 수업 없음</p>;
  const mins = slots.flatMap((s) => [toMin(s.start_time), toMin(s.end_time)]);
  const from = Math.floor(Math.min(...mins) / 60) * 60, to = Math.ceil(Math.max(...mins) / 60) * 60;
  const pct = (m: number) => ((m - from) / (to - from)) * 100;
  const hours = Array.from({ length: (to - from) / 60 + 1 }, (_, i) => from + i * 60);
  const sorted = [...slots].sort((a, b) => toMin(a.start_time) - toMin(b.start_time));
  return (
    <div className="scrollbar-none -mx-5 overflow-x-auto px-5">
      <div className="relative min-w-[640px] pt-6">
        {hours.map((h) => (
          <div key={h} className="absolute bottom-0 top-0 border-l border-border-muted" style={{ left: `${pct(h)}%` }}>
            <span className="tabular absolute left-1 top-0 text-[11px] text-foreground-muted">{h / 60}</span>
          </div>
        ))}
        <div className="relative h-[60px]">
          {pack(sorted).map(({ s, lane, lanes }) => {
            const l = label(s); const st = toMin(s.start_time), en = toMin(s.end_time);
            const live = st <= nowMin && nowMin < en;
            return (
              <div key={s.id}
                className={clsx("absolute z-[1] flex flex-col justify-center overflow-hidden rounded-md border px-2", tintOf(l.colorKey), en <= nowMin && "opacity-50", live && "ring-2 ring-brand")}
                style={{ left: `${pct(st)}%`, width: `calc(${pct(en) - pct(st)}% - 3px)`, top: `${(lane / lanes) * 100}%`, height: `calc(${100 / lanes}% - 2px)` }}>
                <p className="truncate text-[12px] text-foreground">{l.title}</p>
                {lanes === 1 && <p className="tabular truncate text-[11px] text-foreground-lighter">{hhmm(s.start_time)}–{hhmm(s.end_time)} · {l.sub}</p>}
              </div>
            );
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
