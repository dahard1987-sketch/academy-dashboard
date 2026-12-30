"use client";
import { useMemo, type CSSProperties } from "react";
import { ArrowRight, Check } from "lucide-react";
import { minutesLabel, perCard, type Pace } from "@features/study";
import { NextUp } from "@features/todo";
import { FocusButton } from "@apps/shell";
import { nextStep, type Mode, type Result, type Step, type StepMode } from "@features/vocab";
import { modeLabel } from "@features/vocab";
import { ModeIcon } from "./ModeIcon";
import { PathSteps } from "./PathBar";
import "./motion.css";

const MAIN = "bg-brand text-white hover:bg-brand-hover", SUB = "border border-default bg-surface-100 text-foreground-light hover:bg-surface-200";
const button = (tone: string) => `inline-flex w-full items-center justify-center gap-2 rounded-2xl px-4 font-bold transition active:scale-[0.98] disabled:opacity-60 ${tone}`;

/** 완료: 처음에 맞힌 수 / 푼 수. 학습 길이면 다음 단계, 세트가 다 끝나면 다음 활동과 홈. 끝까지 했으면(whole) 색종이 */
export function Done({ results, whole, mode, step, steps, pace, busy, error, student, current, onNext, onRetry, onBack }: {
  results: Result[]; whole: boolean; mode: Mode; step?: StepMode; steps?: Step[]; pace: Pace; busy: boolean; error: string | null;
  /** 다음 활동을 찾을 학생(교직원이면 없음)과 지금 활동 */
  student?: string; current: string;
  onNext: () => void; onRetry: (ids: string[]) => void; onBack: () => void;
}) {
  const first = results.filter((r) => r.first || (r.known && !r.hard)).length;
  const again = results.filter((r) => r.hard || !r.known).map((r) => r.card);
  const rate = results.length ? first / results.length : 0;
  const next = steps && nextStep(steps);
  const all = !!steps?.length && !next; // 세트의 단계를 모두 끝냄
  return (
    <div className="relative mx-auto flex min-h-[calc(100dvh-9rem)] w-full max-w-md flex-col big:max-w-2xl items-center justify-center gap-10 py-6">
      <FocusButton className="absolute right-0 top-0" />
      {whole && results.length > 0 && <Confetti count={all ? 110 : again.length ? 28 : 64} />}
      {results.length > 0 && (
        <div className="flex flex-col items-center gap-4">
          <div className="relative flex size-48 big:size-64 items-center justify-center">
            <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" fill="none" strokeWidth={7} aria-hidden>
              <circle cx={50} cy={50} r={46} className="stroke-surface-300" />
              {rate > 0 && <circle cx={50} cy={50} r={46} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - rate}
                strokeLinecap={rate < 1 ? "round" : "butt"} className={`vocab-ring ${rate === 1 ? "stroke-success" : "stroke-brand"}`} />}
            </svg>
            <span className="vocab-bump tabular text-5xl font-extrabold big:text-7xl text-foreground">{first}<span className="text-2xl font-semibold text-foreground-lighter">/{results.length}</span></span>
          </div>
          <span className="inline-flex items-center gap-1.5 text-lg font-bold text-foreground big:text-2xl">{whole && <Check size={20} strokeWidth={3} className="text-success" />}{modeLabel[step ?? mode]}</span>
        </div>
      )}
      {steps && <div className="w-full"><PathSteps steps={steps} now={next?.mode} /></div>}
      <div className="flex w-full max-w-lg flex-col gap-3">
        {error && <p className="text-sm text-destructive">{error}</p>}
        {next && (
          <button type="button" onClick={onNext} disabled={busy} autoFocus className={`${button(MAIN)} h-16`}>
            <ModeIcon mode={next.mode} size={22} />
            <span className="flex-1 text-left text-lg">{modeLabel[next.mode]}</span>
            <span className="tabular text-sm opacity-80">{next.left}개, {minutesLabel(next.left * perCard(next.mode, pace))}</span><ArrowRight size={20} />
          </button>
        )}
        {all && student && <NextUp student={student} current={current} />}
        {again.length > 0 && (
          <button type="button" onClick={() => onRetry(again)} disabled={busy} autoFocus={!steps} className={`${button(steps ? SUB : MAIN)} h-14`}>
            <ModeIcon mode={mode} />틀린 것 다시<span className="tabular">{again.length}</span>
          </button>
        )}
        <button type="button" onClick={onBack} className={`${button(SUB)} h-14`}>세트</button>
        {!all && student && <NextUp student={student} current={current} quiet homeOnly />}
      </div>
    </div>
  );
}

const COLORS = ["bg-brand", "bg-success", "bg-warning", "bg-brand-500"];

/** 색종이 한 번. 가운데에서 퍼져 떨어진다. 누르기를 막지 않는다 */
function Confetti({ count }: { count: number }) {
  const bits = useMemo(() => Array.from({ length: count }, (_, i) => {
    const r = Math.random;
    return { color: COLORS[i % COLORS.length], round: i % 5 === 0, style: {
      "--x": `${(r() - 0.5) * 80}vmin`, "--up": `${-10 - r() * 38}vmin`, "--down": `${35 + r() * 35}vmin`,
      "--spin": `${(r() - 0.5) * 1400}deg`, "--wait": `${Math.round(r() * 160)}ms`,
    } as CSSProperties };
  }), [count]);
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
      {bits.map((b, i) => <span key={i} style={b.style} className={`vocab-confetti absolute left-1/2 top-[38%] ${b.color} ${b.round ? "size-2 rounded-full" : "h-3 w-1.5 rounded-[1px]"}`} />)}
    </div>
  );
}
