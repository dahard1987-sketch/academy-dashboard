"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { Check, Plus } from "lucide-react";
import { mdLabel, to, today } from "@core";
import { LoadError, SaveFailed, Skeleton, Badge, Button, Input } from "@ui";
import { AddLessonPanel } from "./AddLessonPanel";
import { AssessmentPanel } from "./AssessmentPanel";
import { ExamPeriodControl } from "./ExamPeriodControl";
import { useAssessments, type LessonItem, type useLessons } from "./api";

type Student = { id: string; name_ko: string; name_en: string | null };

/**
 * 반 LP 표. 숙제 확인은 다른 기능이라 기록 수(count)와 여는 동작(onOpen)만 받는다.
 * count가 없으면 기록 수를 모르는 상태다. focus는 링크로 들어온 줄
 */
export function LessonsBoard({ classId, students, lessons, count, onOpen, focus }: {
  classId: string; students: Student[]; lessons: ReturnType<typeof useLessons>;
  count?: (lessonId: number) => number; onOpen: (i: LessonItem) => void; focus?: number;
}) {
  const assessments = useAssessments(classId);
  const [asmt, setAsmt] = useState<number>();
  const [adding, setAdding] = useState(false);
  const row = useRef<HTMLTableRowElement>(null);
  const ready = !!lessons.data;
  useEffect(() => { if (ready && focus) row.current?.scrollIntoView({ block: "center" }); }, [ready, focus]);
  const byDate = useMemo(() => {
    const m = new Map<string, LessonItem[]>();
    for (const i of lessons.data ?? []) m.set(i.date, [...(m.get(i.date) ?? []), i]);
    return [...m.entries()];
  }, [lessons.data]);
  const t = today();
  const picked = assessments.data?.find((a) => a.id === asmt);

  if (lessons.isPending) return <div className="p-6"><Skeleton rows={8} /></div>;
  if (!lessons.data) return <LoadError onRetry={() => void lessons.refetch()} />;
  return (
    <div className="pb-10">
      <div className="flex flex-wrap items-center gap-2 border-b px-4 py-2 sm:px-6">
        <ExamPeriodControl classId={classId} />
        <Button variant="primary" className="ml-auto" onClick={() => setAdding(true)}><Plus />LP 줄 추가</Button>
      </div>

      {!assessments.data && assessments.isError ? <LoadError onRetry={() => void assessments.refetch()} /> : !!assessments.data?.length && (
        <div className="flex flex-wrap gap-2 px-4 py-4 sm:px-6">
          {assessments.data.map((a) => {
            const look = "rounded-md border bg-surface-100 px-3 py-1.5 text-left text-xs hover:bg-surface-200";
            const text = <><span className="text-foreground">{a.title}</span> <span className="tabular text-foreground-lighter">{mdLabel(a.date)}</span></>;
            // 문항별로 채점하는 평가는 성적 탭에서 입력한다
            return a.exam_papers?.length ? <Link key={a.id} href={to.class(classId, { tab: "scores", exam: a.id })} className={look}>{text}</Link>
              : <button key={a.id} onClick={() => setAsmt(a.id)} className={look}>{text}</button>;
          })}
        </div>
      )}

      {byDate.length === 0 ? <p className="px-6 py-10 text-center text-sm text-foreground-lighter">LP 없음</p> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] border-separate border-spacing-0 text-sm">
            <thead className="sticky top-0 z-10">
              <tr className="text-left text-xs text-foreground-lighter">
                {["날짜", "구분", "계획", "실제", "교재 숙제", "기록"].map((h) => <th key={h} className="h-9 border-b bg-surface-75 px-3 font-normal">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {byDate.map(([date, list]) => list.map((saved, k) => {
                const { item: i, error } = lessons.row(saved);
                const n = count?.(i.id);
                const overdue = n != null && !!i.homework_due && i.homework_due <= t && n < students.length;
                return (
                  <tr key={i.id} ref={i.id === focus ? row : undefined} className={clsx(date === t && "bg-brand-200", i.id === focus && "[&>td]:bg-brand-200")}>
                    {k === 0 && (
                      <td rowSpan={list.length} className="whitespace-nowrap border-b px-3 py-2 align-top text-foreground">
                        <span className="tabular">{mdLabel(date)}</span>
                        {i.lesson_no != null && <span className="block text-xs text-foreground-lighter">{i.lesson_no}회차</span>}
                      </td>
                    )}
                    <td className="whitespace-nowrap border-b px-3 py-2 align-top text-xs text-foreground-light">{i.course ?? ""}</td>
                    <td className="max-w-[300px] whitespace-pre-line border-b px-3 py-2 align-top text-foreground">{i.progress}</td>
                    <td className="min-w-[200px] border-b px-3 py-2 align-top">
                      <div className="flex items-start gap-1.5">
                        <button onClick={() => lessons.saveActual(i.id, { actual_done: !i.actual_done })} aria-label={`${mdLabel(date)} ${i.course ?? ""} 진도 완료`} aria-pressed={i.actual_done}
                          className={clsx("mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded border", i.actual_done ? "border-brand bg-brand text-white" : "border-border-stronger")}>
                          {i.actual_done && <Check size={12} />}
                        </button>
                        <ActualInput value={i.actual_progress ?? ""} label={`${mdLabel(date)} ${i.course ?? ""} 실제 진도`} onSave={(v) => lessons.saveActual(i.id, { actual_progress: v || null })} />
                      </div>
                      {error && <SaveFailed error={error} onRetry={() => lessons.saveActual(i.id, {})} label={`${mdLabel(date)} 실제 진도`} />}
                    </td>
                    <td className="max-w-[240px] whitespace-pre-line border-b px-3 py-2 align-top text-foreground-light">
                      {i.homework ?? <span className="text-foreground-muted">-</span>}
                      {i.homework_due && <span className="tabular block text-xs text-foreground-lighter">마감 {mdLabel(i.homework_due)}</span>}
                    </td>
                    <td className="whitespace-nowrap border-b px-3 py-2 align-top">
                      {i.homework && (
                        <button onClick={() => onOpen(i)} aria-label={`${mdLabel(date)} ${i.homework} 확인`} className="text-xs">
                          <Badge tone={overdue ? "destructive" : n != null && n >= students.length ? "success" : "default"}>{overdue && "미입력 "}{n ?? "…"}/{students.length}</Badge>
                        </button>
                      )}
                    </td>
                  </tr>
                );
              }))}
            </tbody>
          </table>
        </div>
      )}

      {picked && <AssessmentPanel key={picked.id} a={picked} students={students} onClose={() => setAsmt(undefined)} />}
      {adding && <AddLessonPanel classId={classId} add={lessons.add} onClose={() => setAdding(false)} />}
    </div>
  );
}

function ActualInput({ value, label, onSave }: { value: string; label: string; onSave: (v: string) => void }) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  return <Input aria-label={label} value={v} onChange={(e) => setV(e.target.value)} onBlur={() => v !== value && onSave(v)} className="h-[26px] text-xs" />;
}
