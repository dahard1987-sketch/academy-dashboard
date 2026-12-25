// 시험지 그리기와 A4 맞춤 (voca-test에서 옮김, 특집 모양은 뺌). 문제지와 정답지는 같은 마크업, 정답지만 .key
import type { Seg, Sheet } from "./engine";

const WEEK = "일월화수목금토";
const STRETCH = 2.2;
const esc = (s: string) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
export const dateLabel = (iso: string) => { const d = new Date(iso + "T00:00:00"); return `${d.getMonth() + 1}/${d.getDate()}(${WEEK[d.getDay()]})`; };
const dd = (n: number) => String(Math.trunc(Number(n)) || 0).padStart(2, "0");
export const dayRange = (e: { from: number; to: number; only?: number[] }) =>
  e.only?.length ? `Day ${e.only.map(dd).join(", ")}` : e.from === e.to ? `Day ${dd(e.from)}` : `Day ${dd(e.from)}-${dd(e.to)}`;

function sentenceHtml(en: Seg[]) {
  const segs: Seg[] = [];
  en.forEach(([b, t]) => {
    if (!b) { segs.push([0, t]); return; }
    const lead = t.match(/^\s*/)![0], trail = t.match(/\s*$/)![0];
    if (lead) segs.push([0, lead]);
    segs.push([1, t.trim()]);
    if (trail) segs.push([0, trail]);
  });
  return segs.map(([b, t]) => (b ? `<span class="blank"><span class="ans">${esc(t)}</span></span>` : esc(t))).join("");
}
const koHtml = (ko: Seg[]) => ko.map(([b, t]) => (b ? `<b>${esc(t)}</b>` : esc(t))).join("");

export function sheetHtml(s: Sheet, isKey: boolean, logo: string) {
  const total = s.words.length + s.examples.length;
  const uniq = (arr: string[]) => [...new Set(arr)];
  const words = s.words.map((q0, i) => {
    const q = q0.k === "m" ? { ...q0, a: uniq(q0.a) } : { ...q0, shown: uniq(q0.shown) };
    const prompt = q.k === "m" ? `<div class="prompt en">${esc(q.w)}</div>`
      : `<div class="prompt ko" data-items="${esc(JSON.stringify(q.shown))}">${esc(q.shown.join(", "))}</div>`;
    const ansItems = q.k === "m" ? q.a : [q.w];
    return `<div class="word"><span class="num">${i + 1}</span>${prompt}<div class="write">${isKey ? `<span class="key-ans" data-items="${esc(JSON.stringify(ansItems))}">${esc(ansItems.join(", "))}</span>` : ""}</div><span class="src">${esc(q.n || "")}</span></div>`;
  }).join("");
  const exs = s.examples.map((q, i) => `<div class="ex"><span class="num">${s.words.length + i + 1}</span><div>
      <div class="ex-en">${sentenceHtml(q.en)}</div><div class="ex-ko"><span>${koHtml(q.ko)}</span><span class="src">${esc(q.n || "")}</span></div></div></div>`).join("");
  const exSection = s.examples.length
    ? `<section><h3 class="sec-title">B. 예문<span class="note">답은 맞았지만 형태가 틀리면 0.5점</span></h3><div class="examples">${exs}</div></section>` : "";
  return `<article class="sheet${isKey ? " key" : ""}">
    <header class="sheet-head">
      <div class="head-left"><img class="sheet-logo" src="${logo}" alt="M-Pick"><div><p class="book">${esc(s.book ?? "")}</p><h2>단어 시험${isKey ? ' <span class="key-mark">정답</span>' : ""}<small>${dateLabel(s.exam.date)} ${dayRange(s.exam)}</small></h2></div></div>
      <div class="sheet-meta">
        <div class="fill-ins"><span>${esc(s.className ?? "")} /</span><span class="slot">이름 <i></i></span><span class="slot">점수 <i class="score"></i>/${total}</span></div>
        <div class="sheet-code">시험지 코드 <b>${esc(s.code)}</b></div>
      </div>
    </header>
    <section><h3 class="sec-title">A. 단어</h3><div class="words">${words}</div></section>
    ${exSection}
  </article>`;
}

/** 문제지와 정답지를 그리고 A4 한 장에 맞춘다 */
export function renderSheets(root: HTMLElement, s: Sheet, logo: string) {
  root.innerHTML = sheetHtml(s, false, logo) + sheetHtml(s, true, logo);
  const run = () => layout(root);
  run();
  void document.fonts.ready.then(run);
}

