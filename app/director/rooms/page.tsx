"use client";
import { useState } from "react";
import clsx from "clsx";
import { AppShell } from "@/components/AppShell";
import { Skeleton } from "@/components/common";
import { tintOf } from "@/components/Timetable";
import { Card, CardHeader, PageContainer, PageHeader, PageSection } from "@/components/ui";
import { supabase } from "@/lib/supabase";
import { DAY_LABEL, SLOT_SELECT, Slot, hhmm, toMin, today, useBase, useQuery, weekdayOf } from "@/lib/data";
import { useNowMin } from "@/lib/useNow";

export default function RoomsPage() {
  return <AppShell roles={["director"]} page="강의실 점유">{() => <Rooms />}</AppShell>;
}

const OPEN = 14 * 60 + 30, CLOSE = 21 * 60; // 운영 시간 14:30–21:00
const DAYS = [1, 2, 3, 4, 5];
const heat = (p: number) => p === 0 ? "bg-surface-200 text-foreground-muted" : p < 25 ? "bg-brand/10 text-foreground-light" : p < 45 ? "bg-brand/25 text-foreground" : p < 65 ? "bg-brand/45 text-foreground" : "bg-brand text-white";

function occupancy(slots: Slot[]) {
  const iv = slots.map((s) => [Math.max(toMin(s.start_time), OPEN), Math.min(toMin(s.end_time), CLOSE)] as const).filter(([a, b]) => b > a).sort((a, b) => a[0] - b[0]);
  let used = 0, cur: [number, number] | null = null;
  for (const [a, b] of iv) { if (!cur || a > cur[1]) { if (cur) used += cur[1] - cur[0]; cur = [a, b]; } else cur[1] = Math.max(cur[1], b); }
  if (cur) used += cur[1] - cur[0];
  return Math.round((used / (CLOSE - OPEN)) * 100);
}

function Rooms() {
  const base = useBase();
  const nowMin = useNowMin();
  const t = today();
  const [day, setDay] = useState(DAYS.includes(weekdayOf(t)) ? weekdayOf(t) : 1);
  const slots = useQuery<Slot[]>(() => supabase.from("timetable_slots").select(SLOT_SELECT).not("room_id", "is", null).returns<Slot[]>(), []);
  if (!base || slots.loading) return <div className="p-6"><Skeleton rows={8} /></div>;
  const rooms = base.rooms;
  const of = (room: string, d: number) => (slots.data ?? []).filter((s) => s.room_id === room && s.weekday === d);
  const cls = (id: string) => base.classes.find((c) => c.id === id)?.name ?? id;
  const pct = (m: number) => ((m - OPEN) / (CLOSE - OPEN)) * 100;
  const hours = Array.from({ length: Math.floor((CLOSE - OPEN) / 60) + 1 }, (_, i) => Math.ceil(OPEN / 60) * 60 + i * 60).filter((h) => h <= CLOSE);

  return (
    <>
      <PageHeader title="강의실 점유" description="운영 14:30–21:00 기준" />
      <PageContainer>
        <PageSection>
          <Card>
            <div className="relative overflow-x-auto p-4">
              <table className="w-full min-w-[480px] border-separate border-spacing-1 text-center text-sm">
                <thead><tr><th className="w-24" />{DAYS.map((d) => <th key={d} className={clsx("pb-1 text-xs font-normal", d === day ? "text-foreground" : "text-foreground-lighter")}>{DAY_LABEL[d]}</th>)}</tr></thead>
                <tbody>
                  {rooms.map((r) => (
                    <tr key={r.id}>
                      <th className="pr-3 text-left text-sm font-normal text-foreground">{r.name}</th>
                      {DAYS.map((d) => {
                        const p = occupancy(of(r.id, d));
                        return (
                          <td key={d} className="p-0">
                            <button onClick={() => setDay(d)} aria-pressed={d === day} aria-label={`${r.name} ${DAY_LABEL[d]} ${p}%`}
                              className={clsx("tabular h-10 w-full rounded-md text-xs", heat(p), d === day && "shadow-[inset_0_0_0_1px_rgb(var(--foreground)/0.5)]")}>{p}%</button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </PageSection>
        <PageSection>
          <Card>
            <CardHeader title={`${DAY_LABEL[day]}요일`} action={
              <div className="inline-flex overflow-hidden rounded-md border border-border-strong">
                {DAYS.map((d) => <button key={d} onClick={() => setDay(d)} className={clsx("h-[26px] w-8 border-r text-xs last:border-r-0", d === day ? "bg-surface-300 text-foreground" : "bg-background-button text-foreground-lighter")}>{DAY_LABEL[d]}</button>)}
              </div>} />
            <div className="relative overflow-x-auto p-4">
              <div className="min-w-[760px]">
                <div className="relative ml-24 h-5">
                  {hours.map((h) => <span key={h} className="tabular absolute -translate-x-1/2 text-[11px] text-foreground-muted" style={{ left: `${pct(h)}%` }}>{h / 60}</span>)}
                </div>
                <div className="space-y-1">
                  {rooms.map((r) => (
                    <div key={r.id} className="flex items-stretch">
                      <div className="w-24 shrink-0 py-2 pr-3"><p className="text-sm text-foreground">{r.name}</p><p className="tabular text-xs text-foreground-lighter">{occupancy(of(r.id, day))}%</p></div>
                      <div className="relative h-14 flex-1 rounded-md border border-border-muted bg-surface-75">
                        {hours.map((h) => <div key={h} className="absolute bottom-0 top-0 border-l border-border-muted" style={{ left: `${pct(h)}%` }} />)}
                        {of(r.id, day).map((s) => (
                          <div key={s.id} className={clsx("absolute top-1 overflow-hidden rounded border px-1.5", tintOf(s.class_id))}
                            style={{ left: `${pct(Math.max(OPEN, toMin(s.start_time)))}%`, width: `${pct(Math.min(CLOSE, toMin(s.end_time))) - pct(Math.max(OPEN, toMin(s.start_time)))}%`, height: "calc(100% - 8px)" }}>
                            <p className="truncate pt-0.5 text-[11px] text-foreground">{cls(s.class_id)}</p>
                            <p className="tabular truncate text-[10px] text-foreground-lighter">{hhmm(s.start_time)}–{hhmm(s.end_time)} · {s.courses?.name}</p>
                          </div>
                        ))}
                        {day === weekdayOf(t) && nowMin > OPEN && nowMin < CLOSE && <div className="pointer-events-none absolute bottom-0 top-0 z-10 w-px bg-brand" style={{ left: `${pct(nowMin)}%` }} />}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </Card>
        </PageSection>
      </PageContainer>
    </>
  );
}
