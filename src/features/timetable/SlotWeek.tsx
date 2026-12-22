"use client";
import { useState } from "react";
import clsx from "clsx";
import { DAY_LABEL, useNowMin } from "@core";
import { LoadError, WeekGrid, weekDays } from "@ui";
import { ClassLink, ClassPeek } from "@entities/class";
import { Skeleton } from "@/components/common";
import { Card, PageSection } from "@/components/ui";
import { useBase } from "@/lib/data";
import { useSlots, type Slot } from "./api";
import { heat, occupancy } from "./occupancy";

/** 선생님 또는 교실 하나의 주간 시간표(보기만). 칸을 누르면 반 미리보기 */
export function SlotWeek({ by, id }: { by: "teacher" | "room"; id: string }) {
  const base = useBase();
  const nowMin = useNowMin();
  const q = useSlots();
  const [peek, setPeek] = useState<Slot>();
  if (q.error && !q.data) return <PageSection><LoadError onRetry={() => void q.refetch()} /></PageSection>;
  if (q.isPending || !base) return <PageSection><Skeleton rows={6} /></PageSection>;
  const slots = q.data.filter((s) => (by === "teacher" ? s.teacher_id : s.room_id) === id);
  const days = weekDays(slots);
  const cls = (cid: string) => base.classes.find((c) => c.id === cid)?.name ?? cid;
  const tname = (tid: string | null) => (tid ? base.teachers.find((t) => t.id === tid)?.name ?? tid : "");
  const label = (s: Slot) => ({
    title: cls(s.class_id), colorKey: s.class_id, short: s.courses?.name ?? undefined,
    sub: [s.courses?.name, by === "teacher" ? s.room_id : tname(s.teacher_id)].filter(Boolean).join(" · "),
  });
  const classes = [...new Set(slots.map((s) => s.class_id))].sort((a, b) => cls(a).localeCompare(cls(b)));

  return (
    <>
      {by === "room" && (
        <PageSection>
          <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0,1fr))` }}>
            {days.map((d) => {
              const p = occupancy(slots.filter((s) => s.weekday === d));
              return <div key={d} className={clsx("tabular rounded-md py-2 text-center text-xs", heat(p))}>{DAY_LABEL[d]} {p}%</div>;
            })}
          </div>
        </PageSection>
      )}
      <PageSection>
        <Card className="p-3 sm:p-4"><WeekGrid slots={slots} days={days} label={label} onSelect={setPeek} selectedId={peek?.id} nowMin={nowMin} /></Card>
      </PageSection>
      <PageSection title="수업하는 반">
        {classes.length ? (
          <div className="flex flex-wrap gap-1.5">
            {classes.map((c) => <ClassLink key={c} c={{ id: c, name: cls(c) }} className="rounded-md border bg-surface-100 px-2 py-0.5 text-sm text-foreground" />)}
          </div>
        ) : <p className="text-sm text-foreground-lighter">없음</p>}
      </PageSection>
      <ClassPeek classId={peek?.class_id} focusSlot={peek?.id} onClose={() => setPeek(undefined)} />
    </>
  );
}
