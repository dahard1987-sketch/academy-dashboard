import { useQuery } from "@tanstack/react-query";
import type { ActivityOption, Setting } from "@features/learning";
import type { Activity, AnyActivity, Config } from "./types";
import { BANK } from "./activities/bank/list";

/** 배정 화면용 정보(문항 데이터 없이). maxQuestions와 size는 활동 모듈의 값과 같아야 한다(scripts/test/grammar.test.mjs가 확인) */
export type Meta = ActivityOption & Pick<Activity, "key" | "label" | "contentVersion" | "maxQuestions" | "defaults"> & { group: string };
/** 모두 맞힐 때까지 푸는 활동의 기본. 통과 점수(처음에 맞힌 수)는 낼 때 따로 정할 수 있다 */
const D: Config = { version: 1, questionCount: 20, passCorrect: 0 };
const m = (group: string, key: string, label: string, maxQuestions: number, more: Partial<Meta> = {}): Meta =>
  ({ group, key, label, contentVersion: 1, maxQuestions, defaults: { ...D, questionCount: Math.min(D.questionCount, maxQuestions) }, ...more });
/** 하나만 고르는 설정과 그때의 문항 수 */
const one = (key: string, name: string, options: [value: string, label: string, n: number][]): Partial<Meta> => ({
  settings: [{ key, name, one: true, options: options.map(([value, label]) => ({ value, label })) } satisfies Setting],
  defaults: { ...D, params: { [key]: options[0][0] } },
  size: (p) => (options.find((o) => o[0] === p?.[key]) ?? options[0])[2],
});
const ERROR = { article: ["관사", 26], noun: ["명사", 14], agree: ["수 일치", 13], verb: ["동사 형태", 21], mixed: ["섞어서", 19] } as const;

const ALL: Meta[] = [
  ...BANK.map((a) => ({ ...a, contentVersion: 1 })),
  m("문형과 성분", "role", "문장 성분", 3933, one("level", "난이도", [["1", "쉬움", 1081], ["2", "보통", 1296], ["3", "어려움", 1556]])),
  m("문형과 성분", "parts", "문장 성분 칠하기", 849),
  m("문형과 성분", "five", "5형식", 1827, one("level", "난이도", [["1", "쉬움", 357], ["2", "보통", 621], ["3", "어려움", 849]])),
  m("문형과 성분", "error", "문장 오류 찾기", 93, {
    settings: [{ key: "points", name: "세부", options: Object.entries(ERROR).map(([value, [label]]) => ({ value, label })) }],
    size: (p) => { const on = Array.isArray(p?.points) && p.points.length ? p.points : Object.keys(ERROR); return Object.entries(ERROR).reduce((a, [k, [, n]]) => a + (on.includes(k) ? n : 0), 0); },
  }),
  m("동사", "perfect", "현재완료 용법", 120),
  m("준동사", "verbs", "동사의 목적어", 32),
  m("준동사", "to", "to부정사 용법", 150, one("kind", "세부", [["use", "명사적, 형용사적, 부사적", 60], ["adverb", "부사적 용법의 뜻", 90]])),
  m("준동사", "ing", "동명사 / 현재분사", 105),
  m("준동사", "prep", "분사 + 전치사", 17),
  m("명사와 수식어", "pos", "품사 고르기", 598),
  m("명사와 수식어", "cats", "고양이 훈련법", 23, { defaults: { ...D, questionCount: 23, passCorrect: 19 }, fixed: true }),
];
const GROUPS = ["문형과 성분", "동사", "준동사", "연결", "명사와 수식어"];
export const ACTIVITIES = GROUPS.flatMap((g) => ALL.filter((a) => a.group === g));
export const metaOf = (key: string) => ACTIVITIES.find((a) => a.key === key);

const as = (a: unknown) => a as AnyActivity;
const form = () => import("./activities/form");
// 활동 데이터는 고를 때만 불러온다(배정 화면과 목록은 문항을 받지 않는다)
const LOAD: Record<string, () => Promise<AnyActivity>> = {
  verbs: () => import("./activities/verbs").then((x) => as(x.verbs)),
  ing: () => import("./activities/ing").then((x) => as(x.ing)),
  error: () => import("./activities/error").then((x) => as(x.error)),
  to: () => import("./activities/to").then((x) => as(x.to)),
  perfect: () => import("./activities/perfect").then((x) => as(x.perfect)),
  prep: () => import("./activities/prep").then((x) => as(x.prep)),
  cats: () => import("./activities/cats").then((x) => as(x.cats)),
  pos: () => form().then((x) => as(x.pos)),
  role: () => form().then((x) => as(x.role)),
  five: () => form().then((x) => as(x.five)),
  parts: () => form().then((x) => as(x.parts)),
};

/** 과제에 저장된 활동 키로 활동을 불러온다. 문항이 늘거나 고쳐져도 낸 과제는 그대로 열리고, 풀던 문항은 Solve가 들고 있다 */
export async function loadActivity(key: string): Promise<AnyActivity | null> {
  if (!metaOf(key)) return null;
  return LOAD[key] ? LOAD[key]() : as(await import("./activities/bank").then((x) => x.loadBank(key)));
}

export const useActivity = (key: string) =>
  useQuery({ queryKey: ["grammar-activity", key], queryFn: () => loadActivity(key), enabled: !!key, staleTime: Infinity, gcTime: Infinity });
