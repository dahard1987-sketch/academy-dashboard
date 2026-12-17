"use client";
import clsx from "clsx";
import { kstDate, mdLabel } from "@core";
import { StudentLink } from "@entities/student";
import { LoadError, SaveFailed } from "@ui";
import { Skeleton } from "@/components/common";
import { EmptyState, SidePanel } from "@/components/ui";
import { HW_LABEL, type LessonItem } from "@/lib/data";
import type { Completion, useHomeworkRecords } from "./api";

const STYLE: Record<Completion, string> = {
  done: "bg-success/15 text-success-600 border-success-500",
  partial: "bg-warning/15 text-warning-600 border-warning-500",
  none: "bg-destructive/10 text-destructive-600 border-destructive-500",
};

/** 교재 숙제 하나의 학생별 확인. item이 없으면 지워졌거나 다른 반의 숙제다 */
export function LessonCheckPanel({ item, students, records, me, onClose }: {
  item?: LessonItem; students: { id: string; name_ko: string; name_en: string | null }[];
  records: ReturnType<typeof useHomeworkRecords>; me: string; onClose: () => void;
}) {
  return (
    <SidePanel open onClose={onClose} title="교재 숙제" description={item && [item.homework, item.homework_due && `마감 ${mdLabel(item.homework_due)}`].filter(Boolean).join(", ")}>
      {!item ? <EmptyState title="숙제 없음" /> : records.isPending ? <Skeleton /> : !records.data ? <LoadError onRetry={() => void records.refetch()} /> : (
        <ul className="divide-y rounded-md border">
          {students.map((s) => {
            const c = records.cell(item.id, s.id);
            const late = c.recorded_at && item.homework_due && kstDate(c.recorded_at) > item.homework_due;
            return (
              <li key={s.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
                <span className="min-w-0 flex-1 truncate text-sm text-foreground"><StudentLink s={s} />{late && <span className="ml-1.5 text-xs text-foreground-lighter">늦게 입력</span>}</span>
                {(Object.keys(HW_LABEL) as Completion[]).map((k) => (
                  <button key={k} onClick={() => records.save(item.id, s.id, me, { completion: k })} aria-label={`${s.name_ko} ${HW_LABEL[k]}`} aria-pressed={c.completion === k}
                    className={clsx("h-[26px] rounded-md border px-2 text-xs", c.completion === k ? STYLE[k] : "border-border-strong text-foreground-lighter hover:text-foreground")}>
                    {HW_LABEL[k]}
                  </button>
                ))}
                {c.error && <SaveFailed error={c.error} onRetry={() => records.save(item.id, s.id, me, {})} label={`${s.name_ko} 숙제`} />}
              </li>
            );
          })}
        </ul>
      )}
    </SidePanel>
  );
}
