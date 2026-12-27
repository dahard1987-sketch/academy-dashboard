"use client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

/** 앱 전체 캐시. 화면 진입 시 항상 다시 확인(staleTime 0) — 기존 동작 유지, 캐시는 즉시 표시용 */
export const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 0, retry: false, refetchOnWindowFocus: false } },
});

export function QueryProvider({ children }: { children: React.ReactNode }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
