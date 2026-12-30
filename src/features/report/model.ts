// 월간 리포트의 자료 모양(monthly_report 함수)과 판정 규칙
import { parseISO } from "@core";

export type Content = { stem: string; box?: string[]; lines?: string[]; opts?: string[]; cols?: number; passage?: string[]; notes?: string[] };
export type Item = { no: number; kind: string; topic: string | null; answer?: string | null; points: number; content?: Content | null };
export type PaperOut = { id: number; subject: string; max: number; entered: number; avg: number | null; item_list: Item[] };
export type WordTest = { id: number; date: string; range: string; max: number | null; pass: number | null; sentence_max: number | null; sentence_pass: number | null; avg: number | null; sentence_avg: number | null };
export type WordResult = { test_id: number; score: number | null; sentence_score: number | null; status: "taken" | "skipped" | "absent"; retest_result: string | null };
export type ExamOut = { paper_id: number; score: number; /** 답을 입력한 문항 번호. gains와 responses가 같은 순서 */ nos: number[]; gains: number[]; responses: (string | null)[] };
export type Completion = "done" | "partial" | "none";
export type Pupil = {
  id: string; name_ko: string; name_en: string | null;
  attendance: { days: { date: string; status: string; reason: string | null }[] };
  word: WordResult[]; exams: ExamOut[];
  homework: { course: string; due: string; completion: Completion | null }[];
  vocab_homework: { date: string; completion: Completion }[];
};
export type Report = {
  class: { id: string; name: string; teacher_name: string | null; honorific: "Mr." | "Ms." | null };
  from: string; to: string; sessions: string[]; word_tests: WordTest[]; papers: PaperOut[]; students: Pupil[];
  /** 학생과 학부모용 확정본: 본인 한 줄뿐이고 반평균이 없다 */
  own?: boolean;
};

export const examOf = (s: Pupil, p: PaperOut) => s.exams.find((e) => e.paper_id === p.id);
/** 문항에서 얻은 점수. 답을 아직 넣지 않은 문항은 null */
const gainOf = (e: ExamOut, i: Item) => { const n = e.nos.indexOf(i.no); return n < 0 ? null : e.gains[n]; };
const round = (n: number) => Math.round(n * 10) / 10;
const mean = (a: number[]) => (a.length ? round(a.reduce((x, y) => x + y, 0) / a.length) : null);
/** 반평균과의 차이: 반평균 80 (+6) */
export const versus = (score: number, avg: number | null) => {
  if (avg === null) return "";
  const d = round(score - avg);
  return `반평균 ${avg} (${d > 0 ? "+" : ""}${d})`;
};

export type Topic = { name: string; right: number; total: number; rate: number; classRate: number; weak: boolean };
/** 유형(topic의 | 앞)마다 정답률. 보완은 2개 이상 틀리고 70% 미만인 것 중 감점이 큰 순으로 두 개까지 */
export function topicsOf(paper: PaperOut, exam: ExamOut, all: Pupil[]): Topic[] {
  const names = [...new Set(paper.item_list.map((i) => i.topic?.split("|")[0].trim()).filter((t): t is string => !!t))];
  const peers = all.flatMap((s) => examOf(s, paper) ?? []);
  const rows = names.map((name) => {
    const at = paper.item_list.filter((i) => i.topic?.split("|")[0].trim() === name && gainOf(exam, i) !== null);
    const hit = (e: ExamOut) => at.filter((i) => gainOf(e, i) === i.points).length;
    const lost = at.reduce((a, i) => a + i.points - gainOf(exam, i)!, 0);
    return { name, right: hit(exam), total: at.length, rate: hit(exam) / at.length, classRate: peers.reduce((a, e) => a + hit(e), 0) / (at.length * peers.length), lost };
  }).filter((r) => r.total);
  const weak = rows.filter((r) => r.total - r.right >= 2 && r.rate < 0.7)
    .sort((a, b) => b.lost - a.lost || (a.rate - a.classRate) - (b.rate - b.classRate)).slice(0, 2);
  return rows.map(({ lost: _, ...r }) => ({ ...r, weak: weak.some((w) => w.name === r.name) }));
}

export type Wrong = { item: Item; response: string | null; partial: boolean; lost: number };
export const wrongOf = (paper: PaperOut, exam: ExamOut): Wrong[] =>
  paper.item_list.flatMap((item) => {
    const gain = gainOf(exam, item);
    return gain === null || gain === item.points ? [] : [{ item, response: exam.responses[exam.nos.indexOf(item.no)] ?? null, partial: gain > 0, lost: item.points - gain }];
  });

