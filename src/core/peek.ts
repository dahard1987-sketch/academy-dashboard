import { peekParam, type PeekKind } from "./links";

/** 지금 화면 위에 옆 패널 미리보기를 연다. 주소에 &peek=가 붙어 뒤로 가기로 닫힌다 */
export function openPeek(kind: PeekKind, id: string | number) {
  const u = new URL(window.location.href);
  u.searchParams.set("peek", peekParam(kind, id));
  // 아래 깔린 패널의 칸 표시(layer.ts)를 물려받아야 앞으로가기로 와도 그 패널이 남는다
  const { mpickLayer } = window.history.state ?? {};
  window.history.pushState({ mpickPeek: true, ...(mpickLayer && { mpickLayer }) }, "", u);
}

export function closePeek() {
  if (window.history.state?.mpickPeek) return window.history.back();
  const u = new URL(window.location.href); // 주소로 바로 들어온 경우
  u.searchParams.delete("peek");
  window.history.replaceState(null, "", u);
}
