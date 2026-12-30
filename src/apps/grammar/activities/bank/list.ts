import type { Config } from "../../types";

/** 푸는 방법. 고르기와 OX는 한 번에 섞어서, 나머지는 하나씩 차례로 푼다 */
export type How = "pick" | "ox" | "fix" | "write" | "order";
/** 세부 포인트. n은 난이도별 문장 수, cut은 그 가운데 배열 카드로 나눌 수 있는 수(둘 다 문장 은행과 같아야 한다: scripts/test/grammar.test.mjs) */
type Point = { key: string; name: string; n: [number, number, number]; cut?: [number, number, number] };
export type Topic = { key: string; name: string; group: string; how: How[]; points: Point[] };

/** 문법 주제. 문장은 같은 이름의 파일. 교재는 presets로만 가리킨다 */
export const TOPICS: Topic[] = [
  { key: "form", name: "문형", group: "문형과 성분", how: ["pick", "write", "order"], points: [
    { key: "f1", name: "1문형", n: [9, 8, 7], cut: [7, 7, 7] },
    { key: "f2a", name: "2문형 형용사", n: [9, 8, 9], cut: [7, 7, 7] },
    { key: "f2n", name: "2문형 명사", n: [7, 7, 7], cut: [7, 7, 7] },
    { key: "f3n", name: "3문형 명사", n: [7, 7, 7], cut: [7, 7, 7] },
    { key: "f3p", name: "3문형 전치사", n: [8, 7, 7], cut: [7, 7, 7] },
    { key: "f4", name: "4문형", n: [15, 15, 15], cut: [14, 14, 14] },
    { key: "f5n", name: "5문형 명사와 형용사", n: [8, 10, 9], cut: [7, 7, 7] },
    { key: "f5t", name: "5문형 to부정사", n: [8, 8, 8], cut: [7, 7, 7] },
    { key: "f5v", name: "5문형 원형과 분사", n: [7, 8, 8], cut: [7, 7, 7] },
    { key: "main", name: "본동사", n: [1, 1, 2] },
  ] },
  { key: "prepob", name: "A 전치사 B", group: "문형과 성분", how: ["pick", "write", "order"], points: [
    { key: "as", name: "as", n: [1, 2, 1], cut: [1, 2, 1] },
    { key: "for", name: "for", n: [2, 2, 0], cut: [2, 2, 0] },
    { key: "into", name: "into", n: [2, 1, 1], cut: [2, 1, 1] },
    { key: "to", name: "to", n: [3, 1, 1], cut: [3, 1, 1] },
    { key: "from", name: "from", n: [3, 3, 3], cut: [3, 3, 3] },
    { key: "with", name: "with", n: [1, 4, 3], cut: [1, 4, 3] },
    { key: "of", name: "of", n: [2, 1, 5], cut: [2, 1, 5] },
  ] },
  { key: "agree", name: "수 일치", group: "동사", how: ["pick", "ox", "fix"], points: [
    { key: "q", name: "수량 표현", n: [5, 4, 3] },
    { key: "noun", name: "명사", n: [2, 1, 0] },
    { key: "clause", name: "구와 절", n: [1, 1, 2] },
    { key: "long", name: "긴 주어", n: [0, 2, 2] },
    { key: "pair", name: "상관접속사", n: [1, 1, 2] },
  ] },
  { key: "voice", name: "능동과 수동", group: "동사", how: ["pick", "ox", "fix"], points: [
    { key: "v", name: "능동과 수동", n: [9, 1, 4] },
    { key: "prog", name: "진행과 완료", n: [0, 2, 3] },
    { key: "prep", name: "구동사와 전치사", n: [0, 4, 1] },
    { key: "five", name: "5문형 수동", n: [0, 2, 1] },
  ] },
  { key: "modal", name: "조동사와 가정법", group: "동사", how: ["pick", "ox", "fix"], points: [
    { key: "aux", name: "조동사", n: [5, 2, 1] },
    { key: "have", name: "조동사 have p.p.", n: [0, 2, 2] },
    { key: "now", name: "가정법 과거", n: [4, 2, 0] },
    { key: "past", name: "가정법 과거완료", n: [0, 3, 4] },
    { key: "ask", name: "제안과 요구", n: [0, 0, 2] },
  ] },
  { key: "verbal", name: "준동사", group: "준동사", how: ["pick", "ox", "fix"], points: [
    { key: "to", name: "to부정사 목적어", n: [11, 6, 8], cut: [8, 6, 7] },
    { key: "ger", name: "동명사 목적어", n: [8, 9, 7], cut: [6, 8, 7] },
    { key: "both", name: "둘 다 목적어", n: [7, 8, 9], cut: [7, 7, 7] },
    { key: "use", name: "표현과 용법", n: [1, 5, 1] },
    { key: "part", name: "분사", n: [4, 1, 3] },
    { key: "pcl", name: "분사구문", n: [0, 1, 2] },
    { key: "subj", name: "의미상 주어", n: [5, 4, 3] },
    { key: "with", name: "with 분사", n: [3, 2, 3] },
    { key: "perf", name: "시제와 태", n: [0, 3, 3] },
  ] },
  { key: "relative", name: "관계사", group: "연결", how: ["pick", "ox", "fix"], points: [
    { key: "pro", name: "관계대명사", n: [5, 2, 4] },
    { key: "adv", name: "관계부사", n: [3, 2, 3] },
    { key: "whose", name: "소유격", n: [1, 2, 0] },
    { key: "what", name: "what", n: [1, 2, 0] },
    { key: "comma", name: "계속적 용법", n: [1, 2, 5] },
    { key: "prep", name: "전치사와 관계사", n: [1, 3, 1] },
    { key: "ever", name: "복합관계사", n: [6, 3, 4] },
    { key: "ins", name: "삽입절", n: [0, 2, 1] },
  ] },
  { key: "conj", name: "접속사와 전치사", group: "연결", how: ["pick", "ox", "fix"], points: [
    { key: "link", name: "접속사와 전치사", n: [4, 4, 5] },
    { key: "pair", name: "등위와 상관접속사", n: [3, 3, 0] },
    { key: "that", name: "that과 whether", n: [1, 0, 2] },
    { key: "so", name: "so와 such", n: [1, 2, 2] },
    { key: "clause", name: "that절", n: [7, 7, 7], cut: [7, 7, 7] },
  ] },
  { key: "order", name: "병렬, 도치, 강조", group: "연결", how: ["pick", "ox", "fix"], points: [
    { key: "para", name: "병렬", n: [2, 3, 2] },
    { key: "inv", name: "도치", n: [4, 2, 4] },
    { key: "omit", name: "생략과 대동사", n: [1, 1, 2] },
    { key: "emph", name: "강조와 동격", n: [2, 3, 1] },
  ] },
  { key: "pronoun", name: "대명사", group: "명사와 수식어", how: ["pick", "ox", "fix"], points: [
    { key: "self", name: "재귀대명사", n: [2, 1, 3] },
    { key: "other", name: "one, another, other", n: [5, 3, 2] },
    { key: "own", name: "인칭과 소유격", n: [2, 3, 2] },
    { key: "those", name: "that과 those", n: [0, 2, 2] },
  ] },
  { key: "compare", name: "형용사, 부사, 비교", group: "명사와 수식어", how: ["pick", "ox", "fix"], points: [
    { key: "adj", name: "형용사와 부사", n: [3, 3, 2] },
    { key: "twin", name: "헷갈리는 부사", n: [1, 2, 1] },
    { key: "more", name: "원급과 비교급", n: [3, 3, 4] },
    { key: "most", name: "최상급", n: [2, 1, 2] },
  ] },
];

