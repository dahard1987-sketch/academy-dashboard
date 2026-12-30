import clsx from "clsx";
import { Check } from "lucide-react";
import type { Step, StepMode } from "@features/vocab";
import { modeLabel } from "@features/vocab";
import { Fire } from "./Fire";
import { ModeIcon } from "./ModeIcon";

const pct = (s: Step) => (s.total ? 1 - s.left / s.total : 1);

/** 단계 칸 막대: 단계마다 한 칸, 지금 단계는 두껍게. onColor: 색 바탕 위. streak: 연속 정답 수만큼 찬 부분에 불이 붙는다 */
export function PathBar({ steps, now, className, onColor, streak = 0 }: { steps: Step[]; now?: StepMode; className?: string; onColor?: boolean; streak?: number }) {
  return (
    <div className={clsx("flex items-center gap-1.5", className)} role="img" aria-label={`단계 ${steps.filter((s) => !s.left).length}/${steps.length}`}>
      {steps.map((s) => (
        <span key={s.mode} className={clsx("rounded-full", onColor ? "bg-white/30" : "bg-surface-300", s.mode === now ? "h-3 flex-[2.2]" : "h-2 flex-1")}>
          <Fill at={pct(s)} tone={onColor ? "bg-white" : s.left || s.mode === now ? "bg-brand" : "bg-success"} streak={s.mode === now ? streak : 0} />
        </span>
      ))}
    </div>
  );
}

/** 막대의 찬 부분. 5연속부터 전체가 금빛이고 불꽃이 위로 넘친다 */
export function Fill({ at, tone, streak }: { at: number; tone: string; streak: number }) {
  return (
    <span className={clsx("relative block h-full rounded-full transition-[width] duration-300 ease-out motion-reduce:transition-none", streak >= 5 ? "vocab-molten" : tone)} style={{ width: `${Math.max(at * 100, streak >= 3 ? 8 : 0)}%` }}>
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
