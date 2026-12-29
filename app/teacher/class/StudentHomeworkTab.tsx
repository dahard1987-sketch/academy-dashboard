"use client";
import { PersonalHomework } from "@features/homework";
import { AssignPanel } from "@features/learning";
import { useActivities } from "../../activities";
import type { TabProps } from "./types";

export function StudentHomeworkTab({ cls, students }: TabProps) {
  const { all } = useActivities();
  return (
    <div className="flex flex-col gap-4">
      {students.length > 0 && <AssignPanel key={`a${cls.id}`} target={{ students }} activities={all} />}
      <PersonalHomework key={cls.id} classId={cls.id} students={students} />
    </div>
  );
}
