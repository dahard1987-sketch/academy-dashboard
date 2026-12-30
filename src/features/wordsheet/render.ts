// 시험지 그리기와 A4 맞춤 (voca-test에서 옮김, 특집 모양은 뺌). 문제지와 정답지는 같은 마크업, 정답지만 .key
import { hideWord, quizSentence } from "@core";
import { sheetSize, splitNotes, withoutNotes, type Seg, type Sheet } from "./engine";

const WEEK = "일월화수목금토";
const STRETCH = 2.2;
/** 빈칸 폭(px)은 몇 단계로만: 글자 수가 드러나지 않게 */
const BLANK = [130, 200, 280];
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
  const total = sheetSize(s), irr = s.irregular ?? [];
  // 교재 번호는 정답지에만: 문제지에 있으면 책에서 답을 찾는 길이 된다
  const src = (n: string) => (isKey ? `<span class="src">${esc(n)}</span>` : "");
  const uniq = (arr: string[]) => [...new Set(arr)];
  const words = s.words.map((q0, i) => {
    const q = q0.k === "m" ? { ...q0, a: uniq(q0.a) } : { ...q0, shown: uniq(q0.shown.map((t) => hideWord(t, q0.w))) };
    const prompt = q.k === "m" ? `<div class="prompt en">${esc(q.w)}</div>`
      : `<div class="prompt ko" data-items="${esc(JSON.stringify(q.shown))}">${esc(q.shown.join(", "))}</div>`;
    const ansItems = q.k === "m" ? q.a : [q.w];
    return `<div class="word"><span class="num">${i + 1}</span>${prompt}<div class="write">${isKey ? `<span class="key-ans" data-items="${esc(JSON.stringify(ansItems))}">${esc(ansItems.join(", "))}</span>` : ""}</div>${src(q.n || "")}</div>`;
  }).join("");
  const exs = s.examples.map(quizSentence).map((q, i) => `<div class="ex"><span class="num">${s.words.length + irr.length + i + 1}</span><div>
      <div class="ex-en">${sentenceHtml(q.en)}</div><div class="ex-ko"><span>${koHtml(q.ko)}</span>${src(q.n || "")}</div></div></div>`).join("");
  const cell = (forms: string[]) => `<div class="write">${isKey ? `<span class="key-ans" data-items="${esc(JSON.stringify([forms.join(" / ")]))}">${esc(forms.join(" / "))}</span>` : forms.length > 1 ? `<span class="or">/</span>` : ""}</div>`;
  const irrSection = irr.length ? `<section><h3 class="sec-title">B. 불규칙동사</h3>
      <div class="verbs" style="grid-template-rows:repeat(${Math.ceil(irr.length / 2)},auto)">${irr.map((v, i) => `<div class="verb"><span class="num">${s.words.length + i + 1}</span><div class="prompt en">${esc(v.w).replace(/\((.*)\)/, "<small>$1</small>")}</div>${cell(v.p)}${cell(v.pp)}${src(v.n)}</div>`).join("")}</div></section>` : "";
  const exSection = s.examples.length
    ? `<section><h3 class="sec-title">${irr.length ? "C" : "B"}. 예문</h3><div class="examples">${exs}</div></section>` : "";
  return `<article class="sheet${isKey ? " key" : ""}">
    <header class="sheet-head">
      <div class="head-left"><img class="sheet-logo" src="${logo}" alt="M-Pick"><div><p class="book">${esc(s.book ?? "")}</p><h2>단어 시험${isKey ? ' <span class="key-mark">정답</span>' : ""}<small>${dateLabel(s.exam.date)} ${dayRange(s.exam)}</small></h2></div></div>
      <div class="sheet-meta">
        <div class="fill-ins"><span>${esc(s.className ?? "")} /</span><span class="slot">이름 <i></i></span><span class="slot">점수 <i class="score"></i>/${total}</span></div>
        <div class="sheet-code">시험지 코드 <b>${esc(s.code)}</b></div>
      </div>
    </header>
    <section><h3 class="sec-title">A. 단어</h3><div class="words"${irr.length ? ` style="grid-template-rows:repeat(${Math.ceil(s.words.length / 2)},auto)"` : ""}>${words}</div></section>
    ${irrSection}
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

/** 인쇄할 때만 문제지를 n장으로 늘린다(정답지는 그대로 한 장). 단추로 인쇄하든 Ctrl+P든 같다 */
export function printCopies(root: HTMLElement, n: number) {
  const drop = () => root.querySelectorAll("[data-copy]").forEach((x) => x.remove());
  const add = () => {
    drop();
    const q = root.querySelector<HTMLElement>(".sheet:not(.key)");
    for (let i = 1; q && i < n; i++) { const c = q.cloneNode(true) as HTMLElement; c.dataset.copy = ""; q.after(c); }
  };
  window.addEventListener("beforeprint", add);
  window.addEventListener("afterprint", drop);
  return () => { window.removeEventListener("beforeprint", add); window.removeEventListener("afterprint", drop); drop(); };
}

function layout(root: HTMLElement) {
  const sheets = [...root.querySelectorAll<HTMLElement>(".sheet")];
  const A4 = 291 * 96 / 25.4;
  // 단어 줄 높이, 예문 줄 간격, 예문 위아래 여백(mm), 구역 사이(mm)
  const steps: [number, number, number, number][] = [[6.8, 1.75, 1.2, 4], [6.6, 1.65, 1.2, 4], [6.4, 1.55, 1.2, 4], [6.2, 1.45, 1.2, 4], [6.0, 1.35, 1.2, 4], [6.0, 1.35, 0.9, 3], [6.0, 1.3, 0.7, 2.5]];
  fitTexts(root);
  for (const [row, lh, pad, gap] of steps) {
    sheets.forEach((el) => { el.style.setProperty("--row", row + "mm"); el.style.setProperty("--exlh", String(lh)); el.style.setProperty("--expad", pad + "mm"); el.style.setProperty("--gap", gap + "mm"); el.style.minHeight = "0"; });
    sizeBlanks(root);
    const tallest = Math.max(...sheets.map((el) => el.getBoundingClientRect().height));
    if (tallest <= A4 + 0.5) break;
  }
  sheets.forEach((el) => (el.style.minHeight = ""));
}

function fitsWithin(el: HTMLElement, basePt: number) {
  const over = () => el.scrollWidth > el.clientWidth + 0.5;
  el.style.fontSize = basePt + "pt"; el.style.letterSpacing = "";
  if (!over()) return true;
  for (const ls of [-0.01, -0.02]) { el.style.letterSpacing = ls + "em"; if (!over()) return true; }
  for (let pt = basePt - 0.25; pt >= basePt - 1; pt -= 0.25) { el.style.fontSize = pt + "pt"; if (!over()) return true; }
  return false;
}
/** 철자 쓰기 문제의 뜻: 설명 괄호는 작게, 넘치면 빼고, 그래도 넘치면 글자를 줄인다 */
function fitPrompt(el: HTMLElement, basePt: number, items: string[]) {
  el.style.whiteSpace = "nowrap";
  el.innerHTML = items.map((t) => splitNotes(t).map(([note, s]) => (note ? `<small>${esc(s)}</small>` : esc(s))).join("")).join(", ");
  el.style.fontSize = basePt + "pt"; el.style.letterSpacing = "";
  if (el.scrollWidth <= el.clientWidth + 0.5) return;
  el.textContent = [...new Set(items.map(withoutNotes))].join(", ");
  shrink(el, basePt);
}
/** 두 줄로 넘기지 않고 6.5pt까지 줄인다 */
function shrink(el: HTMLElement, basePt: number) {
  for (let pt = basePt; pt >= 6.5; pt -= 1) if (fitsWithin(el, pt)) return;
}
function fitTexts(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>(".prompt").forEach((el) => {
    if (el.dataset.items) fitPrompt(el, 9.8, JSON.parse(el.dataset.items));
    else { el.style.whiteSpace = "nowrap"; shrink(el, 11); }
  });
  root.querySelectorAll<HTMLElement>(".key-ans").forEach((el) => fitAnswer(el, JSON.parse(el.dataset.items!)));
}
/** 정답: 설명 괄호는 빼고 뜻 셋까지. 넘치면 뒤의 뜻부터 뺀다. 글자를 옆으로 누르지 않는다 */
function fitAnswer(el: HTMLElement, all: string[]) {
  const items = [...new Set(all.map(withoutNotes))].slice(0, 3);
  el.style.whiteSpace = "nowrap";
  for (let n = items.length; n >= 1; n--) {
    el.textContent = items.slice(0, n).join(", ");
    if (fitsWithin(el, 9)) return;
  }
  fitsWithin(el, 8);
}
function sizeBlanks(root: HTMLElement) {
  const q = [...root.querySelectorAll<HTMLElement>(".sheet:not(.key) .blank")];
  const k = [...root.querySelectorAll<HTMLElement>(".sheet.key .blank")];
  q.forEach((b, i) => {
    const a = b.querySelector<HTMLElement>(".ans")!;
    a.style.transform = "none";
    const w = a.getBoundingClientRect().width;
    a.style.transform = `scaleX(${STRETCH})`;
    const width = `${BLANK.find((x) => w * STRETCH <= x) ?? w * STRETCH}px`;
    b.style.width = width;
    if (k[i]) k[i].style.width = width;
  });
}
