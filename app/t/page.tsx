"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { LoadError } from "@ui";
import { ClassLink } from "@entities/class";
import { RoomLink } from "@entities/room";
import { useTeacher } from "@entities/teacher";
import { SlotWeek } from "@features/timetable";
import { AppShell, STAFF } from "@/components/AppShell";
import { Skeleton } from "@/components/common";
import { EmptyState, PageContainer, PageHeader } from "@/components/ui";

export default function TeacherPage() {
  return <Suspense><Inner /></Suspense>;
}

function Inner() {
  const id = useSearchParams().get("id") ?? "";
  const name = useTeacher(id).data?.teacher.name;
  return <AppShell roles={STAFF} page={name ?? "선생님"}>{() => <Body key={id} id={id} />}</AppShell>;
}

function Body({ id }: { id: string }) {
  const q = useTeacher(id);
  if (id && q.isPending) return <div className="p-6"><Skeleton rows={6} /></div>;
  if (q.error && !q.data) return <LoadError onRetry={() => void q.refetch()} />;
  if (!q.data) return <div className="p-6"><EmptyState title="선생님 없음" /></div>;
  const { teacher: t, homeroom } = q.data;
  return (
    <>
      <PageHeader title={t.name} description={
        <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm text-foreground-lighter">
          <span>{t.kind}</span>
          {t.room_id && <RoomLink r={{ id: t.room_id, name: t.rooms?.name }} className="text-brand-600" />}
          {homeroom.map((c) => <ClassLink key={c.id} c={c} className="text-brand-600" />)}
        </span>} />
      <PageContainer size="full"><SlotWeek by="teacher" id={t.id} /></PageContainer>
    </>
  );
}
