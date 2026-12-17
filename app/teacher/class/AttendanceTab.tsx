"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { to } from "@core";
import { AttendanceBoard } from "@features/attendance";
import { DAYS_OF } from "@/lib/data";
import type { TabProps } from "./types";

export function AttendanceTab({ cls, students, me }: TabProps) {
  const router = useRouter();
  const date = useSearchParams().get("date");
  return <AttendanceBoard key={cls.id} classId={cls.id} days={DAYS_OF[cls.days]} students={students} me={me.user_id} date={date}
    onDate={(d) => router.replace(to.class(cls.id, { tab: "attendance", date: d }))} />;
}
