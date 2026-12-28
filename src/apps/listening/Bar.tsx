"use client";
import clsx from "clsx";
import { CloudOff, Loader2, Pause, Play, Send, Square } from "lucide-react";
import { FocusButton } from "@apps/shell";
import type { PlayState } from "./playback";

const btn = "inline-flex size-11 shrink-0 items-center justify-center rounded-full transition active:scale-95 disabled:opacity-40";

/** 위에 붙는 조작 줄: 재생, 정지, 속도, 맞힌 수와 제출, 문항 칸 */
export function Bar({ s, speed, marks, got, total, pass, unsaved, onPlay, onStop, onSpeed, onGo, onSend }: {
  s: PlayState; speed: number; marks: boolean[]; got: number; total: number; pass: number; unsaved?: boolean;
  onPlay: () => void; onStop: () => void; onSpeed: (r: number) => void; onGo: (q: number) => void; /** 없으면 복습(제출 없음) */ onSend?: () => void;
}) {
  const running = s.on && !s.paused;
  return (
    <div className="sticky top-0 z-10 -mx-4 flex flex-col gap-3 border-b border-default bg-background/95 px-4 py-3 backdrop-blur">
      <div className="flex items-center gap-2">
        <button type="button" onClick={onPlay} aria-label={s.wait ? "취소" : running ? "일시정지" : "재생"} className={clsx(btn, "bg-brand text-white hover:bg-brand-hover")}>{s.wait ? <Loader2 size={20} className="animate-spin" /> : running ? <Pause size={20} /> : <Play size={20} />}</button>
        <button type="button" onClick={onStop} disabled={!s.on} aria-label="정지" className={clsx(btn, "text-foreground-light hover:bg-surface-200")}><Square size={18} /></button>
        <input type="range" min={0.5} max={1.5} step={0.05} value={speed} onChange={(e) => onSpeed(Number(e.target.value))} aria-label="속도" className="min-w-0 max-w-48 flex-1 accent-[#613F80]" />
        <button type="button" onClick={() => onSpeed(1)} aria-label="원래 속도" className="tabular w-12 rounded-md py-1 text-sm font-semibold text-foreground-light hover:bg-surface-200">{speed.toFixed(2)}</button>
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
