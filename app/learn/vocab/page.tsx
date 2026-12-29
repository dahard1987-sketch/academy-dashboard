"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { AppShell, STAFF } from "@apps/shell";
import { PageContainer } from "@ui";
import { Learn } from "@apps/vocab";
import { staffLearner, trialOf } from "@features/vocab";
import type { Profile } from "@core";

const ALL: Profile["role"][] = ["student", ...STAFF];
const learner = (me: Profile) => (me.role === "student" ? me.student_id : staffLearner(me.user_id));

/** /learn/vocab?test=id: 학생이 단어시험 범위를 학습한다. 원장, 강사도 자기 진도로 학습한다.
 *  /learn/vocab?day=id: 원장, 강사가 시험 없이 Day 하나를 해 본다(기록 없음) */
function Inner() {
  const params = useSearchParams();
  const num = (k: string) => Math.max(0, Math.trunc(Number(params.get(k)) || 0)); // 음수는 해 보기 표시라 주소로 받지 않는다
  const day = num("day"), test = day ? trialOf(day) : num("test");
  return (
    <AppShell roles={day ? STAFF : ALL} page="단어 학습" focusable>
      {(me) => <PageContainer size="small" className="py-4">{learner(me) ? <Learn key={test} test={test || 0} go={params.get("go") === "1"} student={learner(me)!} user={me.user_id} staff={me.role !== "student"} /> : null}</PageContainer>}
    </AppShell>
  );
}

export default function Page() {
  return <Suspense><Inner /></Suspense>;
}
