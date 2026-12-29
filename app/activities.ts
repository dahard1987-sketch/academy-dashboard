import type { ActivityOption } from "@features/learning";
import { useListeningSets } from "@features/listening";
import { ACTIVITIES } from "@apps/grammar";
import { PASS } from "@apps/listening";

/** 과제로 낼 수 있는 활동 전부(문법과 리스닝). 목록을 못 받았으면 q로 다시 */
export function useActivities() {
  const q = useListeningSets();
  const listening = (q.data ?? []).map((s): ActivityOption => ({ app: "listening", fixed: true, group: s.book, tags: { book: "리스닝" }, key: s.key, label: `${s.title}, ${s.book}`, short: s.title, contentVersion: s.version, maxQuestions: s.blanks,
    defaults: { version: 1, questionCount: s.blanks, passCorrect: Math.ceil(s.blanks * PASS) } }));
  return { grammar: ACTIVITIES as ActivityOption[], listening, all: [...ACTIVITIES, ...listening] as ActivityOption[], q };
}
