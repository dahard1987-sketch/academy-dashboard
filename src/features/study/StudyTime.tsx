"use client";
import clsx from "clsx";
import { addDays, mdLabel, today } from "@core";
import { LoadError } from "@ui";
import { STUDY_SPAN, useStudyDays } from "./api";

const min = (ms: number) => Math.round(ms / 60_000);

/** 최근 2주 온라인 학습 시간: 학습한 날 평균과 날짜별 막대. 기록이 없으면 아무것도 */
export function StudyTime({ id }: { id: string }) {
  const q = useStudyDays(id);
  if (q.isError && !q.data) return <LoadError onRetry={() => void q.refetch()} />;
  if (!q.data?.length) return null;
  const by = new Map(q.data.map((d) => [d.day, d.ms]));
  const days = Array.from({ length: STUDY_SPAN }, (_, i) => addDays(today(), i + 1 - STUDY_SPAN));
  const max = Math.max(...q.data.map((d) => d.ms));
  const avg = q.data.reduce((a, d) => a + d.ms, 0) / q.data.length;
  return (
    <div className="flex items-end gap-6 border-b px-5 py-4">
      <div className="shrink-0">
        <p className="text-xs text-foreground-lighter">온라인 학습 하루 평균</p>
        <p className="tabular mt-1.5 text-base text-foreground">{min(avg) || "1 미만"}분</p>
      </div>
      <div className="flex h-10 min-w-0 flex-1 items-end gap-1">
        {days.map((d) => {
          const ms = by.get(d) ?? 0;
          return <span key={d} title={`${mdLabel(d)} ${min(ms)}분`} className={clsx("flex-1 rounded-sm", ms ? "bg-brand" : "bg-surface-300")} style={{ height: ms ? `${Math.max(12, (ms / max) * 100)}%` : 3 }} />;
        })}
      </div>
    </div>
  );
}
