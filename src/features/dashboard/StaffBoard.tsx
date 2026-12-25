"use client";
import Link from "next/link";
import clsx from "clsx";
import { useQuery } from "@tanstack/react-query";
import { currentTermId, hhmm, supabase, to, toMin, today, useNowMin, weekdayOf } from "@core";

type T = { id: string; name: string; honorific?: string | null };
type R = { id: string; name: string };
type S = { teacher_id: string | null; room_id: string | null; class_id: string; start_time: string; end_time: string };

/** 오늘 요일 전체 강사 시간표 */
function useTodaySlots(wd: number) {
  return useQuery({
    queryKey: ["dashboard", "staff-slots", wd, currentTermId()],
    queryFn: async () => {
      const { data, error } = await supabase.from("timetable_slots").select("teacher_id,room_id,class_id,start_time,end_time,classes!inner(term_id)").eq("weekday", wd).eq("classes.term_id", currentTermId());
      if (error) throw error;
      return (data ?? []) as S[];
    },
  });
}

/** 강사 위치: 수업 중이면 그 교실, 아니면 교무실 */
export function StaffBoard({ teachers, rooms, classes, me }: { teachers: T[]; rooms: R[]; classes: { id: string; name: string }[]; me?: string | null }) {
  const nowMin = useNowMin();
  const slots = useTodaySlots(weekdayOf(today()));
  const roomName = new Map(rooms.map((r) => [r.id, r.name]));
  const className = new Map(classes.map((c) => [c.id, c.name]));

  const rows = teachers.filter((t) => t.id !== me).map((t) => {
    const mine = (slots.data ?? []).filter((s) => s.teacher_id === t.id);
    const live = mine.find((s) => toMin(s.start_time) <= nowMin && nowMin < toMin(s.end_time));
    const next = mine.filter((s) => toMin(s.start_time) > nowMin).sort((a, b) => toMin(a.start_time) - toMin(b.start_time))[0];
    const place = live ? (live.room_id ? roomName.get(live.room_id) ?? live.room_id : "교실") : "교무실";
    const sub = live ? `${className.get(live.class_id) ?? ""} ~${hhmm(live.end_time)}`
      : next ? `다음 ${hhmm(next.start_time)} ${next.room_id ? roomName.get(next.room_id) ?? next.room_id : ""}`
      : mine.length ? "오늘 수업 끝" : "오늘 수업 없음";
    return { t, live: !!live, idle: !mine.length, place, sub };
  }).sort((a, b) => Number(b.live) - Number(a.live) || Number(a.idle) - Number(b.idle) || a.t.name.localeCompare(b.t.name));

  if (slots.isPending) return <div className="h-16 animate-pulse rounded-md bg-surface-200" />;
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
      {rows.map(({ t, live, idle, place, sub }) => (
        <Link key={t.id} href={to.schedule({ teacher: t.id })}
          className={clsx("rounded-md border bg-surface-100 px-3 py-2 hover:bg-surface-200", idle && "opacity-60")}>
          <p className="truncate text-xs text-foreground-light">{t.honorific ? `${t.honorific} ${t.name}` : t.name}</p>
          <p className="mt-0.5 flex items-center gap-1.5 truncate text-sm text-foreground">
            <span className={clsx("h-1.5 w-1.5 shrink-0 rounded-full", live ? "bg-success" : "bg-foreground-muted")} />{place}
          </p>
          <p className="tabular truncate text-[11px] text-foreground-lighter">{sub}</p>
        </Link>
      ))}
    </div>
  );
}
