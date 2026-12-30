"use client";
import { useEffect, useRef } from "react";
import { isPart, type Course, type StepMode } from "@features/vocab";
import { panelOpen } from "@ui";
import { FocusButton } from "@apps/shell";
import { minutesLabel } from "@features/study";
import { modeLabel } from "@features/vocab";
import { ModeIcon } from "./ModeIcon";
import { PathSteps } from "./PathBar";
import { Trail } from "./Trail";
import { takeOff, type Takeoff } from "./assemble";

const STAY = 1300;

/** 단계 시작 화면. 잠깐 뒤 저절로, 누르거나 아무 키면 바로 */
export function Intro({ course, no, mode, count, left, onGo }: { course: Course; /** 몇 번째 묶음 */ no?: number; mode: StepMode; count: number; left: number; /** 픽토그램이 있던 자리를 넘긴다 */ onGo: (from?: Takeoff) => void }) {
  const part = no ? course.parts[no - 1] : undefined; // 그사이 시험 범위가 줄면 없을 수 있다
  const page = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const go = () => onGo(takeOff(page.current));
    const t = setTimeout(go, STAY);
    const on = (e: KeyboardEvent) => { if (panelOpen()) return; if (!e.repeat) { e.preventDefault(); go(); } };
    window.addEventListener("keydown", on);
    return () => { clearTimeout(t); window.removeEventListener("keydown", on); };
  }, [onGo]);
  return (
    <div className="relative mx-auto w-full max-w-5xl">
    <FocusButton className="absolute -right-2 top-1.5" />
    <button ref={page} type="button" onClick={() => onGo(takeOff(page.current))} className="flex min-h-[calc(100dvh-9rem)] w-full flex-col items-center justify-center gap-12 text-center">
      <span className="vocab-intro flex flex-col items-center gap-5">
        <span data-tile className="inline-flex size-28 items-center justify-center rounded-[2rem] bg-brand text-white big:size-40 big:rounded-[2.75rem]"><ModeIcon mode={mode} size={60} className="big:size-[5.5rem]" /></span>
        <span className="text-4xl font-extrabold big:text-6xl text-foreground">{modeLabel[mode]}</span>
        <span className="tabular text-lg font-semibold big:text-2xl text-foreground-light">{no && <b className="mr-3 text-brand-600">{no}/{course.parts.length}</b>}{count}개, {minutesLabel(left)}</span>
      </span>
      <span className="pointer-events-none w-full max-w-3xl">{part && isPart(mode) ? <PathSteps steps={part.steps} now={mode} /> : <Trail course={course} />}</span>
    </button>
    </div>
  );
}
