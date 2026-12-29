// 단계 시작 화면의 픽토그램이 풀이 화면으로 변한다: 타일은 문제 카드로 자라고, 조각은 제 역할의 자리(보기, 밑줄, 빈칸)로 날아간다.
// 글자 없는 겉 장식만 움직인다. 진짜 화면은 처음부터 제자리에 있고 바로 풀 수 있다
import type { Mode } from "@features/vocab";

type Box = { left: number; top: number; width: number; height: number };
export type Takeoff = { tile: Box; pieces: { box: Box; dim: boolean }[]; page: HTMLElement; /** 떠난 뒤에는 잴 수 없다 */ at: Box; icon: SVGElement };

/** 날아가기(FLY까지)와 진짜 화면이 드러나기 */
const TIME = 760, FLY = 0.62, EASE = "cubic-bezier(0.55, 0, 0.15, 1)";
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const boxOf = (el: Element): Box => { const { left, top, width, height } = el.getBoundingClientRect(); return { left, top, width, height }; };
const px = (b: Box) => ({ left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, height: `${b.height}px` });

/** 떠나기 직전 픽토그램의 자리를 적어 둔다 */
export function takeOff(page: HTMLElement | null): Takeoff | undefined {
  const tile = page?.querySelector("[data-tile]"), icon = tile?.querySelector("svg");
  if (!page || !tile || !icon || still()) return;
  return { tile: boxOf(tile), pieces: [...icon.querySelectorAll("rect")].map((r) => ({ box: boxOf(r), dim: r.hasAttribute("opacity") })), page, at: boxOf(page), icon };
}

/** 조각마다 앉을 자리. 없으면 그 자리에서 사라진다 */
function seats(mode: Mode, root: HTMLElement): (Box | undefined)[] {
  const land = [...root.querySelectorAll("[data-land]")].map(boxOf);
  const line = (b?: Box) => b && { ...b, top: b.top + b.height - 3, height: 3 };
  if (mode === "flash") return [land.length > 1 ? land[0] : undefined, land[land.length - 1]]; // 뒤 카드, 앞 카드
  if (mode === "choice") return land;
  if (mode === "typing") return [line(land[0]), land[1], land[0] && { left: land[0].left + 5, top: land[0].top + land[0].height * 0.2, width: 3, height: land[0].height * 0.6 }]; // 밑줄, 확인 단추, 커서
  if (mode === "example") return [undefined, undefined, land[0]];
  if (mode === "irregular") return [undefined, land[0], land[1], land[2], land[3]];
  return [];
}

