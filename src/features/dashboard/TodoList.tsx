"use client";
import Link from "next/link";
import { LoadError } from "@ui";
import { Skeleton } from "@/components/common";
import { Admonition, EmptyState, buttonClass } from "@/components/ui";
import { todosOf, useTodos } from "./todos";

/** 선생님 홈의 할 일. 누르면 그 기록을 넣을 자리로 간다 */
export function TodoList({ teacherId, day, nowMin }: { teacherId: string | null; day: string; nowMin: number }) {
  const q = useTodos(teacherId, day);
  if (q.isPending) return <Skeleton />;
  // 다시 읽기에 실패했을 때도 옛 목록을 지금 상태처럼 보이지 않는다
  if (q.isError) return <LoadError onRetry={() => void q.refetch()} />;
  const list = q.data ? todosOf(q.data, day, nowMin) : [];
  if (!list.length) return <EmptyState title="밀린 기록 없음" />;
  return (
    <div className="space-y-2">
      {list.map((t) => (
        <Admonition key={t.key} type={t.tone} title={t.title} actions={<Link href={t.href} className={buttonClass("default", "tiny")}>열기</Link>}>{t.detail}</Admonition>
      ))}
    </div>
  );
}
