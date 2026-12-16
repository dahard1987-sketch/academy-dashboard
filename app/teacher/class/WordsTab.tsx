"use client";
import { WordsGrid } from "@features/words";
import type { TabProps } from "./types";

export function WordsTab({ cls, students }: TabProps) {
  return <WordsGrid classId={cls.id} students={students} />;
}
