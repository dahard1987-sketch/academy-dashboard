"use client";
import clsx from "clsx";
import { addDays, isDate, mdLabel, termRange, today, weekdayOf, ATT_LABEL } from "@core";
import { StudentLink } from "@entities/student";
import { LoadError, SaveFailed, Skeleton, Button, EmptyState, Input, Select } from "@ui";
import { useAttendanceDay, type Status } from "./api";

type Student = { id: string; name_ko: string; name_en: string | null };
const ORDER: Status[] = ["present", "late", "early_leave", "absent"];
const STYLE: Record<Status, string> = {
  present: "bg-success/15 text-success-600 border-success-500",
  late: "bg-warning/15 text-warning-600 border-warning-500",
  early_leave: "bg-brand/10 text-brand-600 border-brand-500",
  absent: "bg-destructive/10 text-destructive-600 border-destructive-500",
};

/** 그 반 학기의 수업일 목록 (오늘 기준 3주 전부터 1주 뒤까지, 다른 학기 반이면 가까운 쪽 끝) */
function classDates(days: number[], { start, end }: { start: string; end: string }) {
  const t = today(), at = t < start ? start : t >= end ? addDays(end, -1) : t, out: string[] = [];
  for (let i = -21; i <= 7; i++) { const d = addDays(at, i); if (d >= start && d < end && days.includes(weekdayOf(d))) out.push(d); }
  return out;
}

/** 반 출결. date는 링크로 들어온 날짜, 없으면 오늘이나 가장 최근 수업일 */
export function AttendanceBoard({ classId, term, days, students, me, date: asked, onDate }: {
  classId: string; term: string; days: number[]; students: Student[]; me: string; date?: string | null; onDate: (d: string) => void;
}) {
  const range = termRange(term), base = classDates(days, range);
  const date = isDate(asked) && asked >= range.start && asked < range.end ? asked : [...base].reverse().find((d) => d <= today()) ?? base[0];
  const a = useAttendanceDay(classId, date, me);
  const dates = [...new Set([...base, date, ...a.unsaved])].sort();
  const others = a.unsaved.filter((d) => d !== date).sort();
  // 그날 기록이 있는, 지금은 이 반이 아닌 학생
  const past = (a.data ?? []).flatMap((r) => (r.students && !students.some((s) => s.id === r.student_id) ? [r.students] : []));
  const list: Student[] = [...students, ...past];
  const ready = !!a.data && !a.isError;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 border-b px-4 py-2 sm:px-6">
        <Select aria-label="날짜" value={date} onChange={(e) => onDate(e.target.value)} className="h-[26px] w-44 text-xs">
          {dates.map((d) => <option key={d} value={d}>{[mdLabel(d), d === today() && "오늘", a.unsaved.includes(d) && "미저장"].filter(Boolean).join(", ")}</option>)}
        </Select>
        <Button disabled={!ready || a.saving} onClick={() => students.forEach((s) => { if (!a.cell(s.id).status) a.edit(s.id, { status: "present", reason: "" }); })}>빈 칸 모두 출석</Button>
        {ready && <span className="tabular text-xs text-foreground-lighter">{list.filter((s) => a.cell(s.id).status).length}/{list.length}</span>}
        {others.map((d) => <button key={d} onClick={() => onDate(d)} className="rounded bg-warning/15 px-1.5 text-xs leading-5 text-warning-600 hover:underline">{mdLabel(d)} 미저장</button>)}
        <Button variant="primary" className="ml-auto" onClick={() => void a.save()} loading={a.saving} disabled={!ready || !a.dirty}>저장</Button>
      </div>
      {a.isError ? <LoadError onRetry={() => void a.refetch()} /> : !a.data ? <div className="p-6"><Skeleton rows={5} /></div>
        : !list.length ? <div className="p-6"><EmptyState title="학생 없음" /></div> : (
          <ul className="divide-y">
            {list.map((s) => {
              const v = a.cell(s.id);
              const name = `${s.name_ko} ${mdLabel(date)} 출결`;
              return (
                <li key={s.id} className={clsx("flex flex-wrap items-center gap-3 px-4 py-2.5 sm:px-6", v.dirty && "bg-warning-200/40")}>
                  <span className="w-36 truncate text-sm text-foreground"><StudentLink s={s}>{s.name_ko}<span className="ml-1 text-xs text-foreground-lighter">{s.name_en}</span></StudentLink></span>
                  <div className="flex gap-1">
                    {ORDER.map((st) => (
                      <button key={st} aria-pressed={v.status === st} onClick={() => a.edit(s.id, { status: st, reason: st === "present" ? "" : v.reason })}
                        className={clsx("h-[26px] rounded-md border px-2.5 text-xs transition-colors",
                          v.status === st ? STYLE[st] : "border-border-strong bg-background-button text-foreground-lighter hover:text-foreground")}>
                        {ATT_LABEL[st]}
                      </button>
                    ))}
                  </div>
                  {v.status && v.status !== "present" && (
                    <Input aria-label={`${s.name_ko} 사유`} placeholder="사유" value={v.reason}
                      onChange={(e) => a.edit(s.id, { status: v.status!, reason: e.target.value })} className="h-[26px] min-w-[180px] flex-1 text-xs" />
                  )}
                  {v.conflict ? (
                    <span role="alert" className="flex items-center gap-2 text-xs text-warning-600">
                      현재 {[ATT_LABEL[v.conflict.status], v.conflict.reason].filter(Boolean).join(", ")}
                      <Button disabled={a.saving} onClick={() => void a.save(s.id)}>다시 저장</Button>
                    </span>
                  ) : v.error && <span className="w-24"><SaveFailed error={v.error} onRetry={() => void a.save()} label={name} /></span>}
                </li>
              );
            })}
          </ul>
        )}
    </div>
  );
}
