import { ONEHOUR, type Subj } from "./model";

export function subjectOf(text: string): Subj {
  const t = text.toLowerCase();
  if (/grammar|문법|tapa|클리어/.test(t)) return "g";
  if (/writ|라이팅/.test(t)) return "w";
  if (/listen|듣기/.test(t)) return "l";
  if (/voca|단어/.test(t)) return "v";
  if (/read|독해|wonders|bite|expert|nonfiction|insight|리딩/.test(t)) return "r";
  return "x";
}

/* ───────── 문구 다듬기 (표시용 — DB 값은 그대로 둔다) ───────── */
const PAGES_RE = /\b(?:pp?\.?|pages?)\s*(\d+)\s*[~–-]\s*(?:pp?\.?\s*)?(\d+)/i;

/** "P.6-11", "P.7~P.17", "pages 1~2" → "pp. 6-11" */
export function tidyPages(s: string): string {
  return s
    .replace(new RegExp(PAGES_RE.source, "gi"), "pp. $1-$2")
    .replace(/\b[Pp]\.\s*(\d+)\b/g, "p. $1")
    .replace(/(\d+)\s*~\s*(\d+)/g, "$1-$2");
}

export const isEventText = (t: string) => /event|christmas|market|halloween|행사|no class|휴강/i.test(t);

