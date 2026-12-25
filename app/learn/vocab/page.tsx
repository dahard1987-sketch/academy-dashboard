"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { PageContainer } from "@/components/ui";
import { Learn } from "@apps/vocab";

/** /learn/vocab?test=id: 학생이 단어시험 범위를 학습한다 */
function Inner() {
  const test = Number(useSearchParams().get("test"));
  return (
    <AppShell roles={["student"]} page="단어 학습">
      {(me) => <PageContainer size="small" className="py-4">{me.student_id && test ? <Learn key={test} test={test} student={me.student_id} /> : null}</PageContainer>}
    </AppShell>
  );
}

export default function Page() {
  return <Suspense><Inner /></Suspense>;
}
