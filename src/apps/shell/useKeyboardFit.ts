import { useEffect, type RefObject } from "react";

const GAP = 12;
const field = (a: Element | null): a is HTMLInputElement | HTMLTextAreaElement => (a instanceof HTMLInputElement && !["checkbox", "radio", "button", "submit", "range"].includes(a.type)) || a instanceof HTMLTextAreaElement;
/** 이 칸을 담아 스크롤하는 곳(옆 패널이면 그 본문) */
function scroller(el: Element) {
  for (let p = el.parentElement; p; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowY)) return p;
  return null;
}

/**
 * 휴대폰 자판이 올라오면 화면 틀을 자판 위 보이는 만큼으로 줄인다(옆 패널, 검색, 아래 고정 띠도 틀 안에 있어 함께 줄어든다).
 * 쓰는 칸이 가려졌을 때만 가려진 만큼 민다. 문제 카드(data-keep)가 들어가면 카드째, 안 되면 답 줄(form)째, 그것도 안 되면 칸만.
 * 줄어든 높이는 `--screen`으로 읽는다. 떠 있는 작은 자판은 브라우저가 알려 주지 않아 맞출 수 없다.
 */
export function useKeyboardFit(box: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const up = () => vv.scale < 1.05 && document.documentElement.clientHeight - vv.height > 120;
    const reveal = () => {
      const a = document.activeElement;
      if (!up() || !field(a)) return;
      const box = scroller(a);
      if (!box) return;
      const view = box.getBoundingClientRect(), bar = box.querySelector("[data-bar]")?.getBoundingClientRect().bottom; // 위에 붙은 조작 줄 뒤로는 올리지 않는다
      const top = Math.max(view.top, bar ?? 0) + GAP / 2, end = Math.min(view.bottom, vv.offsetTop + vv.height) - GAP;
      const all = [a.closest("[data-keep]"), a.closest("[data-sheet]") ? null : a.closest("form"), a].filter((x) => !!x).map((x) => x.getBoundingClientRect());
      const r = all.find((x) => x.height <= end - top) ?? all[all.length - 1];
      const by = r.bottom > end ? r.bottom - end : r.top < top ? r.top - top : 0;
      if (by) box.scrollBy({ top: by });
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
  }); // 틀이 로그인 뒤에 붙으므로 그릴 때마다 다시 건다
}
