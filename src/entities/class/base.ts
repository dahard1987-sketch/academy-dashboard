import { useSyncExternalStore } from "react";
import { notifyManager, useQuery } from "@tanstack/react-query";
import { currentTermId, fetchAll, must, queryClient, supabase, type ClassRow, type Room, type Teacher } from "@core";

/**
 * 기준 정보(반, 선생님, 교실). 화면 어디서나 쓰므로 한 번만 불러 둔다. 반은 그 학기 반만.
 * teachers는 삭제한 선생님까지(이름 찾기용), staff는 지금 있는 선생님만(고르기용)
 */
type Base = { term: string; classes: ClassRow[]; teachers: Teacher[]; staff: Teacher[]; rooms: Room[] };
const KEY = ["base"] as const;
const keep = { staleTime: Infinity, gcTime: Infinity };

const useClasses = (term: string) => useQuery({
  queryKey: [...KEY, "classes", term], ...keep,
  queryFn: async () => must<ClassRow[]>(await supabase.from("classes").select("*").eq("term_id", term).order("sort")),
}).data;
const usePlaces = () => useQuery({
  queryKey: [...KEY, "places"], ...keep,
  queryFn: async () => {
    const [t, r] = await Promise.all([supabase.from("teachers").select("*").order("name").order("id"), supabase.from("rooms").select("*").order("id")]);
    const teachers = must<Teacher[]>(t);
    return { teachers, staff: teachers.filter((x) => !x.removed_at), rooms: must<Room[]>(r) };
  },
}).data;

const memo = new WeakMap<ClassRow[], { places: object; base: Base }>();
/** 아직 못 받았으면 null. 실패는 BaseFailed가 알린다 */
export function useBase(term = currentTermId()): Base | null {
  const classes = useClasses(term), places = usePlaces();
  if (!classes || !places) return null;
  // 같은 자료면 같은 객체를 돌려준다(의존값으로 쓰는 화면이 있다)
  const old = memo.get(classes);
  if (old?.places === places) return old.base;
  const base = { term, classes, ...places };
  memo.set(classes, { places, base });
  return base;
}

/** 반 하나가 속한 학기의 기준 정보. 지난 학기나 다음 학기 반을 링크로 열 때 쓴다 */
export function useBaseFor(classId?: string | null) {
  const cur = useBase();
  const known = !classId || !cur || cur.classes.some((c) => c.id === classId);
  const term = useQuery({
    queryKey: [...KEY, "term-of", classId], enabled: !known, staleTime: Infinity,
    queryFn: async () => must<{ term_id: string } | null>(await supabase.from("classes").select("term_id").eq("id", classId!).maybeSingle())?.term_id ?? null,
  }).data;
  const other = useBase(term ?? undefined);
  return known ? cur : term === undefined ? null : term === null ? cur : other;
}

/** 모든 학기의 반(이름과 학기만). 지난 학기까지 고르는 화면용 */
export type ClassName = Pick<ClassRow, "id" | "name" | "term_id">;
export const useAllClasses = () => useQuery({
  queryKey: [...KEY, "all-classes"],
  queryFn: () => fetchAll<ClassName>((a, b) => supabase.from("classes").select("id,name,term_id").order("name").order("id").range(a, b)),
});

const failed = () => queryClient.getQueryCache().findAll({ queryKey: KEY, predicate: (q) => q.isActive() && q.state.status === "error" && !q.state.data });
const watch = (f: () => void) => queryClient.getQueryCache().subscribe(notifyManager.batchCalls(f));
/** 보고 있는 화면이 기준 정보를 받지 못했으면 다시 시도하는 함수, 아니면 null */
export function useBaseRetry() {
  const n = useSyncExternalStore(watch, () => failed().length, () => 0);
  return n ? () => { for (const q of failed()) void queryClient.refetchQueries({ queryKey: q.queryKey, exact: true }); } : null;
}
