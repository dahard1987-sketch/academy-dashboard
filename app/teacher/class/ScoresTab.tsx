"use client";
import { useSearchParams } from "next/navigation";
import { ScoreBoard } from "@features/scores";
import type { TabProps } from "./types";

export function ScoresTab({ cls, students }: TabProps) {
  const exam = Number(useSearchParams().get("exam")) || undefined;
  return <ScoreBoard key={`${cls.id}|${exam}`} classId={cls.id} students={students} focus={exam} />;
}
