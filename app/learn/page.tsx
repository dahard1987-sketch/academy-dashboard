"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { AppShell, STAFF } from "@apps/shell";
import type { Profile } from "@core";
import { Admonition, LoadError, PageContainer, Skeleton } from "@ui";
import { useAssignment } from "@features/learning";
import { Preview, Solve, metaOf } from "@apps/grammar";
import { Preview as ListeningPreview, Solve as ListeningSolve } from "@apps/listening";

/** /learn?assignment=id: 학생이 과제를 푼다. /learn?activity=key: 직원 미리보기(기록 없음). 리스닝은 &app=listening */
function Assigned({ id, me }: { id: number; me: Profile }) {
  const q = useAssignment(id);
  if (q.isPending) return <Skeleton rows={4} />;
  if (q.error) return <LoadError onRetry={() => void q.refetch()} />;
  if (!q.data) return <Admonition type="warning" title="과제 없음" />;
  return q.data.app === "listening" ? <ListeningSolve a={q.data} me={me} /> : <Solve assignmentId={id} me={me} />;
}

function Inner() {
  const p = useSearchParams();
  const id = Number(p.get("assignment"));
  const activity = p.get("activity") ?? "", listening = p.get("app") === "listening";
  if (id) return (
    <AppShell roles={["student"]} page="온라인 과제" focusable>
      {(me) => <PageContainer size="small" className="py-6"><Assigned key={id} id={id} me={me} /></PageContainer>}
    </AppShell>
  );
  return (
    <AppShell roles={STAFF} page={listening ? "리스닝" : metaOf(activity)?.label ?? "미리보기"} focusable>
      {() => <PageContainer size="small" className="py-6">{listening ? <ListeningPreview key={activity} activity={activity} version={Number(p.get("v")) || undefined} pass={p.get("pass") ? Number(p.get("pass")) : undefined} /> : <Preview key={activity} activity={activity} />}</PageContainer>}
    </AppShell>
  );
}

export default function Page() {
  return <Suspense><Inner /></Suspense>;
}
