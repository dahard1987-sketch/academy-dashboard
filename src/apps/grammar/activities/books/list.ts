import type { Config, Tags } from "../../types";

export type TypeKey = "pick" | "ox" | "fix" | "write" | "order";
/** 교재별 유닛(문항 데이터 없이). 유닛 하나가 활동 하나, 키는 "sh-3" = 책, 유닛. steps는 같은 문장을 차례로 푸는 방법(한 단계에 둘이면 반씩), sentences는 유닛 문장 수 */
type Book = { key: "sh" | "rk"; name: string; steps: TypeKey[][]; sentences: number; units: string[] };
export const BOOKS: Book[] = [
  { key: "sh", name: "쇼츠", steps: [["pick", "ox"], ["fix"]], sentences: 27, units: ["문장 성분", "수 일치", "능동과 수동", "조동사와 가정법", "준동사", "의미상 주어와 시제", "관계대명사와 관계부사", "관계사 심화", "접속사와 전치사", "대명사", "형용사, 부사, 비교", "병렬, 도치, 강조"] },
  { key: "rk", name: "RANK", steps: [["pick"], ["write"], ["order"]], sentences: 21, units: ["1문형", "2문형 형용사", "2문형 명사", "3문형 명사", "3문형 전치사", "to부정사와 동명사 1", "to부정사와 동명사 2", "to부정사와 동명사 3", "A 전치사 B 1", "A 전치사 B 2", "that절", "4문형 1", "4문형 2", "5문형 명사와 형용사", "5문형 to부정사", "5문형 원형, ing, p.p."] },
];
export type BookActivity = { key: string; label: string; short: string; group: string; maxQuestions: number; defaults: Config; tags: Tags };

export const BOOK_ACTIVITIES: BookActivity[] = BOOKS.flatMap((b) => b.units.map((unit, i) => ({
  key: `${b.key}-${i + 1}`, label: `${b.name} ${i + 1}. ${unit}`, short: `${i + 1}. ${unit}`, group: b.name, maxQuestions: b.sentences * b.steps.length,
  // 틀린 문항은 맞힐 때까지 다시 나오므로 끝까지 하면 통과다
  defaults: { version: 1 as const, questionCount: b.sentences * b.steps.length, passCorrect: 0 }, tags: { book: b.name },
})));
