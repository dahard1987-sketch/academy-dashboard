"use client";
import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { to } from "@core";
import { CardEditor, TestHub } from "@features/vocab";
import { AppShell, STAFF } from "@/components/AppShell";
import { PageContainer, Tabs } from "@/components/ui";

type Tab = "tests" | "cards";
const TABS: { value: Tab; label: string }[] = [{ value: "tests", label: "단어시험" }, { value: "cards", label: "카드" }];

/** /vocab: 직원 단어장. 첫 화면은 다가오는 반 단어시험, 둘째 탭은 카드 편집 */
export default function VocabPage() {
  return (
    <AppShell roles={STAFF} page="단어장">
      {() => <Suspense><VocabTabs /></Suspense>}
    </AppShell>
  );
}

function VocabTabs() {
  const tab: Tab = useSearchParams().get("tab") === "cards" ? "cards" : "tests";
  const router = useRouter();
  return (
    <PageContainer className="flex flex-col gap-5 py-6">
      <Tabs items={TABS} value={tab} onChange={(v) => router.replace(to.wordbook(v === "cards" ? { tab: v } : {}))} />
      {tab === "tests" ? <TestHub /> : <CardEditor />}
    </PageContainer>
  );
}
