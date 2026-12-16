"use client";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { to, type StudentTab } from "@core";
import { LoadError } from "@ui";
import { Skeleton } from "@/components/common";
import { SidePanel, buttonClass } from "@/components/ui";
import { studentName } from "@/lib/data";
import { useStudent } from "./api";
import { StudentSummary } from "./Summary";

export const STUDENT_TABS: { value: StudentTab; label: string }[] = [
  { value: "overview", label: "개요" }, { value: "classes", label: "수강 반" }, { value: "attendance", label: "출결" }, { value: "homework", label: "숙제" },
  { value: "words", label: "단어시험" }, { value: "credits", label: "크레딧" }, { value: "reading", label: "독서" }, { value: "notes", label: "상담" },
];

/** 이름을 눌렀을 때의 옆 패널. 기능 블록(단어시험 등)은 children으로 꽂는다 */
export function StudentPeek({ id, onClose, children }: { id: string; onClose: () => void; children?: React.ReactNode }) {
  const q = useStudent(id);
  const d = q.data;
  return (
    <SidePanel open onClose={onClose} title={d ? studentName(d.student) : "학생"} description={d ? [d.student.grade, d.student.school].filter(Boolean).join(", ") || undefined : undefined}
      footer={<Link href={to.student(id)} className={buttonClass("default", "tiny")}><ExternalLink />학생 화면</Link>}>
      {q.isPending ? <Skeleton rows={6} /> : q.error && !d ? <LoadError onRetry={() => void q.refetch()} /> : !d ? <p className="text-sm text-foreground-lighter">학생 없음</p> : (
        <div className="space-y-5">
          <nav aria-label="학생 화면 바로 가기" className="flex flex-wrap gap-1.5">
            {STUDENT_TABS.slice(1).map((t) => <Link key={t.value} prefetch={false} href={to.student(id, t.value)} className={buttonClass("default", "tiny")}>{t.label}</Link>)}
          </nav>
          <StudentSummary id={id} />
          {children}
        </div>
      )}
    </SidePanel>
  );
}
