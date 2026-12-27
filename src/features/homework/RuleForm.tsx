"use client";
import { useState } from "react";
import { DAY_LABEL, mdLabel, today, useFormDraft, type InsertResult, type Sent } from "@core";
import { Badge, Button, Chip, Field, Input } from "@ui";
import { isHoliday } from "@features/calendar";
import type { RuleInput } from "./api";
import { KIND_LABEL, type HwContext, type HwRule } from "./occurrences";

export const ruleKey = (classId: string) => `rule-new|${classId}`;
const FIELD = "h-[30px] text-sm";

export function RuleForm({ classId, courses, holidays, add, onClose }: {
  classId: string; courses: string[]; holidays: HwContext["holidays"]; add: (r: RuleInput, sent?: Sent) => Promise<InsertResult>; onClose: () => void;
}) {
  const empty = { title: "", kind: "weekday" as HwRule["kind"], weekdays: [2], course: courses[0] ?? "", dates: [] as string[], start: today(), end: "" };
  const d = useFormDraft(ruleKey(classId), empty, (f, sent) => {
    const picked = f.kind === "dates";
    return add({
      title: f.title.trim(), kind: f.kind, weekdays: f.kind === "weekday" ? f.weekdays : null, course: f.kind === "course" ? f.course.trim() : null,
      dates: picked ? f.dates : null, start_date: picked ? f.dates[0] : f.start, end_date: picked ? null : f.end || null,
    }, sent);
  });
  const { form: f, set } = d;
  const [day, setDay] = useState(today());
  const wrong = !!f.end && f.end < f.start;
  const ok = !!f.title.trim() && (f.kind === "dates" ? f.dates.length > 0 : !!f.start && !wrong)
    && (f.kind !== "weekday" || f.weekdays.length > 0) && (f.kind !== "course" || !!f.course.trim());
  return (
    <fieldset disabled={d.saving} className="space-y-3 border-b bg-surface-75 px-4 py-4 sm:px-6">
      <Field label="숙제"><Input value={f.title} onChange={(e) => set({ title: e.target.value })} className={FIELD} /></Field>
      <div className="flex flex-wrap gap-1.5">
        {(Object.keys(KIND_LABEL) as HwRule["kind"][]).map((k) => <Chip key={k} selected={f.kind === k} onClick={() => set({ kind: k })}>{KIND_LABEL[k]}</Chip>)}
      </div>
      {f.kind === "weekday" && (
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5, 6].map((w) => (
            <Chip key={w} selected={f.weekdays.includes(w)} onClick={() => set({ weekdays: f.weekdays.includes(w) ? f.weekdays.filter((y) => y !== w) : [...f.weekdays, w].sort() })}>{DAY_LABEL[w]}</Chip>
          ))}
        </div>
      )}
      {f.kind === "course" && (
        <Field label="과목">
          <Input list="hw-courses" value={f.course} onChange={(e) => set({ course: e.target.value })} className={FIELD} />
          <datalist id="hw-courses">{courses.map((c) => <option key={c} value={c} />)}</datalist>
        </Field>
      )}
      {f.kind === "dates" ? (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Input type="date" aria-label="고를 날짜" value={day} invalid={isHoliday(holidays, day)} onChange={(e) => setDay(e.target.value)} className={FIELD} />
            <Button disabled={!day || isHoliday(holidays, day)} onClick={() => set({ dates: [...new Set([...f.dates, day])].sort() })}>날짜 넣기</Button>
          </div>
          <div className="flex flex-wrap gap-1">
            {f.dates.map((x) => <button key={x} aria-label={`${mdLabel(x)} 빼기`} onClick={() => set({ dates: f.dates.filter((y) => y !== x) })}><Badge>{mdLabel(x)} ×</Badge></button>)}
          </div>
        </div>
      ) : (
        <div className="flex gap-2">
          <Field label="시작"><Input type="date" value={f.start} onChange={(e) => set({ start: e.target.value })} className={FIELD} /></Field>
          <Field label="끝"><Input type="date" value={f.end} invalid={wrong} onChange={(e) => set({ end: e.target.value })} className={FIELD} /></Field>
        </div>
      )}
      <div className="flex items-center justify-end gap-2">
        {d.error && <p role="alert" className="mr-auto text-xs text-destructive-600">저장 안 됨: {d.error}</p>}
        <Button onClick={() => { d.drop(); onClose(); }}>취소</Button>
        <Button variant="primary" disabled={!ok} loading={d.saving} onClick={async () => { if (await d.submit()) onClose(); }}>저장</Button>
      </div>
    </fieldset>
  );
}
