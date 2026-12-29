import { useQuery } from "@tanstack/react-query";
import type { Activity, AnyActivity, Config, Tags } from "./types";
import { BOOK_ACTIVITIES } from "./activities/books/list";

/** 배정 화면용 정보(문항 데이터 없이). maxQuestions는 활동 모듈의 값과 같아야 한다(불러올 때 확인) */
export type Meta = Pick<Activity, "key" | "label" | "contentVersion" | "maxQuestions" | "defaults"> & { group: string; short?: string; fixed?: boolean; tags: Tags };
const D: Config = { version: 1, questionCount: 10, passCorrect: 8 };
const m = (group: string, key: string, label: string, maxQuestions: number, defaults: Config = D, type = "고르기"): Meta =>
  ({ group, key, label, contentVersion: 1, maxQuestions, defaults, tags: { book: "공통", type, level: label.match(/쉬움|중간|어려움/)?.[0].replace("중간", "보통") } });

export const ACTIVITIES: Meta[] = [
  ...BOOK_ACTIVITIES.map((a) => ({ ...a, contentVersion: 1 })),
  m("문법", "verbs", "동사의 목적어", 32),
  m("문법", "ing", "동명사 / 현재분사", 105, { ...D, params: { gerundCount: 5 } }),
  m("문법", "error", "문장 오류 찾기", 93),
  m("문법", "to-i", "to v. 용법 I", 60),
  m("문법", "to-ii", "to v. 용법 II", 90),
  m("문법", "perfect", "현재완료 용법", 120),
  m("문법", "prep", "분사 + 전치사", 17),
  { ...m("문법", "cats", "고양이 훈련법", 23, { ...D, questionCount: 23, passCorrect: 19 }), fixed: true },
  m("5형식", "pos", "품사 고르기", 598),
  m("5형식", "role-easy", "문장 성분 쉬움", 1081),
  m("5형식", "role-mid", "문장 성분 중간", 1296),
  m("5형식", "role", "문장 성분 어려움", 1556),
  m("5형식", "form-easy", "5형식 쉬움", 357),
  m("5형식", "form-mid", "5형식 중간", 621),
  m("5형식", "form", "5형식 어려움", 849),
  m("5형식", "parts", "문장 성분 구분", 849, D, "성분 표시"),
];
export const metaOf = (key: string) => ACTIVITIES.find((a) => a.key === key);

const as = (a: unknown) => a as AnyActivity;
const form = () => import("./activities/form");
// 활동 데이터는 고를 때만 불러온다(배정 화면과 목록은 문항을 받지 않는다)
const LOAD: Record<string, () => Promise<AnyActivity>> = {
  verbs: () => import("./activities/verbs").then((x) => as(x.verbs)),
  ing: () => import("./activities/ing").then((x) => as(x.ing)),
  error: () => import("./activities/error").then((x) => as(x.error)),
  "to-i": () => import("./activities/to").then((x) => as(x.toI)),
  "to-ii": () => import("./activities/to").then((x) => as(x.toII)),
  perfect: () => import("./activities/perfect").then((x) => as(x.perfect)),
  prep: () => import("./activities/prep").then((x) => as(x.prep)),
  cats: () => import("./activities/cats").then((x) => as(x.cats)),
  pos: () => form().then((x) => as(x.pos)),
  "role-easy": () => form().then((x) => as(x.roleEasy)),
  "role-mid": () => form().then((x) => as(x.roleMid)),
  role: () => form().then((x) => as(x.role)),
  "form-easy": () => form().then((x) => as(x.formEasy)),
  "form-mid": () => form().then((x) => as(x.formMid)),
  form: () => form().then((x) => as(x.form)),
  parts: () => form().then((x) => as(x.parts)),
};

/** 과제에 저장된 활동 키와 콘텐츠 버전으로 활동을 불러온다. 없거나 버전이 다르면 null */
export async function loadActivity(key: string, version?: number): Promise<AnyActivity | null> {
  const meta = metaOf(key), load = LOAD[key] ?? (() => import("./activities/books").then(async (x) => as(await x.loadBook(key))));
  if (!meta || (version !== undefined && version !== meta.contentVersion)) return null;
  const a = await load();
  if (a.maxQuestions !== meta.maxQuestions || a.contentVersion !== meta.contentVersion) console.error("grammar registry mismatch", key);
  return a;
}

export const useActivity = (key: string, version?: number) =>
  useQuery({ queryKey: ["grammar-activity", key, version], queryFn: () => loadActivity(key, version), enabled: !!key, staleTime: Infinity, gcTime: Infinity });
