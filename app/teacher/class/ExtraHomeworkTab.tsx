"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { isDate, to } from "@core";
import { ClassHomework } from "@features/homework";
import { AssignPanel } from "@features/learning";
import { useActivities } from "../../activities";
import type { TabProps } from "./types";

export function ExtraHomeworkTab({ cls, students }: TabProps) {
  const router = useRouter();
  const date = useSearchParams().get("date");
  return (
    <div className="flex flex-col gap-4">
      <AssignPanel key={`a${cls.id}`} target={{ classId: cls.id }} activities={useActivities().all} />
      <ClassHomework key={cls.id} cls={cls} students={students} date={isDate(date) ? date : undefined}
        onDate={(d) => router.replace(to.class(cls.id, { tab: "extra", date: d }))} />
    </div>
  );
}
