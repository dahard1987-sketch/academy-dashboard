import type { ListeningSet } from "./api";
import { tokensOf } from "./model";
import "./disc.css";

/** 판의 모양: 문항마다 빈칸 단어의 [순서, 말한 길이(초)] */
export type Shape = [i: number, len: number][][];
export const shapeOf = (script: ListeningSet["script"]): Shape => {
  const all = tokensOf(script);
  return script.map((_, q) => all.filter((t) => t.q === q && t.group).map((t) => [t.i, t.from === null || t.to === null ? 0.3 : t.to - t.from]));
};

/** 회차마다 다른 색. 이웃한 회차끼리 멀리 떨어지게 */
export const hueOf = (sort: number) => (300 + (sort - 1) * 137.5) % 360;

const polar = (r: number, a: number) => [100 + r * Math.sin(a), 100 - r * Math.cos(a)] as const;

/** 레코드판: 문항 20개가 같은 너비로 한 바퀴, 막대 하나가 빈칸 단어 하나(길게 말한 단어는 길다). 들어서 맞힌 단어가 켜진다. fresh는 오늘 새로 켜진 것 */
export function Disc({ shape, had, fresh, hue, label, cut, className }: {
  shape: Shape; had: Set<number>; fresh?: Set<number>; hue: number; /** 가운데 글자 */ label: string; /** 새 홈이 하나씩 새겨진다 */ cut?: boolean; className?: string;
}) {
  const slice = (Math.PI * 2) / shape.length;
  const bars = shape.flatMap((ws, q) => ws.map(([i, len], k) => {
    const a = slice * (q + 0.07 + (0.86 * (k + 0.5)) / ws.length), [x1, y1] = polar(41, a), [x2, y2] = polar(41 + 14 + 36 * Math.min(1, len / 0.8), a);
    return { i, d: { x1, y1, x2, y2 } };
  }));
  const lit = `oklch(0.72 0.15 ${hue})`;
  let n = 0;
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden strokeLinecap="round" strokeWidth={1.7}>
      <circle cx={100} cy={100} r={99} fill="#1d1a22" />
      <circle cx={100} cy={100} r={97} fill="none" stroke="#fff" strokeOpacity={0.08} strokeWidth={0.6} />
      {bars.map(({ i, d }) => fresh?.has(i) ? <line key={i} {...d} pathLength={1} stroke={`oklch(0.88 0.13 ${hue})`} className={cut ? "disc-cut" : undefined} style={cut ? { animationDelay: `${300 + Math.min(n++ * 45, 1800)}ms` } : undefined} />
        : <line key={i} {...d} stroke={had.has(i) ? lit : "#fff"} strokeOpacity={had.has(i) ? 0.8 : 0.09} />)}
      <circle cx={100} cy={100} r={34} fill={`oklch(0.5 0.13 ${hue})`} />
      <text x={100} y={100} textAnchor="middle" dominantBaseline="central" fill="#fff" stroke="none" fontSize={label.length > 4 ? 16 : 22} fontWeight={800} className="tabular">{label}</text>
    </svg>
  );
}

/** 조작 줄의 작은 판: 재생 단추를 두르는 문항 20칸. 맞힌 만큼 차고, 소리가 나는 동안 돈다 */
export function DiscRing({ filled, hue, spin }: { filled: number[]; hue: number; spin: boolean }) {
  const one = 1 / filled.length, r = 27;
  return (
    <svg viewBox="0 0 60 60" aria-hidden className="disc-spin pointer-events-none absolute inset-0" style={{ animationPlayState: spin ? "running" : "paused" }} fill="none" strokeWidth={4.5}>
      {filled.map((f, q) => (
        <g key={q} transform={`rotate(${q * one * 360 - 90} 30 30)`}>
          <circle cx={30} cy={30} r={r} pathLength={1} strokeDasharray={`${one * 0.8} 1`} className="stroke-surface-300" />
          <circle cx={30} cy={30} r={r} pathLength={1} strokeDasharray={`${one * 0.8 * f} 1`} stroke={`oklch(0.62 0.15 ${hue})`} strokeOpacity={f ? 1 : 0} className="disc-fill" />
        </g>
      ))}
    </svg>
  );
}
