import { useEffect, useLayoutEffect, useRef, useState } from "react";

const BASE = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/fx`; // 구글 Noto 움직이는 이모지, CC BY 4.0(public/fx/LICENSE.txt)
const sizeOf = (n: number) => (n >= 10 ? 60 : n >= 5 ? 48 : 36);

/** 막대 끝에 붙은 불 하나. 연속 3부터 타고 5와 10에서 커진다. 맞힐 때마다 한 번 솟고 5의 배수에서는 크게 타오른다. 끊기면 꺼진다.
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
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (n < 3) {
      if (calm) { setSize(0); return; }
      const out = el.animate([{ transform: "scale(1)", opacity: 1 }, { transform: "scale(0.2)", opacity: 0 }], { duration: 220, easing: "ease-in", fill: "forwards" });
      out.onfinish = () => setSize(0);
      return () => out.cancel();
    }
    if (calm) return;
    if (n % 5 === 0) el.animate([{ transform: "scale(0.8)" }, { transform: "scale(2.5)", offset: 0.22, easing: "ease-in-out" }, { transform: "scale(2.3)", offset: 0.7, easing: "ease-in-out" }, { transform: "scale(1)" }], { duration: 1100, easing: "ease-out" });
    else el.animate([{ transform: n === 3 ? "scale(0)" : "scale(1)" }, { transform: "scale(1.35)", offset: 0.5 }, { transform: "scale(1)" }], { duration: 300, easing: "ease-out" });
  }, [n, size]);
  if (!size) return null;
  return (
    <span ref={box} aria-hidden className="pointer-events-none absolute right-0 top-1/2 z-20 origin-[50%_30%]" style={{ width: size, height: size, marginRight: -size / 2, marginTop: -size * 0.62 }}>
      <picture>
        <source media="(prefers-reduced-motion: reduce)" srcSet={`${BASE}/fire-still.webp`} />
        {/* eslint-disable-next-line @next/next/no-img-element -- 정적 배포라 그대로 쓴다 */}
        <img src={`${BASE}/fire.webp`} alt="" className="block size-full max-w-none" />
      </picture>
    </span>
  );
}
