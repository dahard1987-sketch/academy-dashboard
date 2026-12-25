"use client";
import { useState } from "react";
import clsx from "clsx";
import { Plus, Trash2 } from "lucide-react";
import { addDays, getDraft, mdLabel, today, useFormDraft, type InsertResult, type Sent } from "@core";
import { StudentLink } from "@entities/student";
import { LoadError, SaveFailed } from "@ui";
import { Skeleton } from "@/components/common";
import { Badge, Button, Chip, Field, Input } from "@/components/ui";
import { usePersonalHomework, type PersonalHw } from "./api";

type Student = { id: string; name_ko: string; name_en: string | null };
const formKey = (classId: string) => `personal-new|${classId}`;

/** 반 학생들의 개별 숙제 */
export function PersonalHomework({ classId, students }: { classId: string; students: Student[] }) {
  const t = today();
  const x = usePersonalHomework(classId, students.map((s) => s.id));
  const [adding, setAdding] = useState(() => !!getDraft(formKey(classId)));
  const [showDone, setShowDone] = useState(false);
  const [failed, setFailed] = useState<{ id: number; error: string }>();
  if (!students.length) return <p className="px-6 py-8 text-center text-sm text-foreground-lighter">학생 없음</p>;
  if (x.isPending) return <div className="p-6"><Skeleton rows={5} /></div>;
  if (!x.data) return <LoadError onRetry={() => void x.refetch()} />;
  // 저장된 완료 여부로 나눈다. 저장에 실패한 줄이 목록에서 사라지지 않게
  const rows = x.data.filter((h) => showDone || !h.done).sort((a, b) => Number(a.done) - Number(b.done));
  const remove = async (h: PersonalHw) => {
    if (!confirm(`'${h.title}' 개별 숙제 삭제`)) return;
    const error = await x.remove(h);
    setFailed(error ? { id: h.id, error } : undefined);
  };
  return (
    <section>
      <header className="flex flex-wrap items-center gap-2 border-b px-4 py-2 sm:px-6">
        <h2 className="text-sm text-foreground">개별 숙제</h2>
        <Chip selected={showDone} onClick={() => setShowDone((v) => !v)}>완료 {x.data.filter((h) => h.done).length}</Chip>
        <Button className="ml-auto" disabled={adding} onClick={() => setAdding(true)}><Plus />추가</Button>
      </header>
      {adding && <AddForm classId={classId} students={students} add={x.add} onClose={() => setAdding(false)} />}
      {students.map((s) => {
        const mine = rows.filter((h) => h.student_id === s.id);
        return mine.length > 0 && (
          <div key={s.id} className="border-b">
            <p className="px-4 pb-1 pt-3 text-xs text-foreground-lighter sm:px-6"><StudentLink s={s} /></p>
            <ul>
              {mine.map((h) => {
                const { done, error } = x.state(h);
                const late = !h.done && !!h.due_date && h.due_date < t;
                return (
                  <li key={h.id} className="flex items-center gap-3 px-4 py-1.5 hover:bg-surface-75 sm:px-6">
                    <button onClick={() => x.setDone(h, { done: !done })} aria-label={`${s.name_ko} ${h.title} 완료`} aria-pressed={done}
                      className={clsx("h-6 w-8 shrink-0 rounded-md border text-xs", done ? "border-success-500 bg-success/15 text-success-600" : "border-border-strong text-foreground-muted")}>
                      {done ? "O" : "-"}
                    </button>
                    <span className={clsx("min-w-0 flex-1 text-sm", h.done ? "text-foreground-lighter line-through" : "text-foreground")}>{h.title}</span>
                    {error && <span className="w-20 shrink-0"><SaveFailed error={error} onRetry={() => x.setDone(h, {})} label={`${s.name_ko} ${h.title}`} /></span>}
                    {failed?.id === h.id && <span role="alert" title={failed.error} className="shrink-0 text-xs text-destructive-600">삭제 안 됨</span>}
                    {h.due_date && <Badge tone={late ? "destructive" : !h.done && h.due_date === t ? "warning" : "default"}>{mdLabel(h.due_date)}{late ? " 지남" : ""}</Badge>}
                    {h.class_id && h.class_id !== classId && <span className="shrink-0 text-xs text-foreground-muted">다른 반</span>}
                    <button onClick={() => void remove(h)} aria-label={`${s.name_ko} ${h.title} 삭제`} className="text-foreground-muted hover:text-destructive-600"><Trash2 size={14} /></button>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
      {rows.length === 0 && !adding && <p className="px-6 py-8 text-center text-sm text-foreground-lighter">남은 개별 숙제 없음</p>}
    </section>
  );
}

function AddForm({ classId, students, add, onClose }: {
  classId: string; students: Student[]; add: (ids: string[], title: string, due: string | null, sent?: Sent) => Promise<InsertResult>; onClose: () => void;
}) {
  const here = (ids: string[]) => ids.filter((id) => students.some((s) => s.id === id)); // 그 사이 반을 나간 학생은 뺀다
  const d = useFormDraft(formKey(classId), { ids: [] as string[], title: "", due: addDays(today(), 2) }, (f, sent) => add(here(f.ids), f.title.trim(), f.due || null, sent));
  const { form: f, set } = d;
  return (
    <fieldset disabled={d.saving} className="space-y-3 border-b bg-surface-75 px-4 py-4 sm:px-6">
      <div role="group" aria-label="학생" className="flex flex-wrap gap-1.5">
        {students.map((s) => <Chip key={s.id} selected={f.ids.includes(s.id)} onClick={() => set({ ids: f.ids.includes(s.id) ? f.ids.filter((y) => y !== s.id) : [...f.ids, s.id] })}>{s.name_ko}{/* link-ok */}</Chip>)}
      </div>
      <div className="flex flex-wrap gap-2">
        <div className="min-w-[220px] flex-1"><Field label="숙제"><Input value={f.title} onChange={(e) => set({ title: e.target.value })} className="h-[30px] text-sm" /></Field></div>
        <Field label="마감"><Input type="date" value={f.due} onChange={(e) => set({ due: e.target.value })} className="h-[30px] text-sm" /></Field>
      </div>
      <div className="flex items-center justify-end gap-2">
        {d.error && <p role="alert" className="mr-auto text-xs text-destructive-600">저장 안 됨: {d.error}</p>}
        <Button onClick={() => { d.drop(); onClose(); }}>취소</Button>
        <Button variant="primary" disabled={!here(f.ids).length || !f.title.trim()} loading={d.saving} onClick={async () => { if (await d.submit()) onClose(); }}>저장</Button>
      </div>
    </fieldset>
  );
}
