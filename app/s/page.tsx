"use client";
import { Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { to, type Profile, type StudentTab } from "@core";
import { LoadError } from "@ui";
import { AttendanceList, CreditList, ReadingList, STUDENT_TABS, StudentSummary, useStudent } from "@entities/student";
import { StudentHomework } from "@features/homework";
import { NotesBoard } from "@features/notes";
import { StudentWords } from "@features/words";
import { AppShell, STAFF } from "@/components/AppShell";
import { Skeleton } from "@/components/common";
import { Badge, Card, EmptyState, PageContainer, PageSection, Tabs } from "@/components/ui";
import { STATUS_LABEL } from "@/lib/data";

export default function StudentRecordPage() {
  return <Suspense><Inner /></Suspense>;
}

function Inner() {
  const id = useSearchParams().get("id") ?? "";
  const name = useStudent(id).data?.student.name_ko;
  return <AppShell roles={STAFF} page={name ?? "학생"}>{(me) => <Workspace key={id} id={id} me={me} />}</AppShell>;
}

function Workspace({ id, me }: { id: string; me: Profile }) {
  const router = useRouter();
  const param = useSearchParams().get("tab");
  const tab = STUDENT_TABS.find((t) => t.value === param)?.value ?? "overview";
  const q = useStudent(id);
  if (id && q.isPending) return <div className="p-6"><Skeleton rows={6} /></div>;
  if (q.error && !q.data) return <LoadError onRetry={() => void q.refetch()} />;
  if (!q.data) return <div className="p-6"><EmptyState title="학생 없음" /></div>;
  const { student: s, classes } = q.data;
  return (
    <div className="flex h-full flex-col">
      <div className="border-b px-4 pt-4 sm:px-6">
        <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className="text-xl text-foreground">{s.name_ko}</h1>
          <span className="text-sm text-foreground-lighter">{[s.name_en, s.grade, s.school].filter(Boolean).join(", ")}</span>
          {s.status !== "active" && <Badge tone="warning">{STATUS_LABEL[s.status]}</Badge>}
          {classes.map((c) => <Link key={c.id} prefetch={false} href={to.class(c.id)} className="text-sm text-brand-600 underline-offset-2 hover:underline">{c.name}</Link>)}
        </div>
        <Tabs items={STUDENT_TABS} value={tab} onChange={(t) => router.replace(to.student(id, t))} className="border-b-0" />
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        {tab === "notes" ? <NotesBoard single students={[s]} me={me.user_id} /> : (
          <PageContainer><TabBody tab={tab} id={id} classes={classes} note={s.note} /></PageContainer>
        )}
      </div>
    </div>
  );
}

function TabBody({ tab, id, classes, note }: { tab: StudentTab; id: string; classes: { id: string; name: string }[]; note: string | null }) {
  if (tab === "overview") return (
    <>
      <PageSection><StudentSummary id={id} />{note && <p className="whitespace-pre-line rounded-md border px-4 py-3 text-sm text-foreground">{note}</p>}</PageSection>
      <PageSection title="단어시험"><Card><StudentWords studentId={id} staff limit={5} /></Card></PageSection>
      <PageSection title="숙제"><Card><StudentHomework id={id} staff limit={8} /></Card></PageSection>
    </>
  );
  return (
    <PageSection>
      <Card>
        {tab === "attendance" ? <AttendanceList id={id} staff /> : tab === "homework" ? <StudentHomework id={id} staff />
          : tab === "words" ? <StudentWords studentId={id} staff /> : tab === "credits" ? <CreditList id={id} staff />
          : tab === "reading" ? <ReadingList id={id} classes={classes} /> : (
            <ul className="divide-y">
              {classes.map((c) => <li key={c.id}><Link prefetch={false} href={to.class(c.id)} className="block px-5 py-3 text-sm text-foreground hover:bg-surface-200">{c.name}</Link></li>)}
              {!classes.length && <li className="px-5 py-6 text-center text-sm text-foreground-lighter">반 없음</li>}
            </ul>
          )}
      </Card>
    </PageSection>
  );
}
