import { useQuery } from "@tanstack/react-query";
import { addDays, supabase, today } from "@core";
import { vocabKeys } from "./api";

export type Upcoming = {
  test_id: number; class_id: string; class_name: string; date: string; range: string | null; mine: boolean;
  book_id: number | null; book_title: string | null; day_from: number | null; day_to: number | null; days: number; cards: number;
  students: number; started: number; done: number; known: number; sheets: number;
};
/** 단어장 첫 화면이 보는 기간(날 수) */
const PAST = 7, AHEAD = 28;
/** 앞뒤 기간의 반 단어시험과 학습 진도 */
export const useUpcoming = () => useQuery({
  queryKey: [...vocabKeys.upcoming, today()],
  queryFn: async () => {
    const { data, error } = await supabase.rpc("vocab_upcoming" as never, { p_from: addDays(today(), -PAST), p_to: addDays(today(), AHEAD) } as never);
    if (error) throw new Error(error.message);
    return (data ?? []) as Upcoming[];
  },
});
