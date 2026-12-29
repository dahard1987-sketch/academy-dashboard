"use client";
import clsx from "clsx";
import { CloudOff, Ear, Loader2, Pause, Play, Send, Square } from "lucide-react";
import { FocusButton } from "@apps/shell";
import { DiscRing } from "@features/listening";
import type { PlayState } from "./playback";
import { Speed } from "./Speed";

const btn = "inline-flex size-11 shrink-0 items-center justify-center rounded-full transition active:scale-95 disabled:opacity-40";

/** 위에 붙는 조작 줄: 재생(문항마다 차는 작은 판), 정지, 지금 칸 도움, 속도, 맞힌 수와 제출, 문항 칸 */
export function Bar({ s, speed, marks, filled, hue, got, total, pass, unsaved, onPlay, onStop, onHelp, onSpeed, onGo, onSend }: {
  s: PlayState; speed: number; marks: boolean[]; /** 문항마다 맞힌 단어의 비율 */ filled: number[]; hue: number; got: number; total: number; pass: number; unsaved?: boolean;
  onPlay: () => void; onStop: () => void; /** 없으면 도울 칸이 없다 */ onHelp?: () => void; onSpeed: (r: number) => void; onGo: (q: number) => void; /** 없으면 복습(제출 없음) */ onSend?: () => void;
}) {
  const running = s.on && !s.paused;
  return (
    <div data-bar="" className="sticky top-0 z-10 -mx-4 flex flex-col gap-3 border-b border-default bg-background/95 px-4 py-3 backdrop-blur">
      <div className="flex flex-wrap items-center gap-2">
        <span className="relative -ml-1.5 grid size-[60px] shrink-0 place-items-center">
          <DiscRing filled={filled} hue={hue} spin={running && !s.wait} />
          <button type="button" onClick={onPlay} aria-label={s.wait ? "취소" : running ? "일시정지" : "재생"} className={clsx(btn, "bg-brand text-white hover:bg-brand-hover")}>{s.wait ? <Loader2 size={20} className="animate-spin" /> : running ? <Pause size={20} /> : <Play size={20} />}</button>
        </span>
        <button type="button" onClick={onStop} disabled={!s.on} aria-label="정지" className={clsx(btn, "text-foreground-light hover:bg-surface-200")}><Square size={18} /></button>
        {/* 누르는 동안에도 쓰던 칸을 떠나지 않는다 */}
        <button type="button" data-help="" onMouseDown={(e) => e.preventDefault()} onClick={onHelp} disabled={!onHelp} aria-label="이 단어 도움" className={clsx(btn, "text-brand-600 hover:bg-brand/10")}><Ear size={20} /></button>
        {/* 휴대폰에서는 아랫줄 전체 폭: 눈금 사이가 좁으면 자석이 느껴지지 않는다 */}
        <div className="order-last flex min-w-0 basis-full items-center gap-2 sm:order-none sm:max-w-72 sm:flex-1 sm:basis-0">
          <Speed value={speed} onChange={onSpeed} />
          <button type="button" onClick={() => onSpeed(1)} aria-label="원래 속도" className="tabular w-14 shrink-0 rounded-md py-1 text-sm font-semibold text-foreground-light hover:bg-surface-200">{speed.toFixed(2)}×</button>
        </div>
        {unsaved && <CloudOff size={16} role="img" aria-label="저장 안 됨" className="ml-auto shrink-0 text-warning-600" />}
        <button type="button" onClick={onSend} disabled={!onSend} aria-label="제출" className={clsx("tabular inline-flex h-11 shrink-0 items-center gap-2 rounded-full px-4 font-bold transition active:scale-95 disabled:active:scale-100", !unsaved && "ml-auto",
          got >= pass ? "bg-success text-white" : "bg-surface-200 text-foreground-light hover:bg-surface-300")}>{got}/{total}{onSend && <Send size={16} />}</button>
        <FocusButton className="-mr-2" />
      </div>
      <div className="flex gap-1">
        {marks.map((done, q) => (
          <button key={q} type="button" onClick={() => onGo(q)} aria-label={`${q + 1}번으로`}
            className={clsx("tabular h-6 min-w-0 flex-1 rounded text-[11px] font-bold", s.q === q ? "bg-brand text-white" : done ? "bg-success/20 text-success-600" : "bg-surface-200 text-foreground-lighter hover:bg-surface-300")}>{q + 1}</button>
        ))}
      </div>
    </div>
  );
}
