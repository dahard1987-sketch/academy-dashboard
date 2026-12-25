"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { PageContainer } from "@/components/ui";
import { Learn } from "@apps/vocab";

/** /learn/vocab?test=id: 학생이 단어시험 범위를 학습한다. 원장, 강사는 같은 화면을 저장 없이 체험한다 */
function Inner() {
  const test = Number(useSearchParams().get("test"));
  return (
    <AppShell roles={["student", "director", "teacher"]} page="단어 학습">
      {(me) => <PageContainer size="small" className="py-4">{test && (me.role === "student" ? me.student_id : true) ? <Learn key={test} test={test} student={me.role === "student" ? me.student_id : null} /> : null}</PageContainer>}
    </AppShell>
  );
}

export default function Page() {
  return <Suspense><Inner /></Suspense>;
}
