"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { AppShell } from "@apps/shell";
import { PageContainer } from "@ui";
import { Learn } from "@apps/vocab";
import { staffLearner } from "@features/vocab";
import type { Profile } from "@core";

const learner = (me: Profile) => (me.role === "student" ? me.student_id : staffLearner(me.user_id));

/** /learn/vocab?test=id: 학생이 단어시험 범위를 학습한다. 원장, 강사도 자기 진도로 학습한다 */
function Inner() {
  const params = useSearchParams();
  const test = Number(params.get("test"));
  return (
    <AppShell roles={["student", "director", "teacher"]} page="단어 학습" focusable>
      {(me) => <PageContainer size="small" className="py-4">{learner(me) ? <Learn key={test} test={test || 0} go={params.get("go") === "1"} student={learner(me)!} user={me.user_id} staff={me.role !== "student"} /> : null}</PageContainer>}
    </AppShell>
  );
}

export default function Page() {
  return <Suspense><Inner /></Suspense>;
}
