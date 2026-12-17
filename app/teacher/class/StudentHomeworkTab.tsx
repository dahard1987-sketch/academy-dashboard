"use client";
import { PersonalHomework } from "@features/homework";
import type { TabProps } from "./types";

export function StudentHomeworkTab({ cls, students }: TabProps) {
  return <PersonalHomework key={cls.id} classId={cls.id} students={students} />;
}
