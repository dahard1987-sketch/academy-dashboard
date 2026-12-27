"use client";
import { useSearchParams } from "next/navigation";
import { WordsGrid } from "@features/words";
import type { TabProps } from "./types";

export function WordsTab({ cls, students }: TabProps) {
  const test = Number(useSearchParams().get("test")) || undefined;
  return <WordsGrid key={cls.id} classId={cls.id} students={students} focusTest={test} />;
}
