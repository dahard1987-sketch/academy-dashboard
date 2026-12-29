import { useEffect, type RefObject } from "react";

const BELOW = 150, BAR = 84; // 입력칸 아래에 함께 보여야 하는 높이(정답 줄과 계속 띠), 계속 띠만

/**
 * 휴대폰 자판이 올라오면 화면 틀을 자판 위 보이는 만큼으로 줄이고(아래 고정 띠도 그 위로 온다), 쓰는 칸이 가려지지 않게 밀어 올린다.
 * 새 문제에서 코드로 칸을 고르면 브라우저가 화면을 옮겨 주지 않아서 여기서 한다.
 * 줄어든 높이는 `--screen`으로 읽는다. 떠 있는 작은 자판은 브라우저가 알려 주지 않아 맞출 수 없다.
 */
export function useKeyboardFit(able: boolean, box: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!able || !vv) return;
    const up = () => vv.scale < 1.05 && document.documentElement.clientHeight - vv.height > 120;
    const reveal = () => {
      const a = document.activeElement;
      if (!up() || !(a instanceof HTMLInputElement || a instanceof HTMLTextAreaElement)) return;
      const end = vv.offsetTop + vv.height, main = a.closest("main"), card = a.closest("[data-keep]")?.getBoundingClientRect();
      // 문제 카드(data-keep)가 다 보이게. 위가 잘릴 만큼은 올리지 않되 쓰는 칸은 꼭 보인다
      const whole = main && card ? Math.min(card.bottom - end + BAR, card.top - main.getBoundingClientRect().top - 8) : 0;
      const me = a.getBoundingClientRect(), roof = main?.querySelector("[data-bar]")?.getBoundingClientRect().bottom; // 위에 붙은 조작 줄 뒤로는 올리지 않는다
      const over = Math.min(Math.max(whole, me.bottom - end + BELOW), roof === undefined ? Infinity : me.top - roof - 8);
      if (over > 0) main?.scrollBy({ top: over });
    };
    const fit = () => {
      const s = box.current?.style;
      if (!s) return;
      s.height = up() ? `${vv.height}px` : "";
      s.transform = up() ? `translateY(${vv.offsetTop}px)` : "";
      if (up()) { s.setProperty("--screen", `${vv.height}px`); s.setProperty("--safe-b", "0px"); } else { s.removeProperty("--screen"); s.removeProperty("--safe-b"); }
      reveal();
    };
    fit();
    vv.addEventListener("resize", fit);
    vv.addEventListener("scroll", fit);
    document.addEventListener("focusin", reveal);
    return () => { vv.removeEventListener("resize", fit); vv.removeEventListener("scroll", fit); document.removeEventListener("focusin", reveal); };
  });
}
