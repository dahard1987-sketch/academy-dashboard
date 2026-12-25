"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { PageContainer } from "@/components/ui";
import { Learn } from "@apps/vocab";
import { staffLearner } from "@features/vocab";
import type { Profile } from "@core";

const learner = (me: Profile) => (me.role === "student" ? me.student_id : staffLearner(me.user_id));

/** /learn/vocab?test=id: 학생이 단어시험 범위를 학습한다. 원장, 강사도 자기 진도로 학습한다 */
function Inner() {
  const test = Number(useSearchParams().get("test"));
  return (
    <AppShell roles={["student", "director", "teacher"]} page="단어 학습">
      {(me) => <PageContainer size="small" className="py-4">{test && learner(me) ? <Learn key={test} test={test} student={learner(me)!} staff={me.role !== "student"} /> : null}</PageContainer>}
    </AppShell>
  );
}

export default function Page() {
  return <Suspense><Inner /></Suspense>;
}
