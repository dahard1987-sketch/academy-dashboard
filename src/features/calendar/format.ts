// 일정 문구 표기 정리 (원본은 그대로, 화면에서만). 한국어 제목(title_ko)이 생기면 그것을 먼저 쓴다.
const FIX: [RegExp, string][] = [
  [/\bSeesion\b/gi, "Session"], [/\bconsulation\b/gi, "consultation"], [/\bperoid\b/gi, "period"],
  [/\benrollement\b/gi, "enrollment"], [/\bmaterils\b/gi, "materials"], [/\bforApril\b/g, "for April"],
  [/\bQuaterly\b/g, "Quarterly"], [/\bmyOn\b/g, "myON"], [/\bBOOKER\b/g, "BOOKR"],
];

/** 한 줄 정리: 공백 하나로, "KT :X" "FT:X" → "KT: X", "&" 양옆 공백, 전체 괄호 벗기기, 대문자 단어 정리 */
export function tidy(s: string) {
  let t = s.replace(/[ \t]+/g, " ").trim();
  for (const [re, to] of FIX) t = t.replace(re, to);
  t = t.replace(/\s*:\s*(?=\S)/g, ": ").replace(/(\d): (\d)/g, "$1:$2"); // 시각 10:30은 그대로
  t = t.replace(/\s*&\s*/g, " & ").replace(/\s*\/\s*/g, " / ").replace(/(\d) \/ (\d)/g, "$1/$2");
  t = t.replace(/\s*~\s*/g, "~").replace(/\s*,\s*/g, ", ").replace(/\s+\)/g, ")").replace(/\(\s+/g, "(");
  if (/^\(.*\)$/.test(t) && !t.slice(1, -1).includes("(")) t = t.slice(1, -1);
  t = t.replace(/\b(DUE|START|CHECK|BY)\b/g, (w) => w[0] + w.slice(1).toLowerCase());
  return t.replace(/^[-:]\s*/, "");
}

export type FocusLine = { text: string; sub: boolean };
/** 주간 집중업무 여러 줄 → 항목 목록. ":"로 시작하는 줄은 바로 위 항목의 하위 */
export function focusLines(s: string): FocusLine[] {
  return s.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => ({ text: tidy(l), sub: /^:/.test(l) })).filter((l) => l.text);
}

export const eventTitle = (e: { title: string; title_ko?: string | null }) => tidy(e.title_ko || e.title);
