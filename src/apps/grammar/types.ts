import type { ComponentType } from "react";

/** 과제 한 번의 결과. wrong은 틀린 문항 id(같은 contentVersion 안에서 고정) */
export type Result = { score: number; maxScore: number; payload: { wrong: string[]; ms?: number } };

/** 과제 설정(learning_assignments.config). params는 활동마다 다르다 */
export type Config = { version: 1; questionCount: number; passCorrect: number; params?: Record<string, unknown> };

/**
 * 활동 약속. 다음 활동도 이것만 지키면 Runner, 배정, 기록이 그대로 동작한다.
 * prepare: 설정과 seed로 문항을 고른다(같은 seed면 같은 문항, 같은 순서).
 * Question: 문항 하나를 보여 주고 답을 받는다. 답한 뒤에는 answered로 정답과 고른 답을 표시한다.
 * Explain: 답한 뒤 보여 줄 해설.
 */
export type Activity<I extends { id: string } = { id: string }, A = string> = {
  key: string;
  label: string;
  contentVersion: number;
  /** 한 번에 낼 수 있는 최대 문항 수(문항 풀 크기) */
  maxQuestions: number;
  defaults: Config;
  prepare: (config: Config, seed: number) => I[];
  grade: (item: I, answer: A) => boolean;
  Question: ComponentType<{ item: I; answered?: A; onAnswer: (a: A) => void }>;
  Explain: ComponentType<{ item: I }>;
};

export type AnyActivity = Activity<{ id: string }, string>;
