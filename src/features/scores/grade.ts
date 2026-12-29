import type { Tables } from "@core";

export type ExamItem = Tables<"exam_items">;
export type Mark = "right" | "partial" | "wrong";
/** 저장된 답 하나. 없으면 아직 입력 전 */
export type Answer = { response: string | null; mark: Mark | null; points: number | null };

/** 문항 하나의 판정. 객관식은 정답과 견주고, 서술형은 강사가 정한 대로 */
export const markOf = (i: ExamItem, a?: Answer): Mark | null => (!a ? null : i.kind === "choice" ? (a.response === i.answer ? "right" : "wrong") : a.mark);

/**
 * 한 과목의 결과. 화면과 성적표가 함께 쓰는 하나뿐인 채점 규칙.
 * score는 지금까지 정해진 점수, left는 입력 전 문항 수, open은 부분 점수를 아직 안 정한 문항
 */
export type Score = { score: number; max: number; left: number; entered: number; wrong: number[]; partial: number[]; open: number[] };
export function scoreOf(items: ExamItem[], answer: (no: number) => Answer | undefined): Score {
  const r: Score = { score: 0, max: 0, left: 0, entered: 0, wrong: [], partial: [], open: [] };
  for (const i of items) {
    const a = answer(i.no), m = markOf(i, a);
    r.max += i.points;
    if (!m) { r.left++; continue; }
    r.entered++;
    if (m === "right") r.score += i.points;
    else if (m === "wrong") r.wrong.push(i.no);
    else { r.partial.push(i.no); if (a!.points == null) r.open.push(i.no); else r.score += a!.points; }
  }
  return r;
}
export const isFinal = (s: Score) => !s.left && !s.open.length;
export const circled = (n: string | null) => (n ? "①②③④⑤"[Number(n) - 1] ?? n : "-");
