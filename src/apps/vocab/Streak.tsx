import { Flame } from "lucide-react";
import "./motion.css";

/** 연속 정답: 3부터 진행 막대 끝에 불꽃과 숫자. 숫자만 굴러 바뀌고, 불꽃은 5의 배수에서 한 번 타오른다 */
export function Streak({ n }: { n: number }) {
  if (n < 3) return <span className="w-10 shrink-0" />;
  return (
    <span role="img" aria-label={`연속 ${n}`} className="vocab-intro tabular inline-flex min-w-10 shrink-0 items-center gap-0.5 text-base font-extrabold text-warning-600">
      <Flame key={Math.floor(n / 5)} size={22} className={`fill-warning text-warning ${n >= 5 ? "vocab-flare" : ""}`} />
      <span className="inline-block min-w-[1ch] overflow-hidden"><span key={n} className="vocab-roll inline-block">{n}</span></span>
    </span>
  );
}
