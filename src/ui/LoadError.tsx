"use client";
import { RotateCw } from "lucide-react";
import { Button } from "@/components/ui";

/** 조회 실패. "없음"과 구분해 보여 준다 */
export function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="flex items-center justify-center gap-3 px-5 py-6 text-sm text-destructive-600">
      불러오지 못함<Button onClick={onRetry}><RotateCw />다시 시도</Button>
    </div>
  );
}
