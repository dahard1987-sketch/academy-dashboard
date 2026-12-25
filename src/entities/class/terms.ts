import { useQuery } from "@tanstack/react-query";
import { currentTermId, must, supabase, termRange, type Tables } from "@core";

export type Term = Tables<"terms">;
export const termKeys = { all: ["terms"] as const };

/** 만들어 둔 학기 목록(오래된 것부터) */
export const useTerms = () =>
  useQuery({ queryKey: termKeys.all, queryFn: async () => must<Term[]>(await supabase.from("terms").select("*").order("start_date")) });

/** 고를 수 있는 학기: 만든 학기 중 지금 학기와 그 뒤(withPast면 지난 학기도). 지금 학기 행이 없어도 넣는다 */
export function pickableTerms(terms: Term[] | undefined, withPast = false): string[] {
  const cur = currentTermId(), start = (id: string) => termRange(id).start;
  const ids = new Set((terms ?? []).map((t) => t.id).filter((id) => withPast || start(id) >= start(cur)));
  ids.add(cur);
  return [...ids].sort((a, b) => start(a).localeCompare(start(b)));
}

/** 다음 학기 만들기(지금 학기 반과 시간표 복사). 이미 있으면 그 학기를 돌려준다 */
export async function createNextTerm(): Promise<string> {
  const { data, error } = await supabase.rpc("term_next");
  if (error) throw new Error(error.message);
  return data as string;
}
