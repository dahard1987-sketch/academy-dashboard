import { useQuery } from "@tanstack/react-query";
import { must, supabase } from "@core";
import type { Report } from "./model";

/** 반 하나, 기간 하나의 리포트 자료. 집계는 DB 함수 monthly_report가 한다 */
export const useReport = (classId: string, from: string, to: string) => useQuery({
  queryKey: ["report", classId, from, to], enabled: !!classId && from <= to,
  queryFn: async () => must<Report>(await supabase.rpc("monthly_report", { p_class: classId, p_from: from, p_to: to }) as never),
});
