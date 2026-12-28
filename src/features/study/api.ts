import { useQuery } from "@tanstack/react-query";
import { addDays, must, supabase, today, type Tables } from "@core";

/** 활동별 지난 학습 속도 */
export type Pace = Map<string, { ms: number; cards: number }>;
export const NO_PACE: Pace = new Map();

export const usePace = (student: string) => useQuery({
  queryKey: ["student", student, "study", "pace"],
  queryFn: async (): Promise<Pace> => new Map(must<Pick<Tables<"study_pace">, "activity" | "ms" | "cards">[]>(
    await supabase.from("study_pace").select("activity,ms,cards").eq("student_id", student)).map((r) => [r.activity, { ms: r.ms, cards: r.cards }])),
});

/** 최근 14일(오늘 포함) 날짜별 학습 시간 */
export const STUDY_SPAN = 14;
export const useStudyDays = (student: string) => useQuery({
  queryKey: ["student", student, "study", "days", today()],
  queryFn: async () => must<Pick<Tables<"study_days">, "day" | "ms">[]>(
    await supabase.from("study_days").select("day,ms").eq("student_id", student).gte("day", addDays(today(), 1 - STUDY_SPAN)).order("day")),
});
