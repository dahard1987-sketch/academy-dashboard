import { useCallback, useEffect, useMemo, useState } from "react";
import type { Focus } from "./FocusButton";

/**
 * 학습 전체화면: 메뉴와 위쪽 막대를 치운다. 되는 기기에서는 브라우저 틀까지(아이폰은 이 사이트의 막대만).
 * Esc로 브라우저 전체화면을 나가면 함께 풀린다. 다음 학습으로 넘어가도 이어진다.
 */
export function useFocus(able: boolean): Focus | null {
  const [buttons, setButtons] = useState(0);
  const [on, setOn] = useState(() => able && typeof document !== "undefined" && !!document.fullscreenElement);
  useEffect(() => {
    if (!able) { if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined); return; }
    const sync = () => setOn(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, [able]);
  const toggle = useCallback(() => {
    setOn(!on);
    if (on) { if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined); }
    else void document.documentElement.requestFullscreen?.().catch(() => undefined);
  }, [on]);
  const mount = useCallback(() => { setButtons((n) => n + 1); return () => setButtons((n) => n - 1); }, []);
  return useMemo(() => (able ? { on: on && buttons > 0, toggle, mount } : null), [able, on, buttons, toggle, mount]);
}
