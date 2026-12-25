"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { AppShell, STAFF } from "@/components/AppShell";
import { PageContainer } from "@/components/ui";
import { Preview, Solve, activityOf } from "@apps/grammar";

/** /learn?assignment=id: 학생이 과제를 푼다. /learn?activity=key: 직원 미리보기(기록 없음) */
function Inner() {
  const p = useSearchParams();
  const id = Number(p.get("assignment"));
  const activity = p.get("activity") ?? "";
  if (id) return (
    <AppShell roles={["student"]} page="온라인 과제">
      {(me) => <PageContainer size="small" className="py-6"><Solve key={id} assignmentId={id} me={me} /></PageContainer>}
    </AppShell>
  );
  return (
    <AppShell roles={STAFF} page={activityOf(activity)?.label ?? "미리보기"}>
      {() => <PageContainer size="small" className="py-6"><Preview key={activity} activity={activity} /></PageContainer>}
    </AppShell>
  );
}

export default function Page() {
  return <Suspense><Inner /></Suspense>;
}
