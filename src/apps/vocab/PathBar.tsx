import clsx from "clsx";
import { Check } from "lucide-react";
import type { Step, StepMode } from "@features/vocab";
import { modeLabel } from "@features/vocab";
import { ModeIcon } from "./ModeIcon";

const pct = (s: Step) => (s.total ? 1 - s.left / s.total : 1);

/** 단계 칸 막대: 단계마다 한 칸, 지금 단계는 두껍게. onColor: 색 바탕 위. hot: 연속 정답 중이면 지금 칸의 끝이 금빛 */
export function PathBar({ steps, now, className, onColor, hot }: { steps: Step[]; now?: StepMode; className?: string; onColor?: boolean; hot?: boolean }) {
  return (
    <div className={clsx("flex items-center gap-1.5", className)} role="img" aria-label={`단계 ${steps.filter((s) => !s.left).length}/${steps.length}`}>
      {steps.map((s) => (
        <span key={s.mode} className={clsx("overflow-hidden rounded-full", onColor ? "bg-white/30" : "bg-surface-300", s.mode === now ? "h-3 flex-[2.2]" : "h-2 flex-1")}>
          <span className={clsx("block h-full rounded-full transition-[width,background-color] duration-300 ease-out motion-reduce:transition-none", onColor ? "bg-white" : hot && s.mode === now ? "bg-gradient-to-r from-brand from-60% to-warning" : s.left ? "bg-brand" : "bg-success")} style={{ width: `${pct(s) * 100}%` }} />
        </span>
      ))}
    </div>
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
