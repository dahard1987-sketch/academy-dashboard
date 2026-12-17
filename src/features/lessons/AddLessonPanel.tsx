"use client";
import { today, useFormDraft, type InsertResult, type Sent } from "@core";
import { Admonition, Button, Field, Input, SidePanel } from "@/components/ui";
import type { LessonInput } from "./api";

const EMPTY = { date: "", lesson_no: "", course: "", progress: "", homework: "", homework_due: "" };

/** LP 줄 추가. 닫아도 쓰던 내용은 남고, 취소하면 버린다 */
export function AddLessonPanel({ classId, add, onClose }: { classId: string; add: (i: LessonInput, sent?: Sent) => Promise<InsertResult>; onClose: () => void }) {
  const d = useFormDraft(`lesson-new|${classId}`, { ...EMPTY, date: today() }, (f, sent) => add({
    date: f.date, lesson_no: f.lesson_no ? Number(f.lesson_no) : null, course: f.course.trim() || null,
    progress: f.progress.trim() || null, homework: f.homework.trim() || null, homework_due: f.homework_due || null,
  }, sent));
  const { form: f, set } = d;
  const input = (k: keyof typeof EMPTY, type?: string) => <Input type={type} value={f[k]} disabled={d.saving} onChange={(e) => set({ [k]: e.target.value })} />;
  return (
    <SidePanel open onClose={onClose} title="LP 줄 추가"
      footer={<><Button disabled={d.saving} onClick={() => { d.drop(); onClose(); }}>취소</Button>
        <Button variant="primary" loading={d.saving} disabled={!f.date || !f.progress.trim()} onClick={async () => { if (await d.submit()) onClose(); }}>저장</Button></>}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="날짜">{input("date", "date")}</Field>
          <Field label="회차">{input("lesson_no", "number")}</Field>
        </div>
        <Field label="수업 구분">{input("course")}</Field>
        <Field label="진도">{input("progress")}</Field>
        <Field label="교재 숙제">{input("homework")}</Field>
        <Field label="숙제 마감">{input("homework_due", "date")}</Field>
        {d.error && <Admonition type="destructive" title={`저장 안 됨: ${d.error}`} />}
      </div>
    </SidePanel>
  );
}
