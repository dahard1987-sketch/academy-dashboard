import clsx from "clsx";
import { Check } from "lucide-react";
import "./motion.css";

const COAT = ["#EF9F27", "#B8B4AE", "#F4D3BC"];
const INK = "#3A3230";
export type Move = "jump" | "tilt" | "sleep";

/** 고양이 얼굴. ring은 동그라미(draw면 그려지는 동작), done은 앞 차례에 끝난 고양이 */
export function Cat({ coat, ring, draw, done, move, delay = 0 }: { coat: number; ring?: boolean; draw?: boolean; done?: boolean; move?: Move; delay?: number }) {
  const asleep = move === "sleep";
  return (
    <span className={clsx("relative block", move === "jump" && "cat-jump", move === "tilt" && "cat-tilt")} style={{ animationDelay: `${delay}ms` }}>
      <svg viewBox="0 0 100 100" className="block w-full" aria-hidden>
        <g opacity={done ? 0.35 : 1}>
          <path d="M20 50L22 19L41 31Q50 29 59 31L78 19L80 50Q81 80 50 80Q19 80 20 50Z" fill={COAT[coat]} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
          {asleep ? <path d="M33 52Q38 56 43 52M57 52Q62 56 67 52" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
            : <><circle cx="38" cy="51" r="4" fill={INK} /><circle cx="62" cy="51" r="4" fill={INK} /></>}
          <path d="M47 59.5H53L50 63Z" fill={INK} />
          <path d="M50 63Q46 69 42 65M50 63Q54 69 58 65M30 60L15 57M30 65L16 68M70 60L85 57M70 65L84 68" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
        </g>
        {ring && <circle cx="50" cy="50" r="46.5" fill="none" strokeWidth="5" strokeLinecap="round" pathLength={100} transform="rotate(-90 50 50)" className={clsx("stroke-brand", draw && "cat-ring")} />}
      </svg>
      {done && <span className="absolute bottom-[12%] right-[12%] flex size-5 items-center justify-center rounded-full bg-success text-white"><Check size={12} strokeWidth={4} /></span>}
    </span>
  );
}
