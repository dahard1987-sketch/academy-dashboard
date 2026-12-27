import { ONEHOUR, monthRange, type Handout, type Subj } from "./model";
import { isBB, splitParts, unitOf } from "./text";

export type TCol = { due: string; subj: Subj; label: string; unit: string | null; groupStart: boolean };
export type Tracker = { cols: TCol[]; groups: { due: string; span: number }[] };

/** 이번 달 안에 마감인 숙제를 마감일별 칸으로. 브라이트북은 따로 한 칸, 원아워는 칸을 만들지 않는다 */
export function buildTracker(h: Handout): Tracker {
  const { to } = monthRange(h.month);
  const cols: TCol[] = [];
  for (const w of h.homework) {
    if (w.due > to) continue;
    const parts = splitParts(w.text);
    const bb = parts.find(isBB);
    const rest = parts.filter((p) => !isBB(p) && p.replace(ONEHOUR, "").trim());
    if (rest.length) cols.push({ due: w.due, subj: w.subj, label: w.label, unit: w.unit, groupStart: false });
    if (bb) cols.push({ due: w.due, subj: w.subj, label: "BB", unit: unitOf(bb) ?? w.unit, groupStart: false });
  }
  cols.forEach((c, i) => { c.groupStart = i === 0 || cols[i - 1].due !== c.due; });
  const groups: Tracker["groups"] = [];
  for (const c of cols) {
    const g = groups[groups.length - 1];
    if (g && g.due === c.due) g.span++; else groups.push({ due: c.due, span: 1 });
  }
  return { cols, groups };
}
