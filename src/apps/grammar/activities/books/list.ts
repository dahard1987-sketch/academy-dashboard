import type { Config, Tags } from "../../types";

/** 교재별 활동 목록(문항 데이터 없이). 키는 "sh-3-ox-2" = 책, 단원, 유형, 난이도(0은 세 난이도 섞기) */
export const TYPES = { pick: "고르기", ox: "OX", fix: "고쳐 쓰기", write: "빈칸 쓰기", order: "배열" } as const;
export type TypeKey = keyof typeof TYPES;
export const LEVELS = ["섞기", "쉬움", "보통", "어려움"];
type Book = { key: "sh" | "rk"; name: string; types: TypeKey[]; per: number; units: string[] };
export const BOOKS: Book[] = [
  { key: "sh", name: "쇼츠", types: ["pick", "ox", "fix"], per: 6, units: ["문장 성분", "수 일치", "능동과 수동", "조동사와 가정법", "준동사", "의미상 주어와 시제", "관계대명사와 관계부사", "관계사 심화", "접속사와 전치사", "대명사", "형용사, 부사, 비교", "병렬, 도치, 강조"] },
  { key: "rk", name: "RANK", types: ["pick", "write", "order"], per: 5, units: ["1문형", "2문형 형용사", "2문형 명사", "3문형 명사", "3문형 전치사", "to부정사와 동명사 1", "to부정사와 동명사 2", "to부정사와 동명사 3", "A 전치사 B 1", "A 전치사 B 2", "that절", "4문형 1", "4문형 2", "5문형 명사와 형용사", "5문형 to부정사", "5문형 원형, ing, p.p."] },
];
export type BookActivity = { key: string; label: string; short: string; group: string; maxQuestions: number; defaults: Config; tags: Tags };

export const BOOK_ACTIVITIES: BookActivity[] = BOOKS.flatMap((b) => b.units.flatMap((unit, i) => b.types.flatMap((t) => [1, 2, 3, 0].map((lv) => {
  const n = lv ? b.per : b.per * 3, short = `${TYPES[t]} ${LEVELS[lv]}`;
  return { key: `${b.key}-${i + 1}-${t}-${lv}`, label: `${b.name} ${i + 1} ${short}`, short, group: `${b.name} ${i + 1}. ${unit}`, maxQuestions: n,
    defaults: { version: 1 as const, questionCount: n, passCorrect: Math.ceil(n * 0.8) }, tags: { book: b.name, type: TYPES[t], level: LEVELS[lv] } };
}))));
