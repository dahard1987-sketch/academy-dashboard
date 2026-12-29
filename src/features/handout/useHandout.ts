import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { addDays, startOfWeek, type ClassRow, type Teacher } from "@core";
import { useClassStudents } from "@entities/class";
import { fetchEvents } from "@features/calendar";
import { fetchLessonsInRange } from "@features/lessons";
import { coversOf, fetchClassBooks } from "@features/textbooks";
import { fetchClassSlots } from "@features/timetable";
import { fetchTestsInRange } from "@features/words";
import { buildHandout } from "./build";
import { nextMonth, planRange } from "./model";
import { buildPlan } from "./plan";

/** 한 반, 한 달의 인쇄 자료. 유인물과 트래커, 숙제 OX가 같이 쓴다 */
export function useHandout(cls: ClassRow | undefined, teachers: Teacher[] | undefined, month: string) {
  const id = cls?.id ?? "";
  const roster = useClassStudents(id);
  const rows = useQuery({
    queryKey: ["handout", id, month], enabled: !!cls,
    queryFn: async () => {
      // 마감은 앞뒤 달의 수업과 휴원까지 보고 정한다
      const events = await fetchEvents(addDays(startOfWeek(`${month}-01`), -35), addDays(`${nextMonth(month)}-01`, 35));
      const { from, to } = planRange(month, cls!.days, events);
      const [slots, lessons, tests, uses] = await Promise.all([
        fetchClassSlots([id]), fetchLessonsInRange(id, addDays(from, -35), addDays(to, 35)), fetchTestsInRange(id, from, to),
        fetchClassBooks(id, from, to),
      ]);
      // 표지가 없어도 유인물, 트래커, OX는 나와야 한다
      const covers = await coversOf([...new Set([...uses.map((u) => u.title), ...slots.map((s) => s.courses?.textbook)])].filter((x): x is string => !!x)).catch(() => new Map<string, string>());
      return {
        range: { from, to }, slots, items: lessons.filter((l) => l.date >= from && l.date <= to), carry: lessons.filter((l) => l.date < from), later: lessons.filter((l) => l.date > to),
        tests, events: events.filter((e) => e.audience === "all" || e.kind === "holiday"), uses, covers,
      };
    },
  });
  const data = useMemo(() => {
    if (!cls || !teachers || !rows.data || !roster.data) return undefined;
    const { slots, items, tests, events, carry, later, uses, covers, range } = rows.data;
    const h = buildHandout({
      cls, month, range, items, tests, events, carry, later,
      slots: slots.map((s) => ({ weekday: s.weekday, start: s.start_time.slice(0, 5), end: s.end_time.slice(0, 5), course: s.courses?.name ?? "", textbook: s.courses?.textbook ?? null, teacher_id: s.teacher_id, room_id: s.room_id })),
    });
    return {
      items,
      // 명단: 재원, 신규, 반 이동 학생(퇴원 예정, 휴원 제외)
      students: roster.data.filter((s) => s.status !== "leaving" && s.status !== "on_leave")
        .sort((a, b) => (a.name_en ?? a.name_ko).localeCompare(b.name_en ?? b.name_ko)),
      h, plan: buildPlan({ h, cls, items, tests, events, teachers, uses, covers }),
    };
  }, [cls, teachers, month, rows.data, roster.data]);
  const error = rows.error ?? roster.error;
  return {
    data: error ? undefined : data, error, busy: rows.isFetching || roster.isFetching, at: new Date(rows.dataUpdatedAt || Date.now()),
    reload: () => { void rows.refetch(); void roster.refetch(); },
  };
}
