import { useQuery } from "@tanstack/react-query";
import { currentTermId, supabase, type ClassRow, type Room, type Teacher } from "@core";

/** 기준 정보(반·선생님·교실) — 화면 어디서나 쓰므로 한 번만 불러 캐시. 반은 그 학기 반만(기본 오늘 학기) */
type Base = { term: string; classes: ClassRow[]; teachers: Teacher[]; rooms: Room[] };
const baseCache = new Map<string, Promise<Base>>();
export function loadBase(term = currentTermId()): Promise<Base> {
  let p = baseCache.get(term);
  if (!p) {
    p = Promise.all([
      supabase.from("classes").select("*").eq("term_id", term).order("sort"),
      supabase.from("teachers").select("*").order("name"),
      supabase.from("rooms").select("*").order("id"),
    ]).then(([c, t, r]) => {
      const e = c.error ?? t.error ?? r.error;
      // 실패를 빈 반 목록으로 돌려주면 "반 없음"으로 보인다. 던져서 react-query가 다시 시도하게 한다
      if (e) { baseCache.delete(term); throw new Error(e.message); }
      return { term, classes: (c.data ?? []) as ClassRow[], teachers: (t.data ?? []) as Teacher[], rooms: (r.data ?? []) as Room[] };
    });
    baseCache.set(term, p);
  }
  return p;
}
/** 반 목록이 바뀐 뒤(새 학기 만들기) 다시 읽게 한다 */
export const dropBase = () => baseCache.clear();
export function useBase(term?: string) {
  const t = term ?? currentTermId();
  return useQuery({ queryKey: ["base", t], queryFn: () => loadBase(t), staleTime: Infinity }).data ?? null;
}
/** 반 하나가 속한 학기의 기준 정보. 지난 학기나 다음 학기 반을 링크로 열 때 쓴다 */
export function useBaseFor(classId?: string | null) {
  const cur = useBase();
  const known = !classId || !cur || cur.classes.some((c) => c.id === classId);
  const term = useQuery({
    queryKey: ["class-term", classId], enabled: !known, staleTime: Infinity,
    queryFn: async () => (await supabase.from("classes").select("term_id").eq("id", classId!).maybeSingle()).data?.term_id ?? null,
  }).data;
  const other = useBase(term ?? undefined);
  return known ? cur : term === undefined ? null : term === null ? cur : other;
}