/** 단어시험 결과. 문장 기준이 있으면 단어와 문장을 둘 다 넘어야 통과. open은 통과 기록이 아직 없는 것(강조) */
export function wordOutcome(t: WordTest, r: WordResult | undefined, absent: boolean): { text: string; open: boolean } {
  const again = r?.retest_result === "pass";
  if (r?.status === "skipped") return { text: `숙제 미완료로 미응시${again ? ", 재시험 통과" : ""}`, open: !again };
  if (r?.status === "absent" || (absent && r?.score == null)) return { text: `결석${again ? ", 재시험 통과" : ""}`, open: false };
  if (r?.score == null) return { text: "", open: false };
  if (t.pass !== null && r.score >= t.pass && t.sentence_pass !== null && r.sentence_score === null && !again) return { text: "", open: false }; // 문장 점수를 아직 안 넣었다
  const short = r.sentence_score !== null && t.sentence_pass !== null && r.sentence_score < t.sentence_pass;
  if (t.pass !== null && r.score >= t.pass && !short) return { text: "통과", open: false };
  if (again) return { text: "재시험 통과", open: false };
  return t.pass === null ? { text: "", open: false } : { text: "탈락", open: true };
}

/** 단어시험이나 문장시험 평균과, 같은 시험들의 반평균. 만점이 다르면 백분율 */
export function wordMean(tests: WordTest[], s: Pupil, kind: "word" | "sentence") {
  const rows = tests.flatMap((t) => {
    const r = s.word.find((w) => w.test_id === t.id && w.status === "taken");
    const [score, max, avg] = kind === "word" ? [r?.score, t.max, t.avg] : [r?.sentence_score, t.sentence_max, t.sentence_avg];
    return score == null || !max ? [] : [{ score, max, avg }];
  });
  if (!rows.length) return null;
  const same = rows.every((r) => r.max === rows[0].max), k = (n: number, max: number) => (same ? n : (n / max) * 100);
  return { score: mean(rows.map((r) => k(r.score, r.max)))!, avg: rows.some((r) => r.avg === null) ? null : mean(rows.map((r) => k(r.avg!, r.max))), max: same ? rows[0].max : 100 };
}

const WORST = ["none", "partial", "done"];
export const DONE: Record<Completion, string> = { done: "O", partial: "△", none: "X" };
export type LogCell = { text: string; quiet?: boolean };
/** 수업일마다 숙제와 출결. 숙제 줄은 반에 기록이 있을 때만 두고, 기록이 없는 날은 한 것으로 본다 */
export function logOf(r: Report, s: Pupil) {
  const courses = [...new Set(r.students.flatMap((x) => x.homework.map((h) => h.course)))].sort();
  const vocab = r.students.some((x) => x.vocab_homework.length);
  const hw = [...courses.map((c) => ({ label: `${c} 숙제`, list: s.homework.filter((h) => h.course === c).map((h) => ({ date: h.due, completion: h.completion })) })),
    ...(vocab ? [{ label: "단어 숙제", list: s.vocab_homework }] : [])];
  const dates = [...new Set([...r.sessions, ...s.attendance.days.map((d) => d.date), ...hw.flatMap((h) => h.list.map((x) => x.date))])].sort();
  const attend = (d: string): LogCell | null => {
    const x = s.attendance.days.find((v) => v.date === d);
    if (!x) return null;
    const at = /\d{1,2}:\d{2}/.exec(x.reason ?? "")?.[0];
    if (x.status === "absent") return { text: "결석" };
    return { text: [{ late: "지각", early_leave: "조퇴" }[x.status] ?? "출석", at].filter(Boolean).join(" "), quiet: x.status === "present" };
  };
  const homework = (list: { date: string; completion: Completion | null }[], d: string): LogCell => {
    const c = list.filter((x) => x.date === d).flatMap((x) => x.completion ?? []).sort((p, q) => WORST.indexOf(p) - WORST.indexOf(q))[0];
    return { text: DONE[c ?? "done"] };
  };
  return { dates, rows: [...hw.map((h) => ({ label: h.label, cells: dates.map((d) => homework(h.list, d)) })), { label: "출결", cells: dates.map(attend) }] };
}

/** 배점이 모두 같으면 번호 옆에 적지 않는다 */
export const samePoints = (items: Item[]) => items.every((i) => i.points === items[0].points);
export const circled = (v: string) => v.replace(/[1-5]/g, (d) => "①②③④⑤"[Number(d) - 1]);
export const monthOfRange = (from: string, to: string) => {
  const d = parseISO(from), t = to.slice(0, 7) === from.slice(0, 7) ? "" : `-${parseISO(to).getMonth() + 1}월`;
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월${t}`;
};

export type Month = { classId: string; month: string };
/** 자료가 있는 반과 달을 한 번씩, 최근 달부터 */
export const monthsOf = (rows: { class_id: string; date: string }[]): Month[] =>
  [...new Set(rows.map((r) => `${r.date.slice(0, 7)}|${r.class_id}`))].map((k) => { const [month, classId] = k.split("|"); return { month, classId }; })
    .sort((a, b) => b.month.localeCompare(a.month) || a.classId.localeCompare(b.classId));
