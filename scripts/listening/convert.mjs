// 원본 한 회차를 포털 형식으로 바꾸고 검사한다. 파일은 쓰지 않는다
import fs from "node:fs";
import vm from "node:vm";
import { groupsOf, tokensOf } from "../../src/features/listening/model.ts";
import { cut, parse } from "./mp3.mjs";

const run = (src, expr) => vm.runInContext(`${src}\n;${expr}`, vm.createContext({ EXAM_CONTENT: {} }));
const straight = (s) => s.replace(/[\u2018\u2019\u201b]/g, "'").replace(/[\u201c\u201d\u201f]/g, '"');

export function read(dir, r, cues) {
  const src = r.files.map((f) => fs.readFileSync(`${dir}/${f}`, "utf8")).join("\n");
  const exam = r.files.length > 1 ? run(src, "({ lines: DICTATION, mp3: DICTATION_MP3 })") : run(src, "EXAM_CONTENT")[r.id];
  if (!exam) throw new Error(`원본에 ${r.id}가 없음`);
  return { ...exam, starts: exam.announcements ?? cues[r.id] };
}
export const readCues = (file) => run(fs.readFileSync(file, "utf8"), "EXAM_ANNOUNCEMENTS");

export function convert({ lines, mp3, starts }) {
  const bad = (q, why) => { throw new Error(`${q + 1}번: ${why}`); };
  const num = (t) => typeof t === "number" && Number.isFinite(t) && t >= 0;
  if (starts?.length !== lines.length) throw new Error("문항 수와 안내 시간 수가 다름");
  starts.forEach((t, q) => { if (!num(t) || (q && t <= starts[q - 1])) bad(q, "안내 시간 순서"); });
  const sound = parse(Buffer.from(mp3, "base64"));
  const total = (sound.frames.length * 1152 - sound.skip) / sound.hz;
  const files = [];
  const script = lines.map((turns, q) => {
    const end = starts[q + 1] ?? total, c = cut(sound, starts[q], starts[q + 1] ?? Infinity);
    const audio = `${String(q + 1).padStart(2, "0")}.mp3`, rel = (t) => Math.round((t - c.start) * 1000) / 1000;
    files.push([audio, c.data]);
    const used = new Set();
    let last = starts[q];
    return { audio, from: rel(starts[q]), to: q + 1 < lines.length ? rel(end) : null, turns: turns.map(([who, items]) => {
      let g = 0;
      if (typeof who !== "string" || !who.trim()) bad(q, "화자");
      return [who, items.map((x) => {
        if (typeof x === "string") return straight(x);
        const [word, from, to, group, first, answer] = x, text = straight(answer ?? word);
        if (!text.trim() || text !== text.trim()) bad(q, `단어 "${text}"`);
        if (group) {
          if (first !== (group !== g)) bad(q, `빈칸 ${group}의 시작 표시`);
          if (first && used.has(group)) bad(q, `빈칸 ${group}이 두 번`);
          if (!answer || word || /\s/.test(text) || text.length > 32) bad(q, `빈칸 답 "${text}"`);
          used.add(group);
        }
        g = group;
        if (from === null && to === null) return [text, null, null, group];
        if (!num(from) || !num(to) || from < last || to <= from || to > end + 0.001) bad(q, `"${text}"의 시간 ${from}, ${to}`);
        last = from;
        return [text, rel(from), rel(to), group];
      })];
    }) };
  });
  // 채점과 같은 함수로 센다
  const groups = groupsOf(tokensOf(script));
  if (!groups.size || groups.size > 200) throw new Error(`빈칸 구절 ${groups.size}개`);
  for (const [id, ts] of groups) if (ts.every((t) => t.from === null)) throw new Error(`${id} 구절이 녹음에 없음`);
  return { script, files, blanks: groups.size };
}
