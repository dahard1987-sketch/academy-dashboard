"use client";
import Link from "next/link";
import clsx from "clsx";
import { useQuery } from "@tanstack/react-query";
import { mdLabel, to, today } from "@core";
import { LoadError } from "@ui";
import { Skeleton } from "@/components/common";
import { Badge } from "@/components/ui";
import { HW_LABEL } from "@/lib/data";
import { StudentAssignments } from "@features/learning";
import { StudentVocab } from "@features/vocab";
import { fetchStudentHomework, type StudentHw } from "./api";

const TONE = { done: "success", partial: "warning", none: "destructive" } as const;

const link = (h: StudentHw) => h.class_id && to.class(h.class_id,
  h.kind === "lesson" ? { tab: "lessons", lesson: h.id } : h.kind === "class" ? { tab: "extra", date: h.date! } : { tab: "personal" });

/** 학생 한 명의 교재, 반, 개별 숙제를 날짜순 한 목록으로. 보기만 한다. staff면 누르면 반의 그 숙제로 간다 */
export function StudentHomework({ id, staff, limit, solve }: { id: string; staff?: boolean; limit?: number; solve?: boolean }) {
  return <><StudentVocab id={id} learn={solve} /><StudentAssignments id={id} solve={solve} /><HomeworkList id={id} staff={staff} limit={limit} /></>;
}

function HomeworkList({ id, staff, limit }: { id: string; staff?: boolean; limit?: number }) {
  const t = today();
  const q = useQuery({ queryKey: ["student", id, "homework", t], queryFn: () => fetchStudentHomework(id, t) });
  if (q.isPending) return <div className="p-5"><Skeleton rows={4} /></div>;
  if (!q.data) return <LoadError onRetry={() => void q.refetch()} />;
  if (!q.data.length) return <p className="px-5 py-6 text-center text-sm text-foreground-lighter">숙제 없음</p>;
  return (
    <ul className="divide-y">
      {q.data.slice(0, limit).map((h) => {
        const past = !!h.date && h.date < t;
        const href = staff && link(h);
        return (
          <li key={`${h.kind}${h.id}${h.date}`} className="flex items-start gap-3 px-5 py-2.5 text-sm">
            <span className={clsx("tabular w-20 shrink-0 pt-0.5 text-xs", h.date === t ? "text-brand-600" : "text-foreground-light")}>{h.date ? mdLabel(h.date) : ""}</span>
            <span className="min-w-0 flex-1 whitespace-pre-line text-foreground">
              {href ? <Link prefetch={false} href={href} className="underline-offset-2 hover:underline">{h.title}</Link> : h.title}
              <span className="block text-xs text-foreground-lighter">{h.sub}</span>
            </span>
            {h.status ? <Badge tone={TONE[h.status]}>{HW_LABEL[h.status]}</Badge>
              : !past ? null : h.kind === "personal" ? <Badge tone="destructive">마감 지남</Badge> : <Badge>확인 전</Badge>}
          </li>
        );
      })}
    </ul>
  );
}
