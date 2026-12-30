import { useEffect, useRef, type CSSProperties } from "react";
import clsx from "clsx";
import "./motion.css";

const TONGUE = "M12 0C13 7 21 11 21 21c0 7-4 11-9 11s-9-4-9-11C3 15 7 13 8 8c2 2 3 3 3 5 2-3 2-8 1-13Z";
const CORE = "M12 14c1 4 5 6 5 11 0 4-2 6-5 6s-5-2-5-6c0-4 4-6 5-11Z";
/** 불꽃 하나. 겉은 주황, 속은 노랑 */
export const Flame = ({ size, className, style }: { size: number; className?: string; style?: CSSProperties }) => (
  <svg viewBox="0 0 24 32" width={size * 0.75} height={size} className={className} style={style} aria-hidden><path d={TONGUE} className="fill-[rgb(var(--fire))]" /><path d={CORE} className="fill-[rgb(var(--fire-core))]" /></svg>
);

/** 진행 막대의 찬 부분에 붙은 불. 3부터 끝에 불꽃 하나, 5부터 막대를 따라 이어진 불길, 10부터 더 높다. 문제를 푸는 동안에는 멈춰 있고,
 *  맞힐 때 한 번 솟고 5의 배수에서 크게 타오른다. 끊기면 사그라든다. 막대 밖으로 넘쳐 그려도 자리는 차지하지 않는다 */
export function Fire({ n }: { n: number }) {
  const last = useRef(0), out = n < 3 && last.current >= 3, size = out ? last.current : n;
  useEffect(() => { last.current = n; }, [n]);
  if (size < 3) return null;
  const all = size >= 5, high = size >= 10;
  return (
    <span key={size} aria-hidden className={clsx("pointer-events-none absolute inset-x-1 bottom-1/2 h-0", out ? "vocab-die" : size % 5 ? "vocab-hop" : "vocab-flare")}>
      {all && <span className="absolute inset-x-0 bottom-0" style={{ height: high ? 28 : 20 }}><span className="vocab-blaze absolute inset-0" /><span className="vocab-blaze vocab-blaze-in absolute inset-x-0 bottom-0 h-[60%]" /></span>}
      <span className="absolute -bottom-1 right-0 translate-x-1/2"><Flame size={all ? (high ? 38 : 30) : 24} className="block" /></span>
    </span>
  );
}
