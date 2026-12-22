"use client";
import { useState } from "react";
import clsx from "clsx";
import { DAY_LABEL, today, useNowMin, weekdayOf } from "@core";
import { LoadError, weekDays } from "@ui";
import { RoomLink } from "@entities/room";
import { Skeleton } from "@/components/common";
import { Card, CardHeader, PageContainer, PageHeader, PageSection } from "@/components/ui";
import { useBase } from "@/lib/data";
import { useSlots } from "./api";
import { heat, occupancy } from "./occupancy";
import { HourAxis, RoomDay } from "./RoomDay";

/** 강의실 점유: 교실 × 요일 점유율과 하루 타임라인 */
export function RoomsBoard() {
  const base = useBase();
  const nowMin = useNowMin();
  const q = useSlots();
  const t = today();
  const used = (q.data ?? []).filter((s) => s.room_id);
  const days = weekDays(used);
  const [picked, setDay] = useState<number>();
  const day = picked ?? (days.includes(weekdayOf(t)) ? weekdayOf(t) : 1);
  if (q.error && !q.data) return <LoadError onRetry={() => void q.refetch()} />;
  if (!base || q.isPending) return <div className="p-6"><Skeleton rows={8} /></div>;
  const of = (room: string, d: number) => used.filter((s) => s.room_id === room && s.weekday === d);
  const cls = (id: string) => base.classes.find((c) => c.id === id)?.name ?? id;

  return (
    <>
      <PageHeader title="강의실 점유" />
      <PageContainer>
        <PageSection>
          <Card>
            <div className="relative overflow-x-auto p-4">
              <table className="w-full min-w-[480px] border-separate border-spacing-1 text-center text-sm">
                <thead><tr><th className="w-24" />{days.map((d) => <th key={d} className={clsx("pb-1 text-xs font-normal", d === day ? "text-foreground" : "text-foreground-lighter")}>{DAY_LABEL[d]}</th>)}</tr></thead>
                <tbody>
                  {base.rooms.map((r) => (
                    <tr key={r.id}>
                      <th className="pr-3 text-left text-sm font-normal"><RoomLink r={r} className="text-foreground" /></th>
                      {days.map((d) => {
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
                {days.map((d) => <button key={d} onClick={() => setDay(d)} className={clsx("h-[26px] w-8 border-r text-xs last:border-r-0", d === day ? "bg-surface-300 text-foreground" : "bg-background-button text-foreground-lighter")}>{DAY_LABEL[d]}</button>)}
              </div>} />
            <div className="relative overflow-x-auto p-4">
              <div className="min-w-[760px]">
                <HourAxis />
                <div className="space-y-1">
                  {base.rooms.map((r) => <RoomDay key={r.id} room={r} slots={of(r.id, day)} className={cls} nowMin={day === weekdayOf(t) ? nowMin : undefined} />)}
                </div>
              </div>
            </div>
          </Card>
        </PageSection>
      </PageContainer>
    </>
  );
}
