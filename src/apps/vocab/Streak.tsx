import clsx from "clsx";
import "./motion.css";

/** 연속 정답의 수: 3부터 막대 옆에. 5의 배수에서는 커졌다 돌아온다. 자리는 늘 같다 */
export const Streak = ({ n }: { n: number }) => (
  <span className="inline-flex w-9 shrink-0 items-center justify-center">
    {n >= 3 && <span key={n} role="img" aria-label={`연속 ${n}`} className={clsx("tabular inline-block text-xl font-bold text-[rgb(var(--fire-text))]", n % 5 ? "vocab-roll" : "vocab-big")}>{n}</span>}
  </span>
);