/** 진도 → 제목 + 회색 보조(쪽수) */
export function lessonText(progress: string): { title: string; sub: string | null } {
  const lines = progress.split(/\n/).map((l) => l.replace(/\s+/g, " ").trim()).filter((l) => l && !/단원\s*범위/.test(l));
  let p = lines.join("\n");
  // 쪽수가 하나면 회색 보조로 빼고, 여러 개면 제자리에 둔다
  const all = p.match(new RegExp(PAGES_RE.source, "gi")) ?? [];
  // 끝에 붙은 쪽수 하나(뒤따르는 ", 86-87" 포함)만 회색 보조로 뺀다. 괄호 안·여러 개면 제자리
  const END_RE = new RegExp(`\\s*${PAGES_RE.source}((?:\\s*,\\s*\\d+\\s*[~–-]\\s*\\d+)*)\\s*$`, "i");
  const pg = all.length === 1 ? p.match(END_RE) : null;
  const sub = pg ? `pp. ${pg[1]}-${pg[2]}${pg[3].replace(/\s*,\s*/g, ", ").replace(/\s*[~–-]\s*/g, "-")}` : null;
  if (pg) p = p.slice(0, pg.index);
  else p = tidyPages(p);
  // 위치(챕터·유닛·레슨·쪽수)만 남긴다: 따옴표 제목·단원 제목·교재명 접두어는 지운다
  let title = p.replace(/[\u201c"][^\u201d"\n]*[\u201d"]/g, " ").replace(/[\u201c\u201d"]/g, "")
    .replace(/^(grammar|writing|listening|reading)\b\s*:?\s*(?=\S)(?!star\b)/i, "")
    .replace(/\b\d{2,3}-\d\b\s*:?/g, "")
    .replace(/\s*\bFocus\s*\d+(?:\s*[-~–]\s*\d+)?/gi, "")
    .replace(/\bchapter\s*0*(\d+)/gi, "Ch. $1").replace(/\bCh\.\s*0*(\d+)/g, "Ch. $1")
    .replace(/\b(units?)\s*0*(\d+)\s*(?:~|&|–|-)\s*0*(\d+)/gi, (_, u: string, a: string, b: string) => `${u[0].toUpperCase()}${u.slice(1).toLowerCase()} ${a}-${b}`)
    .replace(/\bunit\.?\s*0*(\d+)(?!-)/gi, "Unit $1")
    .replace(/\s*[-–]?\s*\(?\s*1st\s*class\s*\)?/gi, " (1/2)")
    .replace(/\s*[-–]?\s*\(?\s*2nd\s*class\s*\)?/gi, " (2/2)")
    .replace(/(\d+)\s*[~–]\s*(\d+)/g, "$1-$2")
    .replace(/\b([A-Za-z]{1,6}\.?\s?)0+(\d)/g, "$1$2")
    .replace(/(\d)-0+(\d)/g, "$1-$2")
    // "Read It! : Unit 1" → "Unit 1"
    .replace(/^[^:\n]*?:\s*(?=(?:Units?|Ch\.|U\d))/i, "")
    .replace(/^(?:read it!|[A-Z][\w!]*(?:\s+[A-Z\d][\w!]*)*)\s+(?=Units? \d)/, "")
    // "Ch. 1 진행시제 Unit 1-2" → "Ch. 1 Unit 1-2"
    .replace(/(Ch\. \d+)\s+[가-힣][가-힣·\s]*?(?=\s+Unit|\s*\(|\s*$)/g, "$1")
    // "Unit 1 All about Me" / "Unit 2. Must Try" → "Unit 1"
    .replace(/((?:Units?|Module) \d+(?:-\d+)?)[.,:]?\s+(?!Review\b|Test\b|R\d|\(|&|\+|pp?\.|\/)[A-Za-z][^()\n]*$/i, "$1");
  title = title.split("\n").map((l) => l.replace(/\s*,(\s*,)+/g, ",").replace(/\s+:\s+/g, " ").replace(/[\s,·:]+$/, "").replace(/\s{2,}/g, " ").trim()).filter(Boolean).join("\n");
  // 교재명만 남았으면(예: "Bricks Listening Beginner + Review") 지운다
  const bare = title.replace(/\s*\+\s*Review$/i, "");
  if (sub && /^[A-Z][\w!]*(?:\s+[A-Z\d][\w!]*)*$/.test(bare) && !/\b(Units?|Ch|Module|Review|Part|Assessment|Test|Star)\b/.test(bare)) {
    title = /Review$/i.test(title) ? "Review" : "";
  }
  if (!title && sub) return { title: sub, sub: null };
  return { title: title || progress.trim(), sub };
}

/** 숙제 문구 정리. 원아워는 로고 자리 표시로 바꾼다 */
export function tidyHomework(raw: string | null): string | null {
  if (!raw) return null;
  let t = raw.replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();
  if (!t || /^(없음|none|-)$/i.test(t)) return null;
  t = tidyPages(t)
    .replace(/\s*선생님이\s*말해오는\s*페이지까지\s*풀기/g, " (선생님이 지정한 페이지)")
    .replace(/선생님이\s*추가로\s*내준\s*숙제(?:\s*있으면\s*하기)?/g, "지정 숙제")
    .replace(/\s*있으면\s*하기/g, "")
    .replace(/원아워|\b1\s*hour\b/gi, ONEHOUR);
  return shortHomework(t);
}

/** 숙제를 한 줄에 들어가게 줄인다: Workbook→WB, Bright Book→BB, Unit 5→U5, R03-04→R3-4 */
export function shortHomework(t: string): string {
  return t
    .replace(/\b(?:work\s*book|wb)\b\.?\s*:?\s*/gi, "WB ")
    .replace(/워크북\s*:?\s*/g, "WB ")
    .replace(/\bbright\s*book\b\s*:?\s*|브라이트\s*북\s*:?\s*/gi, "BB ")
    .replace(/\bpractice\s*book\b\s*:?\s*/gi, "PB ")
    .replace(/\bstudent\s*book\b\s*:?\s*/gi, "SB ")
    .replace(/\bu(?:nits?|int)\.?\s*(\d+(?:\s*[-~]\s*\d+)?)\.?/gi, (_, n: string) => `U${n.replace(/\s|~/g, (c) => (c === "~" ? "-" : ""))}`)
    .replace(/\bWB (\d+)\.?(?=\s)/g, "WB U$1")
    .replace(/\bU(\d+)\s*&\s*(\d+)\b/g, "U$1-$2")
    .replace(/\bR\s*0*(\d+)(?:\s*-\s*0*(\d+))?/g, (_, a: string, b?: string) => (b ? `R${a}-${b}` : `R${a}`))
    .replace(/\bpages?\s+/gi, "p. ")
    .replace(/\s*\(선생님이 지정한 페이지\)/g, " (지정 페이지)")
    .replace(/소리 내어 읽고 부모님 사인/g, "읽고 부모님 사인")
    .replace(/듣기\s*실전\s*모의고사/g, "모의고사")
    .replace(/\bFinal (Draft|Writing)\b/g, "Final $1")
    .replace(/\s*,\s*/g, ", ")
    .replace(/\s+\/\s*|\s*\/\s+/g, " / ")
    .replace(/ {2,}/g, " ")
    .trim();
}

/** 쉼표·슬래시로 나누되 괄호 안은 건드리지 않는다 */
export function splitParts(t: string): string[] {
  const out: string[] = []; let depth = 0, cur = "";
  for (const ch of t) {
    if (ch === "(") depth++;
    if (ch === ")") depth = Math.max(0, depth - 1);
    if (depth === 0 && (ch === "," || ch === "/" || ch === "\n")) { out.push(cur.trim()); cur = ""; } else cur += ch;
  }
  out.push(cur.trim());
  return out.filter(Boolean);
}
export const isBB = (s: string) => /브라이트\s*북|bright\s*book|\bBB\b/i.test(s);
export const unitOf = (s: string) => {
  const m = s.match(/\b(?:units?|U)\s*(\d+(?:\s*-\s*\d+)?)/i);
  return m ? `U${m[1].replace(/\s/g, "")}` : null;
};

/* ───────── 유인물 ───────── */
/** 단어시험 범위 → [{교재, 범위}] — 칸 안에서 줄바꿈 없이 짧게 */
export function testParts(raw: string): { label: string | null; range: string }[] {
  const r = raw.replace(/\([^)]*\)?/g, " ").replace(/\*/g, "").replace(/\s+/g, " ").trim();
  const parts = r.split(/\s*\/\s*/).filter(Boolean).map((p) => {
    const idx = p.search(/:|\b(?:pages?|pp?\.)\s*:?\s*\d|\bday\s*\d/i);
    let label: string | null = idx > 0 ? p.slice(0, idx).replace(/[\s:]+$/, "") : null;
    let rest = (idx >= 0 ? p.slice(idx) : p).replace(/^:\s*/, "");
    if (label) label = label.replace(/vocab(?:ulary|\.)?\s*book/i, "Voca").replace(/vocabulary/i, "Voca").replace(/\s{2,}/g, " ").trim() || null;
    rest = rest.replace(/\bpages?\s*:?\s*/gi, "p. ").replace(/\s*\band\s*(?:p\.\s*)?/gi, ", ");
    rest = tidyPages(rest).replace(/^p\. (\d+),/, "pp. $1,").replace(/\bday\s*(\d+)\s*[&,~-]\s*(\d+)/i, "Day $1&$2");
    if (rest.length > 14) {
      const m = rest.match(/pp?\. [\d,\- ]+\d/);
      rest = m ? m[0] : `${rest.slice(0, 13)}…`;
    }
    const day = rest.match(/^Day (\d+&\d+)$/);
    if (day && !label) return { label: "Day", range: day[1] };
    return { label, range: rest.trim() };
  });
  return parts.length ? parts : [{ label: null, range: "단어시험" }];
}
