"use client";
import { useSearchParams } from "next/navigation";
import { OnehourBoard } from "@features/onehour";
import { ReadingBoard } from "@features/reading";
import { DAYS_OF } from "@/lib/data";
import type { TabProps } from "./types";

export function HomeworkTab({ cls, students, me }: TabProps) {
  const section = useSearchParams().get("section");
  return (
    <div key={cls.id} className="grid gap-0 xl:grid-cols-2 xl:divide-x">
      <OnehourBoard classId={cls.id} days={DAYS_OF[cls.days]} students={students} />
      <ReadingBoard students={students} platform={cls.reading_platform} me={me.user_id} focus={section === "reading"} />
    </div>
  );
}
