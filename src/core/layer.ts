"use client";
import { useEffect, useRef } from "react";

/**
 * 화면 위에 뜬 것(옆 패널, 검색 창, 메뉴, 단어 풀이)을 뒤로가기로 하나씩 닫는다.
 * 열리면 같은 주소로 기록 한 칸(token)을 만들고, 단추로 닫으면 그 칸을 물린다.
 * 주인 없는 칸(패널 안 링크로 나갔다 돌아온 곳, 새로고침)은 알아서 건너뛴다.
 */
type Layer = { token: string; close: () => void; placed: boolean };
const KEY = "mpickLayer";
const stack: Layer[] = [];
/** 링크로 나가는 중이라 물리지 않고 남겨 둘 칸 */
let leaving: string | undefined;
let going = false, timer: ReturnType<typeof setTimeout> | undefined;

const here = () => (window.history.state as Record<string, string> | null)?.[KEY];
/** 미리보기(peek) 칸은 아래 패널의 표시를 물려받을 뿐 스스로 화면이라 빈 칸이 아니다 */
const orphan = (t?: string) => !!t && !(window.history.state as { mpickPeek?: boolean } | null)?.mpickPeek && !stack.some((l) => l.token === t);

type Nav = EventTarget & { entries(): { url: string | null }[]; currentEntry: { index: number } | null };
/** 없는 브라우저도 있다(그때는 늘 뒤로 건너뛴다) */
const nav = () => (window as unknown as { navigation?: Nav }).navigation;
/** 방금 앞으로 간 것인가. 빈 칸은 가던 쪽으로 건너뛴다 */
let ahead = false;
const skip = (forward = false) => { going = true; setTimeout(() => { going = false; }, 500); if (forward) window.history.forward(); else window.history.back(); };

/** 열린 것과 기록을 맞춘다. 하나를 닫으며 다른 것을 열면 빈 칸을 이어받는다 */
function sync() {
  if (going) return;
  const next = stack.filter((l) => !l.placed), t = here();
  if (orphan(t) && t !== leaving) {
    const l = next.shift();
    if (!l) return skip();
    window.history.replaceState({ [KEY]: l.token }, ""); l.placed = true;
  }
  for (const l of next) { window.history.pushState({ [KEY]: l.token }, ""); l.placed = true; }
}
const later = () => { clearTimeout(timer); timer = setTimeout(sync, 0); };

if (typeof window !== "undefined") {
  window.addEventListener("popstate", () => {
    going = false; leaving = undefined;
    const t = here();
    if (orphan(t) && !stack.some((l) => !l.placed)) {
      const n = nav();
      return skip(ahead && !!n?.currentEntry && n.currentEntry.index < n.entries().length - 1);
    }
    const at = stack.findIndex((l) => l.token === t);
    for (const l of stack.slice(at + 1).reverse()) if (l.placed) { l.placed = false; l.close(); }
    later(); // 저장 중이라 안 닫힌 것은 칸을 다시 만든다
  });
  nav()?.addEventListener("currententrychange", (e) => { const from = (e as Event & { from?: { index: number } }).from; ahead = !!from && (nav()?.currentEntry?.index ?? 0) > from.index; });
  later(); // 패널을 띄운 채 새로고침한 칸
}

export function useLayer(open: boolean, onClose: () => void) {
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    if (!open) return;
    const l: Layer = { token: crypto.randomUUID(), close: () => close.current(), placed: false };
    stack.push(l); later();
    return () => { stack.splice(stack.indexOf(l), 1); later(); };
  }, [open]);
}

/** 닫으면서 다른 화면으로 갈 때 먼저 부른다. 물리기와 이동이 겹치지 않게 */
export const leaveLayer = () => { leaving = here(); };

/** 지금 이 주소인가. 같은 곳으로 다시 가면 기록만 한 칸 겹치니 닫기만 한다 */
export function isHere(href: string) {
  const norm = (s: string) => s.replace(/\/(?=$|\?)/, "").replace(/#.*$/, ""), u = new URL(href, window.location.href), base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  const path = u.pathname.startsWith(`${base}/`) || !base ? u.pathname : base + u.pathname;
  return norm(path + u.search) === norm(window.location.pathname + window.location.search);
}

/** 앞 기록에 그 화면이 있으면 거기로 돌아가고 true. 새로 쌓으면 뒤로가기가 방금 나온 화면으로 되돌아온다 */
export function backTo(href: string) {
  const n = nav();
  if (!n?.currentEntry) return false;
  const want = new URL(href, window.location.href), same = (u: URL) => {
    const p = new URLSearchParams(u.search); p.delete("test"); p.sort(); // test는 표에서 그 시험을 짚어 줄 뿐 같은 화면
    return u.origin + u.pathname.replace(/\/$/, "") + "?" + p;
  };
  const all = n.entries(), now = n.currentEntry.index;
  for (let i = now - 1; i >= 0; i--) {
    const u = all[i].url && new URL(all[i].url!);
    if (u && same(u) === same(want)) { window.history.go(i - now); return true; }
  }
  return false;
}
