import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { addDays, type ClassRow, type Teacher } from "@core";
import { useClassStudents } from "@entities/class";
import { fetchEvents } from "@features/calendar";
import { fetchLessonsInRange } from "@features/lessons";
import { fetchClassSlots } from "@features/timetable";
import { fetchTestsInRange } from "@features/words";
import { buildHandout } from "./build";
import { monthRange } from "./model";

/** 한 반, 한 달의 인쇄 자료. 유인물과 트래커, 숙제 OX가 같이 쓴다 */
export function useHandout(cls: ClassRow | undefined, teachers: Teacher[] | undefined, month: string) {
  const id = cls?.id ?? "";
  const roster = useClassStudents(id);
  const rows = useQuery({
    queryKey: ["handout", id, month], enabled: !!id,
    queryFn: async () => {
      const { from, to } = monthRange(month);
      const [slots, items, tests, events, carry] = await Promise.all([
        fetchClassSlots([id]), fetchLessonsInRange(id, from, to), fetchTestsInRange(id, from, to),
        fetchEvents(from, addDays(to, 21)), fetchLessonsInRange(id, addDays(from, -35), addDays(from, -1)),
      ]);
      return { slots, items, tests, events, carry };
    },
  });
  const data = useMemo(() => {
    if (!cls || !teachers || !rows.data || !roster.data) return undefined;
    const { slots, items, tests, events, carry } = rows.data;
    return {
      items,
      // 명단: 재원, 신규, 반 이동 학생(퇴원 예정, 휴원 제외)
      students: roster.data.filter((s) => s.status !== "leaving" && s.status !== "on_leave")
        .sort((a, b) => (a.name_en ?? a.name_ko).localeCompare(b.name_en ?? b.name_ko)),
      h: buildHandout({
        cls, month, items, tests, teachers, carry,
        slots: slots.map((s) => ({ weekday: s.weekday, start: s.start_time.slice(0, 5), end: s.end_time.slice(0, 5), course: s.courses?.name ?? "", textbook: s.courses?.textbook ?? null, teacher_id: s.teacher_id, room_id: s.room_id })),
        events: events.filter((e) => e.audience === "all" || e.kind === "holiday"),
      }),
    };
  }, [cls, teachers, month, rows.data, roster.data]);
  const error = rows.error ?? roster.error;
  return {
    data: error ? undefined : data, error, busy: rows.isFetching || roster.isFetching, at: new Date(rows.dataUpdatedAt || Date.now()),
    reload: () => { void rows.refetch(); void roster.refetch(); },
  };
}
