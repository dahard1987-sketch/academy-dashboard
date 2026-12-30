"use client";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { addDays, kstDate, termName, termRange, to, today } from "@core";
import { useClassHistory, type ClassStint } from "@entities/student";
import { TeacherLink } from "@entities/teacher";
import { LoadError, Skeleton } from "@ui";
import { ClassLink } from "./Link";

/** 끝 날짜(포함). 학기 끝을 넘지 않고, 아직 다니는 중이면 "" */
const endOf = (r: ClassStint) => {
  const last = addDays(termRange(r.term_id).end, -1);
  if (!r.ended_at) return last < today() ? last : "";
  const e = kstDate(r.ended_at);
  return e < last ? e : last;
};

/** 학생 화면 "수강 반": 학기별 반, 담임, 기간 */
export function ClassHistory({ id }: { id: string }) {
  const q = useClassHistory(id);
  if (q.isPending) return <div className="p-5"><Skeleton rows={3} /></div>;
  if (q.error && !q.data) return <LoadError onRetry={() => void q.refetch()} />;
  const rows = q.data ?? [];
  const terms = [...new Set(rows.map((r) => r.term_id))].sort((a, b) => termRange(b).start.localeCompare(termRange(a).start));
  return (
    <div className="divide-y">
      <div className="flex justify-end px-5 py-2">
        <Link href={to.books({ student: id, term: "all" })} prefetch={false} aria-label="교재" className="inline-flex h-[26px] items-center rounded-md border border-border-strong px-2 text-foreground-light hover:text-foreground"><BookOpen size={14} /></Link>
      </div>
      {terms.map((t) => (
        <div key={t} className="px-5 py-3">
          <p className="mb-1.5 text-xs text-foreground-lighter">{termName(t)}</p>
          <ul className="flex flex-col gap-1">
            {rows.filter((r) => r.term_id === t).map((r) => (
              <li key={r.id} className="flex flex-wrap items-baseline gap-x-3 text-sm">
                <ClassLink c={{ id: r.class_id, name: r.name }} className="text-foreground" />
                {r.teachers.map((t) => <TeacherLink key={t.id} t={t} className="text-foreground-light" />)}
                <span className="tabular text-xs text-foreground-lighter">{kstDate(r.started_at)} – {endOf(r)}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {!rows.length && <p className="px-5 py-6 text-center text-sm text-foreground-lighter">반 없음</p>}
    </div>
  );
}
