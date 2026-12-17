"use client";
import { RotateCw } from "lucide-react";

/** 입력 칸 아래 저장 실패 표시. 누르면 다시 저장 */
export function SaveFailed({ error, onRetry, label }: { error: string; onRetry: () => void; label: string }) {
  return (
    <button type="button" role="alert" onClick={onRetry} title={error} aria-label={`${label} 저장 안 됨, 다시 저장`}
      className="mt-0.5 flex w-full items-center justify-center gap-1 rounded bg-destructive-200 px-1 text-[11px] leading-4 text-destructive-600">
      <RotateCw size={10} />저장 안 됨
    </button>
  );
}
