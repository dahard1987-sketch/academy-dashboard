import { useCallback, useEffect, useRef } from "react";

const CAP = 45_000; // 문제 하나에 이보다 오래 머물면 자리 비움으로 본다

/** key(문제)가 바뀔 때 0부터. 화면이 보이는 동안만 잰다. 돌려받은 함수가 지금까지의 ms */
export function useClock(key: string) {
  const c = useRef({ ms: 0, from: 0 });
  useEffect(() => {
    const now = () => performance.now();
    c.current = { ms: 0, from: document.hidden ? 0 : now() };
    const on = () => {
      const x = c.current;
      if (document.hidden) { if (x.from) x.ms += now() - x.from; x.from = 0; } else if (!x.from) x.from = now();
    };
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, [key]);
  return useCallback(() => { const x = c.current; return Math.min(CAP, Math.round(x.ms + (x.from ? performance.now() - x.from : 0))); }, []);
}
