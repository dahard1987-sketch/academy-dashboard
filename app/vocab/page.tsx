"use client";
import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { to } from "@core";
import { HistoryHub } from "@features/history";
import { CardEditor, TestHub } from "@features/vocab";
import { AppShell, STAFF } from "@apps/shell";
import { PageContainer, Tabs } from "@ui";

type Tab = "tests" | "cards" | "history";
const TABS: { value: Tab; label: string }[] = [{ value: "tests", label: "단어시험" }, { value: "cards", label: "카드" }, { value: "history", label: "기록" }];

/** /vocab: 직원 단어장. 첫 화면은 다가오는 반 단어시험, 둘째 탭은 카드 편집, 셋째 탭은 반별 온라인 학습 기록 */
export default function VocabPage() {
  return (
    <AppShell roles={STAFF} page="단어장">
      {() => <Suspense><VocabTabs /></Suspense>}
    </AppShell>
  );
}

function VocabTabs() {
  const param = useSearchParams().get("tab"), tab: Tab = param === "cards" || param === "history" ? param : "tests";
  const router = useRouter();
  return (
    <PageContainer className="flex flex-col gap-5 py-6">
      <Tabs items={TABS} value={tab} onChange={(v) => router.push(to.wordbook(v === "tests" ? {} : { tab: v }))} />
      {tab === "tests" ? <TestHub /> : tab === "cards" ? <CardEditor /> : <HistoryHub href={(c) => to.wordbook({ tab: "history", class: c })} />}
    </PageContainer>
  );
}
