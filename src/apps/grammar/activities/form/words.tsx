import clsx from "clsx";
import { SENTENCES } from "./data";

export type Role = "S" | "V" | "O" | "C" | "M";
/** 단어 하나. role이 빈 문자열이면 문장부호, group은 같은 성분 묶음 번호 */
export type Word = { text: string; role: Role | ""; group: number };

/** "[S The baby] [V smiled] [M happily]." → 단어와 성분 */
export function parse(tagged: string): Word[] {
  const words: Word[] = [];
  let group = 0;
  for (const m of tagged.matchAll(/\[([SVOCM])\s+([^[\]]+)\]|([^\s[\]]+)/g)) {
    if (m[1]) {
      group += 1;
      for (const w of m[2].trim().split(/\s+/)) {
        const [, text, tail] = /^(.*?)([.,!?;:]*)$/.exec(w)!;
        if (text) words.push({ text, role: m[1] as Role, group });
        if (tail) words.push({ text: tail, role: "", group: 0 });
      }
    } else words.push({ text: m[3], role: "", group: 0 });
  }
  return words;
}

/** 문항이 들고 다니는 문장(성분 표시)과 해석. 문장 표가 고쳐져도 풀던 문항은 처음 그대로다 */
export type Src = [tagged: string, ko: string];
export const srcOf = (s: number): Src => [SENTENCES[s][0], SENTENCES[s][1]];
const cache = new Map<string, Word[]>();
export const wordsOf = ([t]: Src) => { let w = cache.get(t); if (!w) { w = parse(t); cache.set(t, w); } return w; };

/** 단어 from..to(제외)에 [ ]를 친 문장 */
export function markOf(words: Word[], from = -1, to = -1) {
  return words.map((w, i) => `${i && w.role ? " " : ""}${i === from ? "[" : ""}${w.text}${i === to - 1 ? "]" : ""}`).join("");
}

export function formOf(words: Word[]) {
  const n = (r: Role) => new Set(words.filter((w) => w.role === r).map((w) => w.group)).size;
  const o = n("O");
  return o >= 2 ? "svoo" : o && n("C") ? "svoc" : o ? "svo" : n("C") ? "svc" : "sv";
}

export const ROLE_TONE: Record<Role, string> = {
  S: "bg-[#D4E3FF] text-[#2B56A8] dark:bg-[#1d2c4a] dark:text-[#9dbcff]",
  V: "bg-[#FFD9D3] text-[#B23B32] dark:bg-[#4a2220] dark:text-[#ff9f95]",
  O: "bg-[#FFE7C2] text-[#9A5E0C] dark:bg-[#4a3416] dark:text-[#ffc56b]",
  C: "bg-[#D2F1D9] text-[#21703D] dark:bg-[#1a3a24] dark:text-[#7fd99a]",
  M: "bg-[#EAE1F8] text-[#6A46A8] dark:bg-[#2e2443] dark:text-[#c3a6f2]",
};

/** 성분별로 칠한 문장(해설). roles를 주면 그 역할로 칠한다(칠하기 답 확인) */
export function PartsLine({ words, roles, wrong }: { words: Word[]; roles?: (Role | "")[]; wrong?: boolean[] }) {
  return (
    <span className="inline-flex flex-wrap items-baseline gap-y-1.5 leading-loose">
      {words.map((w, i) => {
        const r = roles ? roles[i] : w.role;
        const joins = i + 1 < words.length && words[i + 1].role && w.role && (roles ? roles[i + 1] === r : words[i + 1].group === w.group);
        return (
          <span key={i} className={clsx("px-1 py-0.5", r && ROLE_TONE[r], i && w.role ? "ml-0" : "", wrong?.[i] && "ring-2 ring-destructive",
            joins ? "rounded-l" : clsx("rounded", words[i + 1]?.role !== "" && "mr-1.5"))}>
            {w.text}{r && !joins && <sub className="ml-0.5 text-[10px] font-semibold opacity-70">{r}</sub>}
          </span>
        );
      })}
    </span>
  );
}
