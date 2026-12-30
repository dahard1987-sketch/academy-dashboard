import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";

const BASE = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/fx`; // 구글 Noto 움직이는 이모지, CC BY 4.0(public/fx/LICENSE.txt)
const sizeOf = (n: number) => (n >= 10 ? 60 : n >= 5 ? 48 : 36);

/** 맞히는 순간 불에서 튀어 오르는 불티. 5의 배수에서 많이 */
function Sparks({ count }: { count: number }) {
  const bits = useMemo(() => Array.from({ length: count }, (_, i) => {
    const r = Math.random, side = i % 2 ? 1 : -1, far = count > 5 ? 1 : 0.6;
    return { "--x": `${side * (12 + r() * 70) * far}px`, "--up": `${-(14 + r() * 26) * far}px`, "--down": `${(4 + r() * 30) * far}px`, "--wait": `${Math.round(r() * (count > 5 ? 260 : 60))}ms`, "--s": 0.6 + r() * 0.8 } as CSSProperties;
  }), [count]);
  return <>{bits.map((b, i) => <i key={i} style={b} className="vocab-spark absolute left-1/2 top-1/2 h-2 w-1.5 rounded-full" />)}</>;
}

/** 막대 끝에 붙은 불 하나. 연속 3부터 타고 5와 10에서 커진다(낮거나 좁은 화면에서는 덜). 맞힐 때마다 한 번 솟으며 불티가 튀고 5의 배수에서는 더 많이. 끊기면 꺼진다.
 *  막대 밖으로 넘쳐 그려도 자리는 차지하지 않는다 */
export function Fire({ n }: { n: number }) {
  const box = useRef<HTMLSpanElement>(null), old = useRef(n);
  const [size, setSize] = useState(n >= 3 ? sizeOf(n) : 0); // 꺼지는 동안에도 남아 있는 크기
  useEffect(() => { new Image().src = `${BASE}/fire.webp`; }, []); // 셋째 정답에서 늦지 않게 미리 받는다
  useLayoutEffect(() => { if (n >= 3) setSize(sizeOf(n)); }, [n]);
  useLayoutEffect(() => {
    const was = old.current, el = box.current;
    if (!size || !el || (n === was && n >= 3)) return;
    old.current = n;
    el.getAnimations().forEach((a) => a.cancel()); // 앞 움직임과 겹치지 않게
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (n < 3) {
      if (calm) { setSize(0); return; }
      const out = el.animate([{ transform: "scale(1)", opacity: 1 }, { transform: "scale(0.2)", opacity: 0 }], { duration: 220, easing: "ease-in", fill: "forwards" });
      out.onfinish = () => setSize(0);
      return () => out.cancel();
    }
    if (calm) return;
    if (n % 5 === 0) el.animate([{ transform: "scale(0.75, 0.6)" }, { transform: "scale(1.3, 1.5) rotate(-5deg)", offset: 0.2 }, { transform: "scale(1.45, 1.3) rotate(5deg)", offset: 0.4 }, { transform: "scale(1.3, 1.45) rotate(-3deg)", offset: 0.62 }, { transform: "scale(1)" }], { duration: 1000, easing: "ease-in-out" });
    else el.animate([{ transform: n === 3 ? "scale(0)" : "scale(1)" }, { transform: "scale(1.25)", offset: 0.5 }, { transform: "scale(1)" }], { duration: 300, easing: "ease-out" });
  }, [n, size]);
  if (!size) return null;
  return (
    <span aria-hidden className="pointer-events-none absolute left-full top-1/2 z-20 aspect-square translate-x-[-50%] translate-y-[-62%]" style={{ width: `min(${size}px, 9dvh, 13vw)` }}>
      {n >= 3 && <Sparks key={n} count={n % 5 ? 4 : 16} />}
      <span ref={box} className="block size-full origin-[50%_85%]">
      <picture>
        <source media="(prefers-reduced-motion: reduce)" srcSet={`${BASE}/fire-still.webp`} />
        {/* eslint-disable-next-line @next/next/no-img-element -- 정적 배포라 그대로 쓴다 */}
        <img src={`${BASE}/fire.webp`} alt="" className="block size-full max-w-none" />
      </picture>
      </span>
    </span>
  );
}
