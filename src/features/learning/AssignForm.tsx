"use client";
import { useState } from "react";
import Link from "next/link";
import { Check, Eye, X } from "lucide-react";
import { addDays, to as url, today } from "@core";
import { Button, Chip, Input, Select } from "@ui";
import { groupClasses, useBase } from "@entities/class";
import { useStudentIndex } from "@entities/student";
import { Settings } from "./Settings";
import { idOf, isLive, useAssignmentActions, useGiven, type ActivityOption } from "./api";

type Pupil = { id: string; name_ko: string; name_en: string | null };
/** 누구에게: 정해진 반, 정해진 학생들 가운데(한 명이면 그 학생), 없으면 반과 학생을 고른다 */
export type Target = { classId: string } | { students: Pupil[] };

/** 과제 내기. activities가 하나면 활동도 정해진 것. 같은 활동을 이미 받은 반과 학생에는 표시 */
export function AssignForm({ activities, target, onDone }: { activities: ActivityOption[]; target?: Target; onDone: () => void }) {
  const t = today();
  const only = target && "students" in target && target.students.length === 1 ? target.students[0].id : undefined;
  const apps = [...new Set(activities.map((a) => a.app ?? "grammar"))];
  const [app, setApp] = useState(apps[0]), shown = activities.filter((a) => (a.app ?? "grammar") === app);
  const [k, setK] = useState(shown[0] ? idOf(shown[0]) : "");
  const A = activities.find((a) => idOf(a) === k);
  const [f, setF] = useState({ title: A?.label ?? "", opens: t, due: addDays(t, 6), count: A?.defaults.questionCount ?? 10, pass: A?.defaults.passCorrect ?? 0, params: A?.defaults.params ?? {}, preset: "" });
  const [kind, setKind] = useState<"class" | "student">("class");
  const [classes, setClasses] = useState<string[]>([]);
  const [pupils, setPupils] = useState<string[]>(only ? [only] : []);
  const [err, setErr] = useState<string>();
  const [busy, setBusy] = useState(false);
  const act = useAssignmentActions();
  const live = (useGiven("recent").data ?? []).filter((g) => isLive(g) && idOf({ app: g.app, key: g.activity }) === k);
  /** 반 과제로 받은 학생까지 */
  const got = new Set(live.flatMap((g) => g.learning_recipients.filter((r) => !r.revoked_at).map((r) => r.student_id)));
  // 012의 문항 수 상한(200)과 활동의 문항 풀 크기 중 작은 쪽
  const roomOf = (a: ActivityOption | undefined, params: Record<string, unknown>) => Math.min(200, a?.size?.(params) ?? a?.maxQuestions ?? 1);
  // f.count는 적은 수 그대로 두고, 고른 설정에서 낼 수 있는 만큼만 쓴다(0이면 낼 문항이 없는 설정)
  const top = roomOf(A, f.params), count = Math.min(f.count, top);
  /** 활동을 고른다. 설정은 그 활동의 기본값이거나 교재 단원의 것 */
  const pick = (key: string, params?: Record<string, unknown>, preset = "") => {
    const n = activities.find((a) => idOf(a) === key);
    setK(key);
    if (n) setF((x) => ({ ...x, title: n.label, count: n.defaults.questionCount, pass: n.defaults.passCorrect, params: params ?? n.defaults.params ?? {}, preset }));
  };
  const setParams = (params: Record<string, unknown>) => setF((x) => ({ ...x, params, preset: "" }));
  const presets = shown.flatMap((a) => (a.presets ?? []).map((p, i) => ({ ...p, id: `${idOf(a)}|${i}`, key: idOf(a) })));
  const config = A && { ...A.defaults, questionCount: count, passCorrect: Math.min(f.pass, count), ...(A.settings && { params: f.params }) };
  const to = target && "classId" in target ? [{ class_id: target.classId }]
    : target ? pupils.filter((id) => target.students.some((s) => s.id === id)).map((student_id) => ({ student_id })) // 그 사이 반을 나간 학생은 뺀다
    : kind === "student" ? pupils.map((student_id) => ({ student_id })) : classes.map((class_id) => ({ class_id }));
  const save = async () => {
    if (!A || !config || !count || busy) return;
    setBusy(true);
    const e = await act.create(to.map((x) => ({ class_id: null, student_id: null, ...x, title: f.title.trim(), app: A.app ?? "grammar", activity: A.key, content_version: A.contentVersion, opens_on: f.opens, due_on: f.due, config })));
    setBusy(false);
    if (e) setErr(e); else onDone();
  };
  return (
    <div className="flex flex-col gap-3 border-b bg-surface-75 px-4 py-3">
      {!target && (
        <div className="flex gap-1.5">
          <Chip selected={kind === "class"} onClick={() => setKind("class")}>반</Chip>
          <Chip selected={kind === "student"} onClick={() => setKind("student")}>학생</Chip>
        </div>
      )}
      {!target && kind === "class" && <Classes picked={classes} onPick={setClasses} had={new Set(live.map((g) => g.class_id))} />}
      {!target && kind === "student" && <Pupils picked={pupils} onPick={setPupils} had={got} />}
      {target && "students" in target && !only && (
        <div role="group" aria-label="학생" className="flex flex-wrap gap-1.5">
          {target.students.map((s) => <Pick key={s.id} id={s.id} name={s.name_ko} picked={pupils} onPick={setPupils} had={got.has(s.id)} />)}
        </div>
      )}
      {apps.length > 1 && (
        <div className="flex gap-1.5">{apps.map((x) => <Chip key={x} selected={x === app} onClick={() => { setApp(x); const n = activities.find((a) => (a.app ?? "grammar") === x); if (n && x !== app) pick(idOf(n)); }}>{x === "listening" ? "리스닝" : "문법"}</Chip>)}</div>
      )}
      <div className="grid max-w-xl gap-2 empty:hidden sm:grid-cols-2">
        {activities.length > 1 && (
          <Select aria-label="활동" value={k} onChange={(e) => pick(e.target.value)}>
            {[...new Set(shown.map((a) => a.group ?? ""))].map((g) => (
              <optgroup key={g} label={g}>{shown.filter((a) => (a.group ?? "") === g).map((a) => <option key={idOf(a)} value={idOf(a)}>{a.short ?? a.label}</option>)}</optgroup>
            ))}
          </Select>
        )}
        {presets.length > 0 && (
          <Select aria-label="교재 단원" value={f.preset} onChange={(e) => { const p = presets.find((x) => x.id === e.target.value); if (p) pick(p.key, p.params, p.id); }}>
            <option value="">교재 단원</option>
            {[...new Set(presets.map((p) => p.book))].map((b) => <optgroup key={b} label={b}>{presets.filter((p) => p.book === b).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</optgroup>)}
          </Select>
        )}
      </div>
      {A && <Settings a={A} params={f.params} onChange={setParams} />}
      <div className="flex flex-wrap items-center gap-2">
        <Input aria-label="제목" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} className="w-48" />
        <Input aria-label="여는 날" type="date" value={f.opens} onChange={(e) => setF({ ...f, opens: e.target.value })} className="w-36" />
        <Input aria-label="마감" type="date" value={f.due} min={f.opens} onChange={(e) => setF({ ...f, due: e.target.value })} className="w-36" />
        {!A?.fixed && <label className="flex items-center gap-1.5 text-xs text-foreground-lighter">문항<Input type="number" min={1} max={top} value={count} onChange={(e) => setF({ ...f, count: Math.max(1, Math.min(top, Number(e.target.value))) })} className="w-16" /></label>}
        <label className="flex items-center gap-1.5 text-xs text-foreground-lighter">통과<Input type="number" min={0} max={count} value={f.pass} onChange={(e) => setF({ ...f, pass: Number(e.target.value) })} className="w-16" /></label>
        {A && !A.app && count > 0 && <Link prefetch={false} target="_blank" href={url.learn({ activity: A.key, config: JSON.stringify(config) })} aria-label="미리보기" className="inline-flex size-8 items-center justify-center rounded-md text-foreground-lighter hover:bg-surface-200 hover:text-foreground"><Eye size={15} /></Link>}
        <Button variant="primary" loading={busy} disabled={!to.length || !count || !f.title.trim() || !(f.opens && f.due >= f.opens) || busy} onClick={() => void save()}>저장</Button>
        {err && <span role="alert" className="text-xs text-destructive-600">{err}</span>}
      </div>
    </div>
  );
}