type Preset = { book: string; name: string; topic: string; points?: string[] };
const P = (book: string, name: string, topic: string, ...points: string[]): Preset => ({ book, name, topic, ...(points.length && { points }) });
/** 교재 단원을 고르면 채워지는 설정. 활동은 주제 그대로 */
const PRESETS: Preset[] = [
  P("쇼츠", "1. 문장 성분", "form", "f1", "f2a", "f3p", "f4", "f5n", "f5t", "f5v", "main"),
  P("쇼츠", "2. 수 일치", "agree"), P("쇼츠", "3. 능동과 수동", "voice"), P("쇼츠", "4. 조동사와 가정법", "modal"),
  P("쇼츠", "5. 준동사", "verbal", "to", "ger", "both", "use", "part", "pcl"), P("쇼츠", "6. 의미상 주어와 시제", "verbal", "subj", "with", "perf"),
  P("쇼츠", "7. 관계대명사와 관계부사", "relative", "pro", "adv", "whose", "what", "comma", "prep"), P("쇼츠", "8. 관계사 심화", "relative", "comma", "prep", "ever", "ins"),
  P("쇼츠", "9. 접속사와 전치사", "conj", "link", "pair", "that", "so"), P("쇼츠", "10. 대명사", "pronoun"), P("쇼츠", "11. 형용사, 부사, 비교", "compare"), P("쇼츠", "12. 병렬, 도치, 강조", "order"),
  P("RANK", "1. 1문형", "form", "f1"), P("RANK", "2. 2문형 형용사", "form", "f2a"), P("RANK", "3. 2문형 명사", "form", "f2n"), P("RANK", "4. 3문형 명사", "form", "f3n"), P("RANK", "5. 3문형 전치사", "form", "f3p"),
  P("RANK", "6, 7. to부정사와 동명사", "verbal", "to", "ger"), P("RANK", "8. to부정사와 동명사 둘 다", "verbal", "both"), P("RANK", "9, 10. A 전치사 B", "prepob"), P("RANK", "11. that절", "conj", "clause"),
  P("RANK", "12, 13. 4문형", "form", "f4"), P("RANK", "14. 5문형 명사와 형용사", "form", "f5n"), P("RANK", "15. 5문형 to부정사", "form", "f5t"), P("RANK", "16. 5문형 원형과 분사", "form", "f5v"),
];

