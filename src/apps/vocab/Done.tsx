"use client";
import type { Mode, Result } from "@features/vocab";
import { modeLabel } from "./engine";
import { ModeIcon } from "./ModeIcon";

/** 완료: 처음에 맞힌 수(다시 나와 맞힌 것은 빼고) / 푼 수, 한 번이라도 틀린 것만 다시, 세트 */
export function Done({ results, mode, onRetry, onBack }: {
  results: Result[]; mode: Mode; onRetry: (ids: string[]) => void; onBack: () => void;
}) {
  const first = results.filter((r) => r.known && !r.hard).length;
  const again = results.filter((r) => r.hard || !r.known).map((r) => r.card);
  return (
    <div className="mx-auto flex min-h-[60dvh] w-full max-w-sm flex-col items-center justify-center gap-16 py-10">
      {results.length > 0 && (
        <div className="flex flex-col items-center gap-1">
          <span className="tabular text-7xl font-extrabold text-foreground">{first}<span className="text-3xl font-semibold text-foreground-lighter">/{results.length}</span></span>
          <span className="font-semibold text-foreground-light">{mode === "flash" ? "처음에 알아요" : "처음에 맞힘"}</span>
        </div>
      )}
      <div className="flex w-full flex-col gap-3">
        {again.length > 0 && (
          <button type="button" onClick={() => onRetry(again)} autoFocus
            className="inline-flex h-14 items-center justify-center gap-2 rounded-xl bg-brand font-bold text-white hover:bg-brand-hover">
            <ModeIcon mode={mode} />다시 {modeLabel[mode]}<span className="tabular">{again.length}</span>
          </button>
        )}
        <button type="button" onClick={onBack} className="inline-flex h-14 items-center justify-center rounded-xl border border-default bg-surface-100 font-bold text-foreground-light hover:bg-surface-200">
          세트
        </button>
      </div>
    </div>
  );
}
