"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { LoadError } from "@ui";
import { ClassLink } from "@entities/class";
import { useRoom } from "@entities/room";
import { SlotWeek } from "@features/timetable";
import { AppShell, STAFF } from "@/components/AppShell";
import { Skeleton } from "@/components/common";
import { EmptyState, PageContainer, PageHeader } from "@/components/ui";

export default function RoomPage() {
  return <Suspense><Inner /></Suspense>;
}

function Inner() {
  const id = useSearchParams().get("id") ?? "";
  const name = useRoom(id).data?.room.name;
  return <AppShell roles={STAFF} page={name ?? "교실"}>{() => <Body key={id} id={id} />}</AppShell>;
}

function Body({ id }: { id: string }) {
  const q = useRoom(id);
  if (id && q.isPending) return <div className="p-6"><Skeleton rows={6} /></div>;
  if (q.error && !q.data) return <LoadError onRetry={() => void q.refetch()} />;
  if (!q.data) return <div className="p-6"><EmptyState title="교실 없음" /></div>;
  const { room: r, home } = q.data;
  return (
    <>
      <PageHeader title={r.name} description={
        <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm text-foreground-lighter">
          {r.capacity != null && <span className="tabular">{r.capacity}명</span>}
          {home.map((c) => <ClassLink key={c.id} c={c} className="text-brand-600" />)}
        </span>} />
      <PageContainer size="full"><SlotWeek by="room" id={r.id} /></PageContainer>
    </>
  );
}
