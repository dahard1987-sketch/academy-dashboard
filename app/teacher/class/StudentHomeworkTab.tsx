"use client";
import { useState } from "react";
import clsx from "clsx";
import { Plus, Trash2 } from "lucide-react";
import { Badge, Button, Chip, Field, Input } from "@/components/ui";
import { Skeleton } from "@/components/common";
import { supabase } from "@/lib/supabase";
import { addDays, mdLabel, today, useQuery } from "@/lib/data";
import type { TabProps } from "./types";

export type StudentHomework = { id: number; class_id: string | null; student_id: string; title: string; due_date: string | null; done: boolean; done_at: string | null; created_at: string };

export function StudentHomeworkTab({ cls, students }: TabProps) {
  const t = today();
  const ids = students.map((s) => s.id);
  const list = useQuery<StudentHomework[]>(() => supabase.from("student_homework").select("*").in("student_id", ids)
    .order("done").order("due_date", { ascending: true, nullsFirst: false }).returns<StudentHomework[]>(), [ids.join()]);
  const [adding, setAdding] = useState(false);
  const [showDone, setShowDone] = useState(false);

  const toggle = async (h: StudentHomework) => {
    const done = !h.done;
    list.setData((d) => (d ?? []).map((x) => (x.id === h.id ? { ...x, done } : x)));
    await supabase.from("student_homework").update({ done, done_at: done ? new Date().toISOString() : null }).eq("id", h.id);
  };
  const remove = async (h: StudentHomework) => {
    if (!confirm(`'${h.title}' 개별 숙제를 지울까요?`)) return;
    list.setData((d) => (d ?? []).filter((x) => x.id !== h.id));
    await supabase.from("student_homework").delete().eq("id", h.id);
  };

  if (list.loading) return <div className="p-6"><Skeleton rows={5} /></div>;
  const rows = (list.data ?? []).filter((h) => showDone || !h.done);
  const doneCount = (list.data ?? []).filter((h) => h.done).length;

  return (
    <section>
      <header className="flex flex-wrap items-center gap-2 border-b px-4 py-2 sm:px-6">
        <h2 className="text-sm text-foreground">개별 숙제</h2>
        <Chip selected={showDone} onClick={() => setShowDone((v) => !v)}>완료 {doneCount}개 보기</Chip>
        <Button className="ml-auto" onClick={() => setAdding((a) => !a)}><Plus />추가</Button>
      </header>
      {adding && <AddForm classId={cls.id} students={students} onDone={() => { setAdding(false); list.reload(); }} />}
      {students.map((s) => {
        const mine = rows.filter((h) => h.student_id === s.id);
        if (!mine.length) return null;
        return (
          <div key={s.id} className="border-b">
            <p className="px-4 pb-1 pt-3 text-xs text-foreground-lighter sm:px-6">{s.name_ko}</p>
            <ul>
              {mine.map((h) => {
                const late = !h.done && h.due_date != null && h.due_date < t;
                return (
                  <li key={h.id} className="flex items-center gap-3 px-4 py-1.5 hover:bg-surface-75 sm:px-6">
                    <button onClick={() => toggle(h)} aria-label={`${s.name_ko} ${h.title} 완료`} aria-pressed={h.done}
                      className={clsx("h-6 w-8 shrink-0 rounded-md border text-xs", h.done ? "border-success-500 bg-success/15 text-success-600" : "border-border-strong text-foreground-muted")}>
                      {h.done ? "O" : "-"}
                    </button>
                    <span className={clsx("min-w-0 flex-1 text-sm", h.done ? "text-foreground-lighter line-through" : "text-foreground")}>{h.title}</span>
                    {h.due_date && <Badge tone={late ? "destructive" : h.due_date === t ? "warning" : "default"}>{mdLabel(h.due_date)}{late ? " 지남" : ""}</Badge>}
                    {h.class_id && h.class_id !== cls.id && <span className="text-xs text-foreground-muted">다른 반</span>}
                    <button onClick={() => remove(h)} aria-label={`${h.title} 삭제`} className="text-foreground-muted hover:text-destructive-600"><Trash2 size={14} /></button>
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

function AddForm({ classId, students, onDone }: { classId: string; students: TabProps["students"]; onDone: () => void }) {
  const [sel, setSel] = useState<string[]>([]);
  const [title, setTitle] = useState("");
  const [due, setDue] = useState(addDays(today(), 2));
  const [saving, setSaving] = useState(false);
  const ok = sel.length > 0 && title.trim();
  const save = async () => {
    if (!ok) return;
    setSaving(true);
    await supabase.from("student_homework").insert(sel.map((sid) => ({ class_id: classId, student_id: sid, title: title.trim(), due_date: due || null })));
    setSaving(false);
    onDone();
  };
  return (
    <div className="space-y-3 border-b bg-surface-75 px-4 py-4 sm:px-6">
      <div>
        <p className="mb-1.5 text-xs text-foreground-light">학생 (여러 명 고를 수 있음)</p>
        <div className="flex flex-wrap gap-1.5">
          {students.map((s) => (
            <Chip key={s.id} selected={sel.includes(s.id)} onClick={() => setSel((x) => (x.includes(s.id) ? x.filter((y) => y !== s.id) : [...x, s.id]))}>{s.name_ko}</Chip>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <div className="min-w-[220px] flex-1"><Field label="숙제"><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="예: 단어 Day 5 재시험 준비" className="h-[30px] text-sm" /></Field></div>
        <Field label="마감 (비우면 없음)"><Input type="date" value={due} onChange={(e) => setDue(e.target.value)} className="h-[30px] text-sm" /></Field>
      </div>
      <div className="flex justify-end"><Button variant="primary" disabled={!ok} loading={saving} onClick={save}>저장</Button></div>
    </div>
  );
}
