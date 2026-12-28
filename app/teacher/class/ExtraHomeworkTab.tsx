"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { isDate, to } from "@core";
import { ClassHomework } from "@features/homework";
import { AssignPanel, type ActivityOption } from "@features/learning";
import { useListeningSets } from "@features/listening";
import { ACTIVITIES } from "@apps/grammar";
import { PASS } from "@apps/listening";
import type { TabProps } from "./types";

export function ExtraHomeworkTab({ cls, students }: TabProps) {
  const router = useRouter();
  const date = useSearchParams().get("date");
  const listening = (useListeningSets().data ?? []).map((s): ActivityOption => ({ app: "listening", fixed: true, group: s.book, key: s.key, label: `${s.title}, ${s.book}`, contentVersion: s.version, maxQuestions: s.blanks,
    defaults: { version: 1, questionCount: s.blanks, passCorrect: Math.ceil(s.blanks * PASS) } }));
  return (
    <div className="flex flex-col gap-4">
      <AssignPanel key={`a${cls.id}`} classId={cls.id} students={students} activities={[...ACTIVITIES, ...listening]} />
      <ClassHomework key={cls.id} cls={cls} students={students} date={isDate(date) ? date : undefined}
        onDate={(d) => router.replace(to.class(cls.id, { tab: "extra", date: d }))} />
    </div>
  );
}