/** 풀이 화면이 붙은 순간. 누르거나 치면 바로 걷힌다. 돌려주는 함수도 걷기 */
export function touchDown(from: Takeoff, root: HTMLElement, step: string, mode: Mode): () => void {
  const card = root.querySelector<HTMLElement>(mode === "flash" ? "[data-land]" : "[data-keep]");
  if (!card) return () => undefined;
  const layer = document.createElement("div"), end = boxOf(card), radius = mode === "flash" ? "24px" : getComputedStyle(card).borderRadius;
  Object.assign(layer.style, { position: "fixed", inset: "0", zIndex: "50", pointerEvents: "none", overflow: "hidden", perspective: "1400px" });
  layer.inert = true;
  layer.setAttribute("aria-hidden", "true");
  const add = (cls: string, box: Box) => { const d = document.createElement("div"); d.className = `absolute ${cls}`; Object.assign(d.style, px(box)); layer.append(d); return d; };
  const run = (el: Element, frames: Keyframe[], o: KeyframeAnimationOptions = {}) => el.animate(frames, { duration: TIME, fill: "both", ...o });

  // 시작 화면의 글자와 단계 줄은 살짝 떠오르며 걷힌다
  const page = from.page.cloneNode(true) as HTMLElement;
  page.querySelectorAll<HTMLElement>("[data-tile]").forEach((x) => { x.style.visibility = "hidden"; });
  page.querySelectorAll(".vocab-intro").forEach((x) => x.classList.remove("vocab-intro"));
  Object.assign(page.style, { position: "absolute", margin: "0", minHeight: "0", maxWidth: "none", ...px(from.at) });
  layer.append(page);
  run(page, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(-14px)" }], { duration: 200 });

  const flash = mode === "flash" && step === "flash";
  const tile = add("bg-brand", from.tile), brand = getComputedStyle(document.documentElement).getPropertyValue("--brand"), paper = getComputedStyle(document.documentElement).getPropertyValue("--surface-100");
  if (flash) run(tile, [{ opacity: 1, borderRadius: "2rem", transform: "scale(1)" }, { opacity: 0, borderRadius: "2rem", transform: "scale(1.35)" }], { duration: 300, easing: "ease-out" });
  else run(tile, [
    { ...px(from.tile), borderRadius: "2rem", backgroundColor: `rgb(${brand})`, opacity: 1, easing: EASE },
    { ...px(end), borderRadius: radius, backgroundColor: `rgb(${brand})`, opacity: 1, offset: FLY * 0.8 },
    { ...px(end), borderRadius: radius, backgroundColor: `rgb(${paper})`, opacity: 1, offset: FLY },
    { ...px(end), borderRadius: radius, backgroundColor: `rgb(${paper})`, opacity: 0, offset: FLY + 0.16 },
    { ...px(end), borderRadius: radius, backgroundColor: `rgb(${paper})`, opacity: 0 }]);

  const spots = step === "again" ? [] : seats(mode, root);
  from.pieces.forEach(({ box, dim }, i) => {
    const to = spots[i], el = add("rounded-xl border-2 border-brand/40 bg-white", box);
    if (!to) { run(el, [{ opacity: dim ? 0.4 : 1 }, { opacity: 0, transform: "scale(0.4)" }], { duration: 220 }); return; }
    const thin = to.height < 8 || to.width < 8, front = flash && i === 1;
    if (thin) el.style.borderWidth = "0";
    const last = { ...px(to), borderRadius: thin ? "2px" : flash ? radius : "1rem", transform: "rotateX(0deg)" }, body = thin ? "#fff" : `rgb(${paper})`;
    // 앞 카드는 보라 뒷면으로 떠올라 뒤집히며 앞면이 된다. 옆으로 선 순간(EASE가 반을 지나는 0.3875)에 색을 바꾼다
    if (front) run(el, [{ backgroundColor: `rgb(${brand})` }, { backgroundColor: `rgb(${brand})`, offset: FLY * 0.3875 }, { backgroundColor: body, offset: FLY * 0.3875 + 0.001 }, { backgroundColor: body }], { delay: i * 35 });
    run(el, [
      { ...px(box), opacity: dim ? 0.45 : 1, ...(front ? {} : { backgroundColor: "#fff" }), borderRadius: "10px", transform: front ? "rotateX(-180deg)" : "rotateX(0deg)", easing: EASE },
      { ...last, opacity: 1, ...(front ? {} : { backgroundColor: body }), offset: FLY },
      { ...last, opacity: thin ? 1 : 0.9, ...(front ? {} : { backgroundColor: thin ? `rgb(${brand})` : body }), offset: FLY + 0.1 },
      { ...last, opacity: 0, ...(front ? {} : { backgroundColor: thin ? `rgb(${brand})` : body }) }],
      { delay: i * 35 });
  });
  if (step === "again") { // 화살표가 한 바퀴 돌며 사라진다
    const s = from.icon.cloneNode(true) as SVGElement, b = boxOf(from.icon), at = b.width ? b : { left: from.tile.left + from.tile.width / 2 - 30, top: from.tile.top + from.tile.height / 2 - 30, width: 60, height: 60 };
    const w = add("text-white", at); w.append(s);
    run(w, [{ transform: "rotate(0) scale(1)", opacity: 1, color: "#fff", easing: EASE }, { transform: "rotate(-300deg) scale(1.3)", opacity: 1, color: `rgb(${brand})`, offset: FLY }, { transform: "rotate(-360deg) scale(1.5)", opacity: 0, color: `rgb(${brand})` }]);
  }
  document.body.append(layer);
  // 진짜 카드는 조각이 앉을 때 나타난다(투명도만: 자리와 초점은 그대로)
  const hidden = mode === "flash" ? [...root.querySelectorAll("[data-land]")] : [card];
  const show = hidden.map((el) => el.animate([{ opacity: 0 }, { opacity: 0, offset: FLY - 0.08 }, { opacity: 1, offset: FLY + 0.16 }, { opacity: 1 }], { duration: TIME }));
  // 아직 안 보이는 문제에 답이 들어가지 않게: 그 누름은 걷기만 한다(칸에 치는 글자는 그대로 들어간다)
  const born = performance.now(), unseen = () => performance.now() - born < TIME * FLY;
  const eat = (e: Event) => { e.preventDefault(); e.stopImmediatePropagation(); };
  const press = (e: PointerEvent) => {
    const at = e.target as Element;
    if (unseen() && (hidden.some((el) => el.contains(at)) || at.closest?.("[data-grade]"))) {
      window.addEventListener("click", eat, { capture: true, once: true });
      setTimeout(() => window.removeEventListener("click", eat, true), 500);
    }
    clear();
  };
  const key = (e: KeyboardEvent) => { if (unseen() && !(e.target instanceof HTMLInputElement) && /^([ 1-9]|Arrow.*|Enter)$/.test(e.key)) eat(e); clear(); };
  const off: [string, (e: never) => void][] = [["pointerdown", press], ["keydown", key], ["beforeinput", () => clear()], ["wheel", () => clear()]];
  const clear = () => { layer.remove(); for (const a of show) a.cancel(); clearTimeout(t); for (const [k, f] of off) window.removeEventListener(k, f as EventListener, true); };
  const t = setTimeout(clear, TIME + 35 * 5);
  for (const [k, f] of off) window.addEventListener(k, f as EventListener, { capture: true, passive: k === "wheel" });
  return clear;
}
