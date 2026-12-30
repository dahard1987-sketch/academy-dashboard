import clsx from "clsx";
import { Check } from "lucide-react";
import type { Step, StepMode } from "@features/vocab";
import { modeLabel } from "@features/vocab";
import { Fire } from "./Fire";
import { ModeIcon } from "./ModeIcon";

const pct = (s: Step) => (s.total ? 1 - s.left / s.total : 1);

/** 학습 길 막대: 하나로 이어지고 단계 사이는 눈금. onColor: 색 바탕 위. streak: 연속 정답 수만큼 불이 붙는다 */
export function PathBar({ steps, className, onColor, streak = 0 }: { steps: Step[]; className?: string; onColor?: boolean; streak?: number }) {
  const at = steps.reduce((a, s) => a + pct(s), 0) / (steps.length || 1);
  return (
    <div className={clsx("relative h-3 rounded-full", onColor ? "bg-white/30" : "bg-surface-300", className)} role="img" aria-label={`단계 ${steps.filter((s) => !s.left).length}/${steps.length}`}>
      <Fill at={at} tone={onColor ? "bg-white" : at < 1 ? "bg-brand" : "bg-success"} streak={streak} />
      {steps.slice(1).map((s, i) => <span key={s.mode} aria-hidden className={clsx("absolute inset-y-0 w-0.5", onColor ? "bg-brand" : "bg-background")} style={{ left: `${((i + 1) / steps.length) * 100}%` }} />)}
    </div>
  );
}

/** 막대의 찬 부분. 5연속부터 전체가 불빛이고 끝에 불이 붙는다 */
export function Fill({ at, tone, streak }: { at: number; tone: string; streak: number }) {
  return (
    <span className={clsx("relative block h-full rounded-full transition-[width] duration-300 ease-out motion-reduce:transition-none", streak >= 5 ? "vocab-molten" : tone)} style={{ width: `${Math.max(at * 100, streak >= 3 ? 8 : 0)}%` }}>
      {streak >= 5 && streak % 5 === 0 && <span key={streak} aria-hidden className="absolute inset-0 overflow-hidden rounded-full"><span className="vocab-sweep absolute inset-y-0 left-0 w-1/2" /></span>}
      <Fire n={streak} />
    </span>
  );
}

/** 단계 길: 동그라미와 이름. 지금 단계만 누를 수 있다 */
export function PathSteps({ steps, now, onPick }: { steps: Step[]; now?: StepMode; onPick?: () => void }) {
  return (
    <ol className="flex">
      {steps.map((s, i) => {
        const done = !s.left, here = s.mode === now;
        return (
          <li key={s.mode} className="relative flex min-w-0 flex-1 flex-col items-center">
            {i > 0 && <span aria-hidden className={clsx("absolute right-1/2 top-6 h-1 w-full -translate-y-1/2", steps[i - 1].left ? "bg-surface-300" : "bg-success")} />}
            <button type="button" disabled={!onPick || !here} onClick={onPick} aria-label={`${modeLabel[s.mode]} ${s.total - s.left}/${s.total}`}
              className={clsx("relative z-10 inline-flex size-12 items-center justify-center rounded-full border-4 border-surface-100 transition duration-150 enabled:active:scale-90 motion-reduce:transform-none",
                done ? "bg-success text-white" : here ? "bg-brand text-white shadow-[0_0_0_4px_rgb(var(--brand)/0.2)]" : "bg-surface-300 text-foreground-light")}>
              {done ? <Check size={22} strokeWidth={3} /> : <ModeIcon mode={s.mode} size={22} />}
            </button>
            <span className={clsx("mt-2 whitespace-nowrap text-xs font-semibold sm:text-sm lg:text-base", here ? "text-brand-600" : done ? "text-success-600" : "text-foreground-lighter")}>{modeLabel[s.mode]}</span>
            <span className="tabular text-xs text-foreground-lighter">{done ? "" : s.total - s.left ? `${s.total - s.left}/${s.total}` : s.total}</span>
          </li>
        );
      })}
    </ol>
  );
}