const LEVELS = ["1", "2", "3"], HOWS: Record<How, string> = { pick: "고르기", ox: "OX", fix: "고쳐 쓰기", write: "빈칸 쓰기", order: "배열" };
export type BankParams = { points: string[]; levels: string[]; how: How[] };
const some = (v: unknown, all: string[]) => { const got = Array.isArray(v) ? all.filter((x) => v.includes(x)) : []; return got.length ? got : all; };
/** 저장된 설정을 읽는다. 비었거나 모르는 값이면 전체(방법은 주제의 기본) */
export const readParams = (t: Topic, params: Config["params"]): BankParams => ({
  points: some(params?.points, t.points.map((p) => p.key)), levels: some(params?.levels, LEVELS),
  how: Array.isArray(params?.how) && params.how.some((h) => h in HOWS) ? (Object.keys(HOWS) as How[]).filter((h) => (params.how as string[]).includes(h)) : t.how,
});
/** 차례로 푸는 단계 */
export const stepsOf = (how: How[]): How[][] => [how.filter((h) => h === "pick" || h === "ox"), ...how.filter((h) => h !== "pick" && h !== "ox").map((h) => [h])].filter((s) => s.length);
/** 그 설정으로 낼 수 있는 문항 수 */
export function bankSize(t: Topic, params: Config["params"]) {
  const p = readParams(t, params), of = (key: "n" | "cut") => t.points.filter((x) => p.points.includes(x.key)).reduce((a, x) => a + p.levels.reduce((b, l) => b + (x[key]?.[Number(l) - 1] ?? 0), 0), 0);
  return stepsOf(p.how).reduce((a, [h]) => a + of(h === "order" ? "cut" : "n"), 0);
}

const COUNT = 54;
export const BANK = TOPICS.map((t) => ({
  key: t.key, label: t.name, group: t.group, maxQuestions: bankSize(t, {}),
  // 틀린 문항은 맞힐 때까지 다시 나오므로 끝까지 하면 통과다
  defaults: { version: 1, questionCount: Math.min(COUNT, bankSize(t, {})), passCorrect: 0, params: { how: t.how } } as Config,
  settings: [
    { key: "points", name: "세부", options: t.points.map((p) => ({ value: p.key, label: p.name })) },
    { key: "levels", name: "난이도", options: [{ value: "1", label: "쉬움" }, { value: "2", label: "보통" }, { value: "3", label: "어려움" }] },
    { key: "how", name: "방법", options: (Object.keys(HOWS) as How[]).filter((h) => h !== "order" || t.points.some((p) => p.cut)).map((h) => ({ value: h, label: HOWS[h] })) },
  ],
  size: (params: Config["params"]) => bankSize(t, params),
  presets: PRESETS.filter((p) => p.topic === t.key).map((p) => ({ book: p.book, name: p.name, params: { how: t.how, ...(p.points && { points: p.points }) } })),
}));
