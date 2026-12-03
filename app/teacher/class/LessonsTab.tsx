"use client";
import { useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { Check, Plus } from "lucide-react";
import { Admonition, Badge, Button, Field, Input, SidePanel } from "@/components/ui";
import { Skeleton } from "@/components/common";
import { supabase } from "@/lib/supabase";
import {
  Assessment, AssessmentResult, HW_LABEL, HomeworkRecord, LessonItem, mdLabel, today, useQuery,
} from "@/lib/data";
import type { TabProps } from "./types";

type ExamPeriod = { id: number; class_id: string; start_date: string; end_date: string; note: string | null };
const HW_STYLE: Record<HomeworkRecord["completion"], string> = {
  done: "bg-success/15 text-success-600 border-success-500",
  partial: "bg-warning/15 text-warning-600 border-warning-500",
  none: "bg-destructive/10 text-destructive-600 border-destructive-500",
};

export function LessonsTab({ cls, students, me }: TabProps) {
  const items = useQuery<LessonItem[]>(() => supabase.from("lesson_items").select("*").eq("class_id", cls.id).order("date").order("id").returns<LessonItem[]>(), [cls.id]);
  const records = useQuery<{ lesson_item_id: number }[]>(() => supabase.from("homework_records").select("lesson_item_id")
    .in("lesson_item_id", (items.data ?? []).map((i) => i.id)), [items.data]);
  const exams = useQuery<ExamPeriod[]>(() => supabase.from("class_exam_periods").select("*").eq("class_id", cls.id).returns<ExamPeriod[]>(), [cls.id]);
  const assessments = useQuery<Assessment[]>(() => supabase.from("assessments").select("*").eq("class_id", cls.id).order("date").returns<Assessment[]>(), [cls.id]);
  const [hw, setHw] = useState<LessonItem>();
  const [asmt, setAsmt] = useState<Assessment>();
  const [adding, setAdding] = useState(false);

  const recCount = useMemo(() => {
    const m = new Map<number, number>();
    for (const r of records.data ?? []) m.set(r.lesson_item_id, (m.get(r.lesson_item_id) ?? 0) + 1);
    return m;
  }, [records.data]);
  const byDate = useMemo(() => {
    const m = new Map<string, LessonItem[]>();
    for (const i of items.data ?? []) m.set(i.date, [...(m.get(i.date) ?? []), i]);
    return [...m.entries()];
  }, [items.data]);
  const t = today();
  const activeExam = (exams.data ?? []).find((e) => e.start_date <= t && t <= e.end_date);

  const saveActual = async (item: LessonItem, patch: Partial<LessonItem>) => {
    items.setData((d) => d?.map((x) => (x.id === item.id ? { ...x, ...patch } : x)) ?? null);
    await supabase.from("lesson_items").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", item.id);
  };

  if (items.loading) return <div className="p-6"><Skeleton rows={8} /></div>;
  return (
    <div className="pb-10">
      <div className="flex flex-wrap items-center gap-2 border-b px-4 py-2 sm:px-6">
        <ExamPeriodControl cls={cls.id} periods={exams.data ?? []} reload={exams.reload} />
        <Button variant="primary" className="ml-auto" onClick={() => setAdding(true)}><Plus />LP 줄 추가</Button>
      </div>
      {activeExam && <div className="px-4 pt-4 sm:px-6"><Admonition type="note" title={`내신 대비 기간 · ${mdLabel(activeExam.start_date)} ~ ${mdLabel(activeExam.end_date)}`} /></div>}

      {(assessments.data ?? []).length > 0 && (
        <div className="flex flex-wrap gap-2 px-4 pt-4 sm:px-6">
          {(assessments.data ?? []).map((a) => (
            <button key={a.id} onClick={() => setAsmt(a)} className="rounded-md border bg-surface-100 px-3 py-1.5 text-left text-xs hover:bg-surface-200">
              <span className="text-foreground">{a.title}</span> <span className="tabular text-foreground-lighter">{mdLabel(a.date)}</span>
            </button>
          ))}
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
              {byDate.map(([date, list]) => list.map((i, k) => {
                const n = recCount.get(i.id) ?? 0;
                const overdue = i.homework && i.homework_due && i.homework_due <= t && n < students.length;
                return (
                  <tr key={i.id} className={clsx(date === t && "bg-brand-200")}>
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
                        <button onClick={() => saveActual(i, { actual_done: !i.actual_done })} aria-label="진도 완료"
                          className={clsx("mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded border", i.actual_done ? "border-brand bg-brand text-white" : "border-border-stronger")}>
                          {i.actual_done && <Check size={12} />}
                        </button>
                        <ActualInput value={i.actual_progress ?? ""} onSave={(v) => saveActual(i, { actual_progress: v || null })} />
                      </div>
                    </td>
                    <td className="max-w-[240px] whitespace-pre-line border-b px-3 py-2 align-top text-foreground-light">
                      {i.homework ?? <span className="text-foreground-muted">-</span>}
                      {i.homework_due && <span className="tabular block text-xs text-foreground-lighter">마감 {mdLabel(i.homework_due)}</span>}
                    </td>
                    <td className="whitespace-nowrap border-b px-3 py-2 align-top">
                      {i.homework ? (
                        <button onClick={() => setHw(i)} className="text-xs">
                          {overdue ? <Badge tone="destructive">미입력 {n}/{students.length}</Badge> : <Badge tone={n >= students.length ? "success" : "default"}>{n}/{students.length}</Badge>}
                        </button>
                      ) : null}
                    </td>
                  </tr>
                );
              }))}
            </tbody>
          </table>
        </div>
      )}

      <HomeworkPanel item={hw} students={students} me={me.user_id} onClose={() => { setHw(undefined); records.reload(); }} />
      <AssessmentPanel a={asmt} students={students} onClose={() => { setAsmt(undefined); assessments.reload(); }} />
      <AddLessonPanel open={adding} classId={cls.id} onClose={(changed) => { setAdding(false); if (changed) items.reload(); }} />
    </div>
  );
}

function ActualInput({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  return <Input aria-label="실제 진도" value={v} placeholder="실제로 나간 범위" onChange={(e) => setV(e.target.value)} onBlur={() => v !== value && onSave(v)} className="h-[26px] text-xs" />;
}

function HomeworkPanel({ item, students, me, onClose }: { item?: LessonItem; students: TabProps["students"]; me: string; onClose: () => void }) {
  const recs = useQuery<HomeworkRecord[]>(() => supabase.from("homework_records").select("*").eq("lesson_item_id", item?.id ?? -1).returns<HomeworkRecord[]>(), [item?.id]);
  const set = async (sid: string, completion: HomeworkRecord["completion"]) => {
    if (!item) return;
    recs.setData((d) => [...(d ?? []).filter((r) => r.student_id !== sid), { lesson_item_id: item.id, student_id: sid, completion, recorded_at: new Date().toISOString() }]);
    await supabase.from("homework_records").upsert({ lesson_item_id: item.id, student_id: sid, completion, recorded_by: me, recorded_at: new Date().toISOString() });
  };
  return (
    <SidePanel open={!!item} onClose={onClose} title="교재 숙제" description={item ? `${item.homework ?? ""}${item.homework_due ? ` · 마감 ${mdLabel(item.homework_due)}` : ""}` : undefined}>
      {recs.loading ? <Skeleton /> : (
        <ul className="divide-y rounded-md border">
          {students.map((s) => {
            const r = (recs.data ?? []).find((x) => x.student_id === s.id);
            const late = r && item?.homework_due && r.recorded_at.slice(0, 10) > item.homework_due;
            return (
              <li key={s.id} className="flex items-center gap-2 px-3 py-2">
                <span className="min-w-0 flex-1 truncate text-sm text-foreground">{s.name_ko}{late && <span className="ml-1 text-xs text-foreground-lighter">(늦게 입력)</span>}</span>
                {(Object.keys(HW_LABEL) as HomeworkRecord["completion"][]).map((c) => (
                  <button key={c} onClick={() => set(s.id, c)} aria-pressed={r?.completion === c}
                    className={clsx("h-[26px] rounded-md border px-2 text-xs", r?.completion === c ? HW_STYLE[c] : "border-border-strong text-foreground-lighter hover:text-foreground")}>
                    {HW_LABEL[c]}
                  </button>
                ))}
              </li>
            );
          })}
        </ul>
      )}
    </SidePanel>
  );
}

function AssessmentPanel({ a, students, onClose }: { a?: Assessment; students: TabProps["students"]; onClose: () => void }) {
  const res = useQuery<AssessmentResult[]>(() => supabase.from("assessment_results").select("*").eq("assessment_id", a?.id ?? -1).returns<AssessmentResult[]>(), [a?.id]);
  const [max, setMax] = useState("");
  useEffect(() => setMax(a?.max_score?.toString() ?? ""), [a]);
  const saveMax = async () => { if (a) await supabase.from("assessments").update({ max_score: max === "" ? null : Number(max) }).eq("id", a.id); };
  const setScore = async (sid: string, v: string) => {
    if (!a) return;
    await supabase.from("assessment_results").upsert({ assessment_id: a.id, student_id: sid, score: v === "" ? null : Number(v) });
  };
  return (
    <SidePanel open={!!a} onClose={onClose} title={a?.title ?? ""} description={a ? mdLabel(a.date) : undefined}>
      <Field label="만점"><Input type="number" inputMode="decimal" value={max} onChange={(e) => setMax(e.target.value)} onBlur={saveMax} /></Field>
      <ul className="mt-5 divide-y rounded-md border">
        {students.map((s) => (
          <li key={s.id} className="flex items-center gap-3 px-3 py-2">
            <span className="min-w-0 flex-1 truncate text-sm text-foreground">{s.name_ko}</span>
            <Input aria-label={`${s.name_ko} 점수`} type="number" inputMode="decimal" className="h-[26px] w-24 text-right text-xs"
              defaultValue={(res.data ?? []).find((r) => r.student_id === s.id)?.score ?? ""} key={`${a?.id}-${s.id}-${res.data?.length}`}
              onBlur={(e) => setScore(s.id, e.target.value)} />
          </li>
        ))}
      </ul>
    </SidePanel>
  );
}

function ExamPeriodControl({ cls, periods, reload }: { cls: string; periods: { id: number; start_date: string; end_date: string }[]; reload: () => void }) {
  const p = periods[0];
  const [s, setS] = useState(p?.start_date ?? ""); const [e, setE] = useState(p?.end_date ?? "");
  useEffect(() => { setS(p?.start_date ?? ""); setE(p?.end_date ?? ""); }, [p]);
  const save = async () => {
    if (!s || !e) { if (p) { await supabase.from("class_exam_periods").delete().eq("id", p.id); reload(); } return; }
    if (p) await supabase.from("class_exam_periods").update({ start_date: s, end_date: e, note: null }).eq("id", p.id);
    else await supabase.from("class_exam_periods").insert({ class_id: cls, start_date: s, end_date: e });
    reload();
  };
  return (
    <span className="flex items-center gap-1.5 text-xs text-foreground-lighter">
      내신 대비
      <Input type="date" aria-label="내신 대비 시작" value={s} onChange={(x) => setS(x.target.value)} onBlur={save} className="h-[26px] w-36 text-xs" />
      ~
      <Input type="date" aria-label="내신 대비 종료" value={e} onChange={(x) => setE(x.target.value)} onBlur={save} className="h-[26px] w-36 text-xs" />
    </span>
  );
}

function AddLessonPanel({ open, classId, onClose }: { open: boolean; classId: string; onClose: (changed: boolean) => void }) {
  const empty = { date: today(), lesson_no: "", course: "", progress: "", homework: "", homework_due: "" };
  const [f, setF] = useState(empty);
  const [err, setErr] = useState<string>();
  const save = async () => {
    const { error } = await supabase.from("lesson_items").insert({
      class_id: classId, date: f.date, lesson_no: f.lesson_no ? Number(f.lesson_no) : null, course: f.course || null,
      progress: f.progress || null, homework: f.homework || null, homework_due: f.homework_due || null,
    });
    if (error) { setErr(error.message); return; }
    setF(empty); onClose(true);
  };
  return (
    <SidePanel open={open} onClose={() => onClose(false)} title="LP 줄 추가"
      footer={<><Button onClick={() => onClose(false)}>취소</Button><Button variant="primary" onClick={save} disabled={!f.date || !f.progress}>저장</Button></>}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="날짜"><Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
          <Field label="회차"><Input type="number" value={f.lesson_no} onChange={(e) => setF({ ...f, lesson_no: e.target.value })} /></Field>
        </div>
        <Field label="수업 구분"><Input value={f.course} placeholder="문법 · 독해 · Writing …" onChange={(e) => setF({ ...f, course: e.target.value })} /></Field>
        <Field label="진도"><Input value={f.progress} onChange={(e) => setF({ ...f, progress: e.target.value })} /></Field>
        <Field label="교재 숙제"><Input value={f.homework} onChange={(e) => setF({ ...f, homework: e.target.value })} /></Field>
        <Field label="숙제 마감"><Input type="date" value={f.homework_due} onChange={(e) => setF({ ...f, homework_due: e.target.value })} /></Field>
        {err && <Admonition type="destructive" title={err} />}
      </div>
    </SidePanel>
  );
}
