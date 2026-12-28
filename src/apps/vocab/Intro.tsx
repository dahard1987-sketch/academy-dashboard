"use client";
import { useEffect } from "react";
import type { Step, StepMode } from "@features/vocab";
import { panelOpen } from "@ui";
import { FocusButton } from "@apps/shell";
import { minutesLabel } from "@features/study";
import { modeLabel } from "./engine";
import { ModeIcon } from "./ModeIcon";
import { PathSteps } from "./PathBar";

const STAY = 1300;

/** 단계 시작 화면. 잠깐 뒤 저절로, 누르거나 아무 키면 바로 */
export function Intro({ steps, mode, count, left, onGo }: { steps: Step[]; mode: StepMode; count: number; left: number; onGo: () => void }) {
  useEffect(() => {
    const t = setTimeout(onGo, STAY);
    const on = (e: KeyboardEvent) => { if (panelOpen()) return; if (!e.repeat) { e.preventDefault(); onGo(); } };
    window.addEventListener("keydown", on);
    return () => { clearTimeout(t); window.removeEventListener("keydown", on); };
  }, [onGo]);
  return (
    <div className="relative mx-auto w-full max-w-2xl">
    <FocusButton className="absolute right-0 top-0" />
    <button type="button" onClick={onGo} className="flex min-h-[calc(100dvh-9rem)] w-full flex-col items-center justify-center gap-12 text-center">
      <span className="vocab-intro flex flex-col items-center gap-5">
        <span className="inline-flex size-28 items-center justify-center rounded-[2rem] bg-brand text-white"><ModeIcon mode={mode} size={60} /></span>
        <span className="text-4xl font-extrabold text-foreground">{modeLabel[mode]}</span>
        <span className="tabular text-lg font-semibold text-foreground-light">{count}개, {minutesLabel(left)}</span>
      </span>
      <span className="pointer-events-none w-full"><PathSteps steps={steps} now={mode} /></span>
    </button>
    </div>
  );
}
