"use client";
import { ClassLink } from "@entities/class";
import { RoomLink } from "@entities/room";
import { TeacherLink } from "@entities/teacher";
import Link from "next/link";
import { AppShell, STAFF } from "@/components/AppShell";
import { DayStrip, LoadError } from "@ui";
import { Card, PageContainer, PageHeader, PageSection, buttonClass } from "@/components/ui";
import { listTeacherSlots } from "@features/timetable";
import { listTeacherEvents } from "@features/dashboard";
import {
  CalEvent, Slot, addDays, hhmm, mdLabel, toMin, today, useBase, useQuery, weekdayOf,
} from "@/lib/data";
import { useNowMin } from "@/lib/useNow";
import type { Profile } from "@/lib/session";
import { Skeleton } from "@/components/common";
import { useState } from "react";
import { ClassPeek } from "@entities/class";
import { ClassCards, StaffBoard, TodoList, WeekStrip, weekSunday } from "@features/dashboard";
import { currentTermId, to } from "@core";

export default function TeacherHomePage() {
  return <AppShell roles={STAFF} page="홈">{(p) => <TeacherHome me={p} />}</AppShell>;
}

function TeacherHome({ me }: { me: Profile }) {
  const base = useBase();
  const nowMin = useNowMin();
  const day = today();
  const wd = weekdayOf(day);
  const tid = me.teacher_id;
  const [peek, setPeek] = useState<string>();

  const slots = useQuery<Slot[]>(() => listTeacherSlots(tid, currentTermId()), [tid, currentTermId()]);
  const weekStart = weekSunday(day);
  const events = useQuery<CalEvent[]>(() => listTeacherEvents(weekStart, addDays(weekStart, 6)), [weekStart]);

  const classById = new Map(base?.classes.map((c) => [c.id, c]) ?? []);
  const mine = slots.data ?? [];
  const todaySlots = mine.filter((s) => s.weekday === wd && s.courses?.name !== undefined);
  const live = todaySlots.find((s) => toMin(s.start_time) <= nowMin && nowMin < toMin(s.end_time));
  const next = todaySlots.filter((s) => toMin(s.start_time) > nowMin).sort((a, b) => toMin(a.start_time) - toMin(b.start_time))[0];
  const last = [...todaySlots].sort((a, b) => toMin(b.end_time) - toMin(a.end_time))[0];
  const homeroom = base?.classes.filter((c) => c.homeroom_teacher_id === tid) ?? [];
  const liveClass = live && classById.get(live.class_id);
  const nextClass = next && classById.get(next.class_id);
  const label = (s: Slot) => ({ title: classById.get(s.class_id)?.name ?? s.class_id, sub: `${s.courses?.name ?? ""}${s.room_id ? ` · ${s.room_id}` : ""}`, colorKey: s.class_id });

  return (
    <>
      <PageHeader title={<>{tid ? <TeacherLink t={{ id: tid, name: me.display_name }} /> : me.display_name} 선생님</>} description={mdLabel(day)}
        actions={<Link href={to.schedule()} className={buttonClass("default", "tiny")}>시간표</Link>} />
      <PageContainer>
        <PageSection>
          <Card>
            <div className="grid divide-y sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              <Stat label="지금" dot={!!live} value={liveClass ? <ClassLink c={liveClass} /> : live ? "" : slots.error ? "-" : "수업 없음"} sub={live ? `${live.courses?.name ?? ""} · ~${hhmm(live.end_time)}` : undefined} />
              <Stat label="다음" value={nextClass ? <ClassLink c={nextClass} /> : next ? "" : slots.error ? "-" : "없음"}
                sub={next ? <>{hhmm(next.start_time)} · {next.room_id && <RoomLink r={{ id: next.room_id }} />} · {toMin(next.start_time) - nowMin}분 뒤</> : undefined} />
              <Stat label="종료" value={last ? hhmm(last.end_time) : "-"} />
            </div>
            <div className="border-t px-5 pb-4 pt-3">
              {slots.error ? <LoadError onRetry={() => void slots.reload()} /> : slots.loading ? <Skeleton /> : <DayStrip slots={todaySlots} label={label} nowMin={nowMin} href={(s) => to.class(s.class_id)} />}
            </div>
          </Card>
        </PageSection>

        <PageSection title="선생님 위치">
          {base && <StaffBoard teachers={base.teachers} rooms={base.rooms} classes={base.classes} me={tid} />}
        </PageSection>

        {todaySlots.length > 0 && (
          <PageSection title="오늘 수업">
            <ClassCards onOpen={setPeek} items={todaySlots.filter((s) => toMin(s.end_time) - toMin(s.start_time) > 15).sort((a, b) => toMin(a.start_time) - toMin(b.start_time)).map((s) => ({
              classId: s.class_id, name: classById.get(s.class_id)?.name ?? s.class_id, time: `${hhmm(s.start_time)}–${hhmm(s.end_time)}`,
              sub: [s.courses?.name, s.room_id].filter(Boolean).join(" · "),
              state: s === live ? "live" : toMin(s.end_time) <= nowMin ? "done" : undefined,
            }))} />
          </PageSection>
        )}

        <PageSection title="할 일">
          <TodoList teacherId={tid} day={day} nowMin={nowMin} />
        </PageSection>

        <PageSection title="담임반">
          {homeroom.length === 0 ? <Card><p className="px-5 py-6 text-sm text-foreground-lighter">담임반 없음</p></Card>
            : <ClassCards onOpen={setPeek} items={homeroom.map((c) => ({ classId: c.id, name: c.name, sub: `${c.days} · ${c.program === "middle" ? "중등" : "초등"}` }))} />}
        </PageSection>

        <PageSection title="이번 주 학원 일정" actions={<Link href={to.calendar()} className={buttonClass("default", "tiny")}>달력</Link>}>
          <Card>{events.error ? <LoadError onRetry={() => void events.reload()} /> : events.loading ? <div className="p-5"><Skeleton /></div> : <WeekStrip events={events.data ?? []} />}</Card>
        </PageSection>
      </PageContainer>
      <ClassPeek classId={peek} onClose={() => setPeek(undefined)} />
    </>
  );
}

function Stat({ label, value, sub, dot }: { label: string; value: React.ReactNode; sub?: React.ReactNode; dot?: boolean }) {
  return (
    <div className="px-5 py-4">
      <p className="flex items-center gap-1.5 text-xs text-foreground-lighter">{dot && <span className="h-1.5 w-1.5 rounded-full bg-success" />}{label}</p>
      <p className="tabular mt-1.5 truncate text-base text-foreground">{value}</p>
      {sub && <p className="tabular mt-0.5 truncate text-xs text-foreground-lighter">{sub}</p>}
    </div>
  );
}
