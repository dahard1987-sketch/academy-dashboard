import { peekParam, type PeekKind } from "./links";

/** 지금 화면 위에 옆 패널 미리보기를 연다. 주소에 &peek=가 붙어 뒤로 가기로 닫힌다 */
export function openPeek(kind: PeekKind, id: string | number) {
  const u = new URL(window.location.href);
  u.searchParams.set("peek", peekParam(kind, id));
  window.history.pushState({ mpickPeek: true }, "", u);
}

export function closePeek() {
  if (window.history.state?.mpickPeek) return window.history.back();
  const u = new URL(window.location.href); // 주소로 바로 들어온 경우
  u.searchParams.delete("peek");
  window.history.replaceState(null, "", u);
}
