"use client";
import Link from "next/link";
import clsx from "clsx";
import { Play } from "lucide-react";
import { mdLabel, to, today } from "@core";
import { LoadError, Badge, buttonClass } from "@ui";
import { bestOf, useStudentAssignments } from "./api";

/** 학생 한 명의 온라인 과제(숙제 목록 위). solve면 열린 과제에 풀기 버튼, classOnly면 개인 과제는 뺀다 */
export function StudentAssignments({ id, solve, classOnly }: { id: string; solve?: boolean; classOnly?: boolean }) {
  const q = useStudentAssignments(id);
  const t = today();
  const rows = (q.data ?? []).filter((r) => (!r.revoked_at || r.learning_attempts.length) && !(classOnly && r.learning_assignments!.student_id));
  if (q.isError && !q.data) return <LoadError onRetry={() => void q.refetch()} />;
  if (!rows.length) return null;
  return (
    <ul className="divide-y border-b">
      {rows.map((r) => {
        const a = r.learning_assignments!;
        const pass = (a.config as { passCorrect?: number }).passCorrect ?? 0;
        const best = bestOf(r.learning_attempts);
        const passed = r.learning_attempts.some((x) => x.passed);
        const open = !r.revoked_at && a.opens_on <= t && t <= a.due_on;
        return (
          <li key={a.id} className="flex items-center gap-3 px-5 py-2.5 text-sm">
            <span className={clsx("tabular w-20 shrink-0 text-xs", a.due_on === t ? "text-brand-600" : "text-foreground-light")}>{mdLabel(a.due_on)}</span>
            <span className="min-w-0 flex-1 truncate text-foreground">{a.title}</span>
            {best && <span className="tabular text-xs text-foreground-light">{best.score}/{best.max_score}</span>}
            {passed ? <Badge tone="success">완료</Badge>
              : a.due_on < t ? <Badge tone="destructive">마감 지남</Badge>
              : best && best.score < pass ? <Badge tone="warning">다시</Badge> : null}
            {solve && (open || (a.app === "listening" && !r.revoked_at && a.opens_on <= t)) && (
              <Link prefetch={false} href={to.learn({ assignment: a.id })} aria-label={open ? "풀기" : "복습"} className={buttonClass(passed || !open ? "default" : "primary", "tiny")}>
                <Play size={13} />
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}
