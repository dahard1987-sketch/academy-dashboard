import { supabase } from "@core";
import type { CalEvent } from "@/lib/data";

/** 한 달 화면에 걸친 일정 */
export const fetchMonthEvents = (first: string, last: string) =>
  supabase.from("calendar_events").select("*").lte("start_date", last).gte("end_date", first).order("start_date").returns<CalEvent[]>();

/** 그날이 속한 주의 집중업무(없으면 가장 가까운 앞 주의 것) */
export const fetchWeeklyFocus = (day: string) =>
  supabase.from("calendar_events").select("*").eq("kind", "weekly_focus").lte("start_date", day).order("start_date", { ascending: false }).limit(1).returns<CalEvent[]>();
