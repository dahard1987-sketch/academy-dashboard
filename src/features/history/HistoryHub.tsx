"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useProfile } from "@core";
import { Chip, EmptyState, LoadError, Skeleton } from "@ui";
import { groupClasses, useBase, useClassStudents } from "@entities/class";
import { HistoryBoard } from "./HistoryBoard";

/** 반을 고르면 그 반의 온라인 학습. 처음에는 담임 반. href: 고른 반의 주소(놓인 메뉴마다 다르다) */
export function HistoryHub({ href }: { href: (classId: string) => string }) {
  const base = useBase(), me = useProfile(), router = useRouter(), param = useSearchParams().get("class");
  const list = base?.classes ?? [], cls = list.find((c) => c.id === param) ?? list.find((c) => me?.teacher_id && c.homeroom_teacher_id === me.teacher_id) ?? list[0];
  const students = useClassStudents(cls?.id ?? "");
  if (!base) return <Skeleton rows={6} />;
  if (!cls) return <EmptyState title="반 없음" />;
  return (
    <div className="flex flex-col gap-5">
      <div role="group" aria-label="반" className="flex flex-col gap-1.5">
        {groupClasses(list).map((g) => (
          <div key={g.title} className="flex flex-wrap items-center gap-1.5">
            <span className="w-20 shrink-0 text-xs text-foreground-lighter">{g.title}</span>
            {g.list.map((c) => <Chip key={c.id} selected={c.id === cls.id} onClick={() => router.replace(href(c.id))}>{c.name}{/* link-ok */}</Chip>)}
          </div>
        ))}
      </div>
      {students.data ? <HistoryBoard key={cls.id} students={students.data} /> : students.isError ? <LoadError onRetry={() => void students.refetch()} /> : <Skeleton rows={6} />}
    </div>
  );
}