function layout(root: HTMLElement) {
  const sheets = [...root.querySelectorAll<HTMLElement>(".sheet")];
  const A4 = 291 * 96 / 25.4;
  const steps: [number, number][] = [[6.8, 1.75], [6.6, 1.65], [6.4, 1.55], [6.2, 1.45], [6.0, 1.35]];
  fitTexts(root);
  for (const [row, lh] of steps) {
    sheets.forEach((el) => { el.style.setProperty("--row", row + "mm"); el.style.setProperty("--exlh", String(lh)); el.style.minHeight = "0"; });
    sizeBlanks(root);
    const tallest = Math.max(...sheets.map((el) => el.getBoundingClientRect().height));
    if (tallest <= A4 + 0.5) break;
  }
  sheets.forEach((el) => (el.style.minHeight = ""));
}

const stripParen = (t: string) => t.replace(/\s*\([^)]*\)\s*/g, " ").replace(/\s*\[[^\]]*\]\s*/g, " ").trim() || t;
function fitsWithin(el: HTMLElement, basePt: number) {
  const over = () => el.scrollWidth > el.clientWidth + 0.5;
  el.style.fontSize = basePt + "pt"; el.style.letterSpacing = "";
  if (!over()) return true;
  for (const ls of [-0.01, -0.02]) { el.style.letterSpacing = ls + "em"; if (!over()) return true; }
  for (let pt = basePt - 0.25; pt >= basePt - 1; pt -= 0.25) { el.style.fontSize = pt + "pt"; if (!over()) return true; }
  return false;
}
function fitUnits(el: HTMLElement, basePt: number, items: string[], keepAll: boolean) {
  el.style.whiteSpace = "nowrap";
  const plain = [...new Set(items.map(stripParen))];
  const tries = [items, plain];
  if (!keepAll) for (let n = plain.length - 1; n >= 1; n--) tries.push(plain.slice(0, n));
  for (const list of tries) {
    el.textContent = list.join(", ");
    if (fitsWithin(el, basePt)) return;
  }
  el.textContent = (keepAll ? items : tries[tries.length - 1]).join(", ");
  el.style.fontSize = basePt + "pt"; el.style.letterSpacing = "";
  if (keepAll) el.style.whiteSpace = "";
}
function fitTexts(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>(".prompt").forEach((el) => {
    if (el.dataset.items) fitUnits(el, 9.8, JSON.parse(el.dataset.items), true);
    else { el.style.whiteSpace = "nowrap"; if (!fitsWithin(el, 11)) { el.style.whiteSpace = ""; el.style.fontSize = "11pt"; el.style.letterSpacing = ""; } }
  });
  root.querySelectorAll<HTMLElement>(".key-ans").forEach((el) => fitSqueeze(el, 9, JSON.parse(el.dataset.items!)));
}
function fitSqueeze(el: HTMLElement, basePt: number, items: string[]) {
  el.textContent = items.join(", ");
  el.style.whiteSpace = "nowrap"; el.style.transform = ""; el.style.width = ""; el.style.right = "";
  if (fitsWithin(el, basePt)) return;
  const over = () => el.scrollWidth > el.clientWidth + 0.5;
  el.style.letterSpacing = "-0.02em";
  for (let pt = basePt - 1.25; pt >= 7; pt -= 0.25) { el.style.fontSize = pt + "pt"; if (!over()) return; }
  const box = el.clientWidth, full = el.scrollWidth;
  el.style.right = "auto"; el.style.width = full + "px";
  el.style.transformOrigin = "left bottom"; el.style.transform = `scaleX(${box / full})`;
}
function sizeBlanks(root: HTMLElement) {
  const q = [...root.querySelectorAll<HTMLElement>(".sheet:not(.key) .blank")];
  const k = [...root.querySelectorAll<HTMLElement>(".sheet.key .blank")];
  q.forEach((b, i) => {
    const a = b.querySelector<HTMLElement>(".ans")!;
    a.style.transform = "none";
    const w = a.getBoundingClientRect().width;
    a.style.transform = `scaleX(${STRETCH})`;
    const width = `${Math.max(w * STRETCH, 28)}px`;
    b.style.width = width;
    if (k[i]) k[i].style.width = width;
  });
}
