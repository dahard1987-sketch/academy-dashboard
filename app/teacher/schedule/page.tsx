"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { ScheduleBoard, type ScheduleFilter } from "@features/timetable";
import { AppShell, STAFF } from "@/components/AppShell";

export default function SchedulePage() {
  return <Suspense><AppShell roles={STAFF} page="시간표">{(p) => <Inner myTeacher={p.teacher_id ?? ""} />}</AppShell></Suspense>;
}

function Inner({ myTeacher }: { myTeacher: string }) {
  const params = useSearchParams();
  const k = (["teacher", "class", "room"] as const).find((x) => params.get(x));
  const initial: ScheduleFilter = k ? { kind: k, id: params.get(k)! } : { kind: "teacher", id: myTeacher };
  return <ScheduleBoard key={k ? `${k}:${params.get(k)}` : "me"} initial={initial} myTeacher={myTeacher} />;
}
