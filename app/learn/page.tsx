"use client";
import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AppShell, STAFF } from "@apps/shell";
import { to, type Profile } from "@core";
import { Admonition, LoadError, PageContainer, Skeleton, Tabs } from "@ui";
import { ActivityCatalog, useAssignment } from "@features/learning";
import { DayCatalog } from "@features/vocab";
import { Preview, Solve, metaOf } from "@apps/grammar";
import { Preview as ListeningPreview, Solve as ListeningSolve } from "@apps/listening";

import { useActivities } from "../activities";
import { HistoryHub } from "@features/history";

type Tab = "listening" | "grammar" | "vocab" | "history";
const TABS: { value: Tab; label: string }[] = [{ value: "listening", label: "리스닝" }, { value: "grammar", label: "문법" }, { value: "vocab", label: "단어" }, { value: "history", label: "기록" }];

/** 직원 활동 목록: 과제로 내지 않았어도 모두 열어 보고, 누구에게 냈는지 보고, 낸다 */
function Hub() {
  const param = useSearchParams().get("tab"), tab = TABS.find((t) => t.value === param)?.value ?? "listening";
  const router = useRouter();
  const { grammar, listening, q } = useActivities();
  return (
    <PageContainer className="flex flex-col gap-5 py-6">
      <Tabs items={TABS} value={tab} onChange={(v) => router.push(to.learn({ tab: v === "listening" ? undefined : v }))} />
      {tab === "history" ? <HistoryHub href={(c) => to.learn({ tab: "history", class: c })} /> : tab === "vocab" ? <DayCatalog /> : tab === "grammar" ? <ActivityCatalog key={tab} activities={grammar} />
        : q.isError && !q.data ? <LoadError onRetry={() => void q.refetch()} /> : !q.data ? <Skeleton rows={6} /> : <ActivityCatalog key={tab} activities={listening} />}
    </PageContainer>
  );
}

/** /learn: 직원 활동 목록. /learn?assignment=id: 학생이 과제를 푼다. /learn?activity=key: 직원 미리보기(기록 없음). 리스닝은 &app=listening */
function Assigned({ id, me }: { id: number; me: Profile }) {
  const q = useAssignment(id);
  if (q.isPending) return <Skeleton rows={4} />;
  if (q.error) return <LoadError onRetry={() => void q.refetch()} />;
  if (!q.data) return <Admonition type="warning" title="과제 없음" />;
  return q.data.app === "listening" ? <ListeningSolve a={q.data} me={me} /> : <Solve assignmentId={id} me={me} />;
}

const parse = (s: string | null) => { try { return s ? JSON.parse(s) : undefined; } catch { return undefined; } };

function Inner() {
  const p = useSearchParams();
  const id = Number(p.get("assignment"));
  const activity = p.get("activity") ?? "", listening = p.get("app") === "listening";
  if (id) return (
    <AppShell roles={["student"]} page="온라인 과제" focusable>
      {(me) => <PageContainer className="py-6"><Assigned key={id} id={id} me={me} /></PageContainer>}
    </AppShell>
  );
  if (!activity) return <AppShell roles={STAFF} page="학습">{() => <Hub />}</AppShell>;
  return (
    <AppShell roles={STAFF} page={listening ? "리스닝" : metaOf(activity)?.label ?? "미리보기"} focusable>
      {() => <PageContainer className="py-6">{listening ? <ListeningPreview key={activity} activity={activity} version={Number(p.get("v")) || undefined} pass={p.get("pass") ? Number(p.get("pass")) : undefined} /> : <Preview key={activity} activity={activity} config={parse(p.get("config"))} />}</PageContainer>}
    </AppShell>
  );
}

export default function Page() {
  return <Suspense><Inner /></Suspense>;
}
