"use client";
import { useState } from "react";
import { ChevronDown, ChevronRight, Eye, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { addDays, mdLabel, to, today, type Student } from "@core";
import { LoadError, Skeleton, Admonition, Badge, Button, Card, CardHeader, Input, Select } from "@ui";
import { StudentLink } from "@entities/student";
import { bestOf, progressOf, useAssignmentActions, useClassAssignments, type ClassAssignment } from "./api";

/** app이 없으면 문법. fixed면 문항 수를 바꾸지 못한다(회차 전체를 푼다) */
export type ActivityOption = { app?: "listening"; fixed?: boolean; key: string; label: string; group?: string; contentVersion: number; maxQuestions: number; defaults: { version: 1; questionCount: number; passCorrect: number; params?: Record<string, unknown> } };

/** 앱이 달라도 활동 이름이 같을 수 있다 */
const idOf = (a: ActivityOption) => `${a.app ?? "grammar"}:${a.key}`;

/** 반 숙제 탭의 온라인 과제: 배정 목록과 진행, 새 과제 */
export function AssignPanel({ classId, students, activities }: { classId: string; students: Student[]; activities: ActivityOption[] }) {
  const q = useClassAssignments(classId);
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<number>();
  const act = useAssignmentActions(classId);
  const [err, setErr] = useState<string>();
  const label = (a: ClassAssignment) => activities.find((x) => idOf(x) === `${a.app}:${a.activity}`)?.label ?? a.activity;
  const remove = async (a: ClassAssignment) => {
    if (!confirm(`${a.title} 삭제`)) return;
    setErr(await act.remove(a.id));
  };
  return (
    <Card>
      <CardHeader title="온라인 과제" action={<Button size="tiny" aria-label="과제 추가" onClick={() => setAdding((x) => !x)}><Plus size={14} /></Button>} />
      {err && <Admonition type="destructive" title={err} className="m-4" />}
      {adding && <NewForm classId={classId} activities={activities} onDone={() => setAdding(false)} />}
      {q.isPending ? <div className="p-4"><Skeleton rows={2} /></div> : !q.data ? <LoadError onRetry={() => void q.refetch()} /> : (
        <ul className="divide-y">
          {q.data.map((a) => {
            const p = progressOf(a);
            const shut = a.due_on < today();
            return (
              <li key={a.id} className="text-sm">
                <div className="flex items-center gap-2 px-4 py-2.5">
                  <button type="button" aria-label="학생별" onClick={() => setOpen(open === a.id ? undefined : a.id)} className="text-foreground-lighter">
                    {open === a.id ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                  </button>
                  <span className="min-w-0 flex-1 truncate text-foreground">{a.title}{a.title !== label(a) && <span className="ml-2 text-xs text-foreground-lighter">{label(a)}</span>}</span>
                  <span className="tabular text-xs text-foreground-light">{mdLabel(a.opens_on)} – {mdLabel(a.due_on)}</span>
                  <Badge tone={p.passed === p.total && p.total ? "success" : shut ? "warning" : "default"}>{p.passed}/{p.total}</Badge>
                  <Link prefetch={false} href={to.learn({ activity: a.activity, ...(a.app === "listening" && { app: a.app, v: a.content_version, pass: (a.config as { passCorrect?: number }).passCorrect }) })} aria-label="미리보기" className="text-foreground-lighter hover:text-foreground"><Eye size={15} /></Link>
                  <button type="button" aria-label="삭제" onClick={() => void remove(a)} className="text-foreground-lighter hover:text-destructive-600"><Trash2 size={15} /></button>
                </div>
                {open === a.id && <Scores a={a} students={students} />}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

function Scores({ a, students }: { a: ClassAssignment; students: Student[] }) {
  const pass = (a.config as { passCorrect?: number }).passCorrect ?? 0;
  const rows = a.learning_recipients.map((r) => ({ r, s: students.find((x) => x.id === r.student_id), best: bestOf(r.learning_attempts) }));
  return (
    <ul className="grid gap-1 bg-surface-75 px-10 py-2 sm:grid-cols-2">
      {rows.map(({ r, s, best }) => (
        <li key={r.student_id} className={r.revoked_at ? "flex items-center gap-2 opacity-50" : "flex items-center gap-2"}>
          <span className="min-w-0 flex-1 truncate">{s ? <StudentLink s={s} /> : r.student_id}</span>
          {best ? <Badge tone={best.score >= pass ? "success" : "warning"}>{best.score}/{best.max_score}</Badge> : <Badge>-</Badge>}
          <span className="tabular w-8 text-right text-xs text-foreground-lighter">{r.learning_attempts.length || ""}</span>
        </li>
      ))}
    </ul>
  );
}

function NewForm({ classId, activities, onDone }: { classId: string; activities: ActivityOption[]; onDone: () => void }) {
  const t = today();
  const [k, setK] = useState(activities[0] ? idOf(activities[0]) : "");
  const A = activities.find((a) => idOf(a) === k);
  const [f, setF] = useState({ title: A?.label ?? "", opens: t, due: addDays(t, 6), count: A?.defaults.questionCount ?? 10, pass: A?.defaults.passCorrect ?? 8 });
  const [err, setErr] = useState<string>();
  const [busy, setBusy] = useState(false);
  const act = useAssignmentActions(classId);
  // 012의 문항 수 상한(200)과 활동의 문항 풀 크기 중 작은 쪽
  const top = Math.min(200, A?.maxQuestions ?? 1);
  const pick = (key: string) => {
    const n = activities.find((a) => idOf(a) === key);
    setK(key);
    if (n) setF((x) => ({ ...x, title: n.label, count: n.defaults.questionCount, pass: n.defaults.passCorrect }));
  };
  const save = async () => {
    if (!A || busy) return;
    setBusy(true);
    const e = await act.create({ class_id: classId, title: f.title.trim(), app: A.app ?? "grammar", activity: A.key, content_version: A.contentVersion, opens_on: f.opens, due_on: f.due,
      config: { ...A.defaults, questionCount: f.count, passCorrect: Math.min(f.pass, f.count) } });
    setBusy(false);
    if (e) setErr(e); else onDone();
  };
  return (
    <div className="flex flex-wrap items-end gap-2 border-b bg-surface-75 px-4 py-3">
      <Select aria-label="활동" value={k} onChange={(e) => pick(e.target.value)}>
        {[...new Set(activities.map((a) => a.group ?? ""))].map((g) => (
          <optgroup key={g} label={g}>{activities.filter((a) => (a.group ?? "") === g).map((a) => <option key={idOf(a)} value={idOf(a)}>{a.label}</option>)}</optgroup>
        ))}
      </Select>
      <Input aria-label="제목" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} className="w-48" />
      <Input aria-label="여는 날" type="date" value={f.opens} onChange={(e) => setF({ ...f, opens: e.target.value })} className="w-36" />
      <Input aria-label="마감" type="date" value={f.due} min={f.opens} onChange={(e) => setF({ ...f, due: e.target.value })} className="w-36" />
      {!A?.fixed && <Input aria-label="문항 수" type="number" min={1} max={top} value={f.count} onChange={(e) => setF({ ...f, count: Math.max(1, Math.min(top, Number(e.target.value))) })} className="w-16" />}
      <Input aria-label="통과" type="number" min={0} max={f.count} value={f.pass} onChange={(e) => setF({ ...f, pass: Number(e.target.value) })} className="w-16" />
      <Button variant="primary" loading={busy} disabled={!f.title.trim() || f.due < f.opens || busy} onClick={() => void save()}>저장</Button>
      {err && <span className="text-xs text-destructive-600">{err}</span>}
    </div>
  );
}