function Pick({ id, name, picked, onPick, had }: { id: string; name: string; picked: string[]; onPick: (ids: string[]) => void; had: boolean }) {
  const on = picked.includes(id);
  return <Chip selected={on} onClick={() => onPick(on ? picked.filter((x) => x !== id) : [...picked, id])}>{had && <Check size={12} aria-label="이미 냄" className="text-success-600" />}{name}</Chip>;
}

function Classes({ picked, onPick, had }: { picked: string[]; onPick: (ids: string[]) => void; had: Set<string | null> }) {
  const base = useBase();
  return (
    <div role="group" aria-label="반" className="flex flex-col gap-1.5">
      {groupClasses(base?.classes ?? []).map((g) => (
        <div key={g.title} className="flex flex-wrap items-center gap-1.5">
          <span className="w-20 shrink-0 text-xs text-foreground-lighter">{g.title}</span>
          {g.list.map((c) => <Pick key={c.id} id={c.id} name={c.name} picked={picked} onPick={onPick} had={had.has(c.id)} />)}
        </div>
      ))}
    </div>
  );
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, "");
function Pupils({ picked, onPick, had }: { picked: string[]; onPick: (ids: string[]) => void; had: Set<string | null> }) {
  const all = useStudentIndex().data ?? [];
  const [q, setQ] = useState("");
  const hits = q.trim() ? all.filter((s) => s.status === "active" && !picked.includes(s.id) && [s.name_ko, s.name_en].some((n) => n && norm(n).includes(norm(q)))).slice(0, 12) : [];
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Input aria-label="학생 이름" value={q} onChange={(e) => setQ(e.target.value)} placeholder="이름" className="w-32" />
      {picked.map((id) => <Chip key={id} selected onClick={() => onPick(picked.filter((x) => x !== id))}>{all.find((s) => s.id === id)?.name_ko}{/* link-ok */}<X size={12} /></Chip>)}
      {hits.map((s) => <Pick key={s.id} id={s.id} name={s.name_en ? `${s.name_ko} ${s.name_en}` : s.name_ko} picked={picked} onPick={(ids) => { onPick(ids); setQ(""); }} had={had.has(s.id)} />)}
    </div>
  );
}
