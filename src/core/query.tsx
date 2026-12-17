"use client";
import { QueryClient, QueryClientProvider, useQuery as useRQ, type QueryKey } from "@tanstack/react-query";

/** 앱 전체 캐시. 화면 진입 시 항상 다시 확인(staleTime 0) — 기존 동작 유지, 캐시는 즉시 표시용 */
export const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 0, retry: false, refetchOnWindowFocus: false } },
});

export function QueryProvider({ children }: { children: React.ReactNode }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

type Res<T> = { data: T | null; error: { message: string } | null };

/**
 * 기존 화면용 조회 훅 (react-query 래퍼). 키 = 함수 본문 + deps.
 * 새 코드는 엔터티 api.ts의 query key로 @tanstack/react-query를 직접 쓴다.
 */
export function useQuery<T>(fn: () => PromiseLike<Res<T>>, deps: unknown[]) {
  const key: QueryKey = ["legacy", fn.toString(), ...deps];
  const q = useRQ({ queryKey: key, queryFn: async () => { const r = await fn(); return { data: r.data, error: r.error?.message ?? null }; } });
  return {
    data: q.data?.data ?? null,
    error: q.data?.error ?? (q.error ? String(q.error) : null),
    // 처음 열 때만 뼈대를 보인다. 저장 뒤 reload로 표가 사라지면 입력과 커서를 잃는다
    loading: q.isPending || (q.isFetching && !q.isFetchedAfterMount),
    reload: async () => { await q.refetch(); },
    setData: (v: T | null | ((d: T | null) => T | null)) =>
      queryClient.setQueryData<{ data: T | null; error: string | null }>(key, (old) => ({
        error: old?.error ?? null,
        data: typeof v === "function" ? (v as (d: T | null) => T | null)(old?.data ?? null) : v,
      })),
  };
}
