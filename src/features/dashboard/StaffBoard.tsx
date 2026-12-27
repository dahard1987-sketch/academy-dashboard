"use client";
import Link from "next/link";
import clsx from "clsx";
import { useSlots } from "@features/timetable";
import { hhmm, to, toMin, today, useNowMin, weekdayOf } from "@core";
import { LoadError } from "@ui";

type T = { id: string; name: string; honorific?: string | null };
type R = { id: string; name: string };
/** 강사 위치: 수업 중이면 그 교실, 아니면 교무실 */
export function StaffBoard({ teachers, rooms, classes, me }: { teachers: T[]; rooms: R[]; classes: { id: string; name: string }[]; me?: string | null }) {
  const nowMin = useNowMin();
  const slots = useSlots();
  const wd = weekdayOf(today());
  const roomName = new Map(rooms.map((r) => [r.id, r.name]));
  const className = new Map(classes.map((c) => [c.id, c.name]));

  const rows = teachers.filter((t) => t.id !== me).map((t) => {
    const mine = (slots.data ?? []).filter((s) => s.weekday === wd && s.teacher_id === t.id);
    const live = mine.find((s) => toMin(s.start_time) <= nowMin && nowMin < toMin(s.end_time));
    const next = mine.filter((s) => toMin(s.start_time) > nowMin).sort((a, b) => toMin(a.start_time) - toMin(b.start_time))[0];
    const place = live ? (live.room_id ? roomName.get(live.room_id) ?? live.room_id : "교실") : "교무실";
    const sub = live ? `~${hhmm(live.end_time)}`
      : next ? `다음 ${hhmm(next.start_time)} ${next.room_id ? roomName.get(next.room_id) ?? next.room_id : ""}`
      : mine.length ? "오늘 수업 끝" : "오늘 수업 없음";
    return { t, live, idle: !mine.length, place, sub };
  }).sort((a, b) => Number(!!b.live) - Number(!!a.live) || Number(a.idle) - Number(b.idle) || a.t.name.localeCompare(b.t.name));

  if (slots.isError) return <LoadError onRetry={() => void slots.refetch()} />;
  if (slots.isPending) return <div className="h-16 animate-pulse rounded-md bg-surface-200" />;
  const A = "hover:text-foreground hover:underline";
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
      {rows.map(({ t, live, idle, place, sub }) => (
        <div key={t.id} className={clsx("rounded-md border bg-surface-100 px-3 py-2", idle && "opacity-60")}>
          <Link href={to.teacher(t.id)} className={clsx("block truncate text-xs text-foreground-light", A)}>{t.honorific ? `${t.honorific} ${t.name}` : t.name}</Link>
          <p className="mt-0.5 flex items-center gap-1.5 truncate text-sm text-foreground">
            <span className={clsx("h-1.5 w-1.5 shrink-0 rounded-full", live ? "bg-success" : "bg-foreground-muted")} />
            {live?.room_id ? <Link href={to.room(live.room_id)} className={A}>{place}</Link> : place}
          </p>
          <p className="tabular truncate text-[11px] text-foreground-lighter">
            {live && <Link href={to.class(live.class_id)} className={clsx("mr-1", A)}>{className.get(live.class_id) ?? ""}</Link>}{sub}
          </p>
        </div>
      ))}
    </div>
  );
}
