import { useEffect, useRef } from "react";
import { Flame } from "./Fire";
import "./motion.css";

/** 연속 정답의 수: 3부터 막대 옆에. 5의 배수에서는 큰 숫자가 튀어나왔다 사라지고, 끊기면 연기가 난다. 자리는 늘 같다 */
export function Streak({ n }: { n: number }) {
  const last = useRef(0), broke = n === 0 && last.current >= 3;
  useEffect(() => { last.current = n; }, [n]);
  return (
    <span className="relative inline-flex w-9 shrink-0 items-center justify-center">
      {n >= 3 && <span role="img" aria-label={`연속 ${n}`} className="vocab-intro tabular overflow-hidden text-xl font-bold text-[rgb(var(--fire-text))]"><span key={n} className="vocab-roll inline-block">{n}</span></span>}
      {broke && [0, 1, 2].map((i) => <span key={i} aria-hidden className="vocab-smoke absolute size-3 rounded-full bg-foreground-muted" style={{ left: `${i * 9}px`, animationDelay: `${i * 90}ms` }} />)}
      {n >= 5 && n % 5 === 0 && (
        <span key={`big${n}`} aria-hidden className="vocab-burst pointer-events-none fixed left-1/2 top-24 z-40 flex items-center gap-2">
          <Flame size={88} /><b className="tabular text-7xl font-bold text-[rgb(var(--fire))] [-webkit-text-stroke:6px_white] [paint-order:stroke_fill]">{n}</b>
        </span>
      )}
    </span>
  );
}
