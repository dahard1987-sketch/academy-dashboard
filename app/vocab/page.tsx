"use client";
import { CardEditor } from "@features/vocab";
import { AppShell, STAFF } from "@/components/AppShell";
import { PageContainer } from "@/components/ui";

/** /vocab: 직원 단어장(교재, Day, 카드 편집) */
export default function VocabPage() {
  return (
    <AppShell roles={STAFF} page="단어장">
      {() => <PageContainer className="py-6"><CardEditor /></PageContainer>}
    </AppShell>
  );
}
