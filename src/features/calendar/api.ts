import { useQuery } from "@tanstack/react-query";
import { must, supabase, type CalEvent } from "@core";

/** from부터 to까지 하루라도 걸친 일정. 종류는 쓰는 화면에서 고른다 */
export const fetchEvents = async (from: string, to: string) =>
  must<CalEvent[]>(await supabase.from("calendar_events").select("*").lte("start_date", to).gte("end_date", from).order("start_date").order("id"));
export const useEvents = (from: string, to: string) => useQuery({ queryKey: ["events", from, to], queryFn: () => fetchEvents(from, to) });

/** 일정 목록에 보일 것(차시 번호와 주간 집중업무는 따로 보인다) */
export const isOpenEvent = (e: CalEvent) => e.kind !== "lesson_no" && e.kind !== "weekly_focus";

export type Holiday = Pick<CalEvent, "start_date" | "end_date">;
export const fetchHolidays = async (from: string, to: string) =>
  must<Holiday[]>(await supabase.from("calendar_events").select("start_date,end_date").eq("kind", "holiday").lte("start_date", to).gte("end_date", from));
export const isHoliday = (holidays: Holiday[], d: string) => holidays.some((e) => e.start_date <= d && d <= e.end_date);

/** 그날이 속한 주의 집중업무(없으면 가장 가까운 앞 주의 것) */
export const useWeeklyFocus = (day: string) => useQuery({
  queryKey: ["events", "weekly-focus", day],
  queryFn: async () => must<CalEvent | null>(await supabase.from("calendar_events").select("*").eq("kind", "weekly_focus").lte("start_date", day)
    .order("start_date", { ascending: false }).limit(1).maybeSingle()),
});
