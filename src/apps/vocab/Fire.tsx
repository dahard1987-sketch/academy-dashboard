import type { CSSProperties } from "react";
import "./motion.css";

const TONGUE = "M12 0C13 7 21 11 21 21c0 7-4 11-9 11s-9-4-9-11C3 15 7 13 8 8c2 2 3 3 3 5 2-3 2-8 1-13Z";
const CORE = "M12 14c1 4 5 6 5 11 0 4-2 6-5 6s-5-2-5-6c0-4 4-6 5-11Z";
/** 불꽃 하나. 겉은 주황, 속은 노랑 */
export const Flame = ({ size, className, style }: { size: number; className?: string; style?: CSSProperties }) => (
  <svg viewBox="0 0 24 32" width={size * 0.75} height={size} className={className} style={style} aria-hidden><path d={TONGUE} className="fill-[rgb(var(--fire))]" /><path d={CORE} className="fill-[rgb(var(--fire-core))]" /></svg>
);

const EMBERS = [14, 38, 62, 86];
/** 진행 막대의 찬 부분에 붙은 불. 3부터 끝에 불꽃 하나, 5부터 막대를 따라 이어진 불길 두 겹, 10부터 더 높고 불티가 난다. 막대 밖으로 넘쳐 그려도 자리는 차지하지 않는다 */
export function Fire({ n }: { n: number }) {
  if (n < 3) return null;
  const all = n >= 5, high = n >= 10;
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0">
      {all && (
        <span className="vocab-sway absolute inset-x-1 bottom-1/2" style={{ height: high ? 30 : 21 }}>
          <span className="vocab-blaze absolute inset-0" /><span className="vocab-blaze vocab-blaze-in absolute inset-x-0 bottom-0 h-[62%]" />
        </span>
      )}
      {high && EMBERS.map((x, i) => <span key={x} className="vocab-ember absolute bottom-full size-1 rounded-full bg-warning" style={{ left: `${x}%`, animationDelay: `${-i * 370}ms` }} />)}
      <span className="absolute bottom-0 right-0 translate-x-1/2"><Flame size={all ? (high ? 42 : 34) : 24} className="vocab-lick block" /></span>
    </span>
  );
}
