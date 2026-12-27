"use client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

/** 앱 전체 캐시. 화면 진입 시 항상 다시 확인(staleTime 0) — 기존 동작 유지, 캐시는 즉시 표시용 */
export const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 0, retry: false, refetchOnWindowFocus: false } },
});

export function QueryProvider({ children }: { children: React.ReactNode }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

/** 처음 열 때 새로 읽기를 기다리는 중인지. 권한이나 명단처럼 옛 자료를 잠깐이라도 보이면 안 되는 화면에 쓴다(그 뒤의 다시 읽기에는 화면을 지우지 않는다) */
export const firstLoad = (q: { isPending: boolean; isFetching: boolean; isFetchedAfterMount: boolean }) => q.isPending || (q.isFetching && !q.isFetchedAfterMount);
