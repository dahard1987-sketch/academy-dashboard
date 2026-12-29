"use client";
import { useEffect, useRef } from "react";

const MIN = 0.25, MAX = 2, INSET = 8; // INSET: 손잡이 반지름만큼 양 끝에서 안쪽
const TICKS = [0.6, 1, 0.6, 2, 0.6, 1, 0.6, 1]; // 눈금 굵기. 0.25배부터 0.25씩, 1배가 가장 굵다

/** 속도 막대: 0.01배씩 움직이고 0.25배 눈금마다 자석처럼 붙는다. 붙으면 조금 더 끌어야 떨어지고, 빠르게 끌면 눈금에서 눈금으로 */
export function Speed({ value, onChange }: { value: number; onChange: (r: number) => void }) {
  const el = useRef<HTMLInputElement>(null);
  const drag = useRef<{ id: number; x: number; at: number; snap: number | null } | null>(null);
  useEffect(() => {
    const x = el.current!, hold = (e: TouchEvent) => e.preventDefault(); // 끄는 동안 화면이 밀리지 않게
    x.addEventListener("touchstart", hold, { passive: false });
    x.addEventListener("touchmove", hold, { passive: false });
    return () => { x.removeEventListener("touchstart", hold); x.removeEventListener("touchmove", hold); };
  }, []);
  const rateAt = (clientX: number) => {
    const { left, width } = el.current!.getBoundingClientRect();
    return MIN + Math.max(0, Math.min(1, (clientX - left - INSET) / (width - INSET * 2))) * (MAX - MIN);
  };
  const pull = (raw: number, fast: boolean) => {
    const d = drag.current!;
    if (d.snap === null || Math.abs(raw - d.snap) > 0.045) {
      const near = Math.round(raw * 4) / 4;
      d.snap = fast || Math.abs(raw - near) <= 0.025 ? near : null;
    }
    onChange(d.snap ?? Math.round(raw * 100) / 100);
  };
  return (
    <div className="relative min-w-0 flex-1">
      <div aria-hidden className="pointer-events-none absolute inset-x-2 top-0 z-[1] flex h-[7px] items-end justify-between">
        {TICKS.map((w, i) => <span key={i} className="relative w-0" style={{ height: i === 3 || i === 7 ? 7 : 4 }}><i className="absolute inset-y-0 -left-[0.5px] w-px bg-foreground-lighter" style={{ transform: `scaleX(${w})` }} /></span>)}
      </div>
      <input ref={el} type="range" min={MIN} max={MAX} step={0.01} value={value} aria-label="속도" aria-valuetext={`${value.toFixed(2)}배`}
        onChange={(e) => onChange(Number(e.target.value))}
        onPointerDown={(e) => {
          if (e.button !== 0 || drag.current) return; // 끄는 중에 닿은 다른 손가락은 무시
          e.preventDefault();
          e.currentTarget.focus({ preventScroll: true });
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { id: e.pointerId, x: e.clientX, at: e.timeStamp, snap: Number.isInteger(value * 4) ? value : null };
          const r = rateAt(e.clientX);
          if (Math.abs(r - value) > 0.07) pull(r, true); // 손잡이 가까이를 잡았을 때는 튀지 않는다
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (d?.id !== e.pointerId) return;
          const far = Math.abs(e.clientX - d.x), fast = far >= 5 && far / Math.max(1, e.timeStamp - d.at) >= 0.65;
          d.x = e.clientX; d.at = e.timeStamp;
          pull(rateAt(e.clientX), fast);
        }}
        onLostPointerCapture={(e) => { if (drag.current?.id === e.pointerId) drag.current = null; }}
        className="m-0 block h-8 w-full cursor-pointer touch-none accent-[#613F80]" />
    </div>
  );
}
