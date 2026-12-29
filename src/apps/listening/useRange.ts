import { useEffect, useRef, type PointerEvent, type RefObject } from "react";
import { heard, type Heard, type Token } from "@features/listening";

/** 그 자리의 단어. 단어 사이나 문장 부호 위면 그 줄에서 가장 가까운 것(위아래 거리는 세 배로 친다) */
function wordAt(tokens: Token[], x: number, y: number): Heard | null {
  const at = document.elementFromPoint(x, y);
  if (at?.closest("[data-loop]")) return null;
  const c = at?.closest<HTMLElement>("[data-c]"), pick = (i?: string) => { const t = i === undefined ? undefined : tokens[Number(i)]; return heard(t) ? t : null; };
  if (c) return pick(c.dataset.c);
  let best = Infinity, near: Heard | null = null;
  at?.closest("[data-line]")?.querySelectorAll<HTMLElement>("[data-c]").forEach((w) => {
    const r = w.getBoundingClientRect(), t = pick(w.dataset.c);
    const d = Math.max(r.left - x, x - r.right, 0) + 3 * Math.max(r.top - y, y - r.bottom, 0);
    if (t && d < best) { best = d; near = t; }
  });
  return near;
}

/** 구간 고르기: 마우스로 끌거나 두 손가락으로 양 끝을 짚는다(한 손가락을 뗄 때 시작). 문항 하나 안에서만 */
export function useRange(root: RefObject<HTMLElement | null>, tokens: Token[], on: { preview: (a: Heard, b: Heard) => void; cancel: () => void; pick: (a: Heard, b: Heard) => void }) {
  const drag = useRef<{ a: Heard; b: Heard; x: number; y: number; moved: boolean } | null>(null);
  const skip = useRef(false); // 놓을 때 따라오는 누름은 무시
  const pair = useRef<[Heard, Heard] | null>(null);
  const act = useRef(on); act.current = on;
  useEffect(() => {
    const el = root.current!, held = new Set<number>();
    const start = (e: TouchEvent) => {
      if (e.touches.length !== 2 || held.size) return;
      const [p, q] = [e.touches[0], e.touches[1]], a = wordAt(tokens, p.clientX, p.clientY), b = wordAt(tokens, q.clientX, q.clientY);
      if (!a || !b || a === b || a.q !== b.q) return;
      e.preventDefault();
      held.add(p.identifier).add(q.identifier);
      skip.current = true; pair.current = [a, b];
      act.current.preview(a, b);
    };
    const end = (e: TouchEvent) => {
      if (![...e.changedTouches].filter((t) => held.delete(t.identifier)).length) return;
      if (e.cancelable) e.preventDefault();
      const p = pair.current; pair.current = null;
      if (p) { if (e.type === "touchend") act.current.pick(...p); else act.current.cancel(); }
    };
    const o = { passive: false } as const;
    el.addEventListener("touchstart", start, o); el.addEventListener("touchend", end, o); el.addEventListener("touchcancel", end, o);
    return () => { el.removeEventListener("touchstart", start); el.removeEventListener("touchend", end); el.removeEventListener("touchcancel", end); };
  }, [root, tokens]);
  const cancel = () => { if (drag.current?.moved) act.current.cancel(); drag.current = null; };
  /** 고르던 것을 버린다(정지했을 때). 이어서 손을 떼도 시작하지 않는다 */
  const reset = () => { if (drag.current?.moved) skip.current = true; drag.current = null; pair.current = null; };
  return {
    skip, reset,
    handlers: {
      onPointerDown: (e: PointerEvent) => {
        if (e.isPrimary) skip.current = false;
        const t = e.pointerType === "mouse" && e.button === 0 ? wordAt(tokens, e.clientX, e.clientY) : null;
        drag.current = t && { a: t, b: t, x: e.clientX, y: e.clientY, moved: false };
      },
      onPointerMove: (e: PointerEvent) => {
        const d = drag.current; if (!d) return;
        if (!(e.buttons & 1)) return cancel();
        const t = wordAt(tokens, e.clientX, e.clientY);
        if (!t || t === d.b || t.q !== d.a.q) return;
        if (!d.moved) {
          if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 7) return;
          d.moved = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          window.getSelection()?.removeAllRanges();
        }
        d.b = t;
        act.current.preview(d.a, t);
      },
      onPointerUp: () => {
        const d = drag.current; drag.current = null;
        if (d?.moved) { skip.current = true; act.current.pick(d.a, d.b); }
      },
      onPointerCancel: cancel,
      onLostPointerCapture: cancel,
    },
  };
}
