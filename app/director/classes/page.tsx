"use client";
import { useState } from "react";
import clsx from "clsx";
import { useQueryClient } from "@tanstack/react-query";
import { CalendarPlus, UserPlus, X } from "lucide-react";
import { currentTermId, termName, termRange, termShift, today } from "@core";
import { createNextTerm, TermPicker, termKeys, useTerms } from "@entities/class";
import { StudentLink } from "@entities/student";
import { addStudent, Placement, useRoster, useRosterActions, type RosterRow } from "@features/roster";
import { LoadError } from "@ui";
import { AppShell } from "@/components/AppShell";
import { Skeleton } from "@/components/common";
import { Admonition, Badge, Button, Card, CardHeader, Field, Input, Select, SidePanel } from "@/components/ui";
import { STATUS_LABEL, StudentStatus, dropBase, useBase } from "@/lib/data";

export default function ClassesPage() {
  return <AppShell roles={["director"]} page="반 편성">{() => <Composition />}</AppShell>;
}

function Composition() {
  const qc = useQueryClient();
  const [term, setTerm] = useState(currentTermId);
  const future = termRange(term).start > today();
  const prevTerm = termShift(term, -1);
  const base = useBase(term);
  const prevBase = useBase(prevTerm);
  const terms = useTerms();
  const ids = (base?.classes ?? []).map((c) => c.id);
  const roster = useRoster(ids);
  const prevRoster = useRoster(future ? (prevBase?.classes ?? []).map((c) => c.id) : []);
  const act = useRosterActions();
  const [sel, setSel] = useState<string>();
  const [adding, setAdding] = useState(false);
  const [msg, setMsg] = useState<string>();
  const [making, setMaking] = useState(false);

  const next = termShift(currentTermId(), 1);
  const hasNext = (terms.data ?? []).some((t) => t.id === next);
  const makeNext = async () => {
    if (!confirm(`${termName(next)} 만들기`)) return;
    setMaking(true);
    try {
      const id = await createNextTerm();
      dropBase();
      await Promise.all([qc.invalidateQueries({ queryKey: ["base"] }), qc.invalidateQueries({ queryKey: termKeys.all })]);
      setTerm(id); setSel(undefined); setMsg(undefined);
    } catch (e) { setMsg(e instanceof Error ? e.message : String(e)); }
    setMaking(false);
  };

  if (!base || (ids.length > 0 && roster.isPending)) return <div className="p-6"><Skeleton rows={8} /></div>;
  if (roster.error && !roster.data) return <LoadError onRetry={() => void roster.refetch()} />;
  const rows = roster.data ?? [];
  const cid = sel && ids.includes(sel) ? sel : ids[0];
  const cls = base.classes.find((c) => c.id === cid);
  const size = (id: string) => rows.filter((r) => r.class_id === id).length;
  const inClass = rows.filter((r) => r.class_id === cid).sort((a, b) => a.students.name_ko.localeCompare(b.students.name_ko, "ko"));
  const run = async (p: Promise<string | null>, ok: string) => { const e = await p; setMsg(e ?? ok); };
  const move = (r: RosterRow, to: string) =>
    run(act.move(r, to).then(async (e) => { if (!e && r.students.status === "moving") await act.setStatus(r.student_id, "active"); return e; }),
      `${r.students.name_ko}: ${cls?.name} → ${base.classes.find((c) => c.id === to)?.name}`);

  return (
    <div className="flex h-full">
      <aside className="hidden w-64 shrink-0 overflow-y-auto border-r bg-background-sidebar md:block">
        {(["elementary", "middle"] as const).map((p) => (
          <div key={p} className="border-b px-3 py-3 last:border-0">
            <p className="mb-1.5 px-2 text-xs text-foreground-lighter">{p === "middle" ? "중등" : "초등"}</p>
            <ul className="flex flex-col gap-px">
              {base.classes.filter((c) => c.program === p).map((c) => (
                <li key={c.id}>
                  <button onClick={() => setSel(c.id)} className={clsx("flex h-7 w-full items-center gap-2 rounded-md px-2 text-left text-sm", c.id === cid ? "bg-surface-300 text-foreground" : "text-foreground-light hover:bg-surface-200")}>
                    <span className="min-w-0 flex-1 truncate">{c.name}</span><span className="tabular text-xs text-foreground-muted">{size(c.id)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </aside>
      <div className="min-w-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-[1000px] space-y-5 px-4 py-6 sm:px-6 xl:px-10">
          <div className="flex flex-wrap items-center gap-2">
            <TermPicker value={term} onChange={(t) => { setTerm(t); setSel(undefined); setMsg(undefined); }} />
            {terms.isSuccess && !hasNext && <Button onClick={makeNext} loading={making}><CalendarPlus />{termName(next)}</Button>}
          </div>
          <div className="md:hidden">
            <Select aria-label="반 선택" value={cid} onChange={(e) => setSel(e.target.value)}>{base.classes.map((c) => <option key={c.id} value={c.id}>{c.name} ({size(c.id)})</option>)}</Select>
          </div>
          {msg && <Admonition type="success" title={msg} />}
          {future && prevRoster.data && prevBase && (
            <Placement term={term} prevTerm={prevTerm} classes={base.classes} prevClasses={prevBase.classes} prev={prevRoster.data} cur={rows} onMsg={setMsg} />
          )}
          {cls ? (
            <>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h1 className="heading-title">{cls.name}</h1>
                  <p className="mt-1 text-sm text-foreground-light">{cls.program === "middle" ? "중등" : "초등"} · {cls.days} · 담임 {base.teachers.find((t) => t.id === cls.homeroom_teacher_id)?.name ?? "-"} · {inClass.length}명</p>
                </div>
                <Button variant="primary" onClick={() => setAdding(true)}><UserPlus />학생 추가</Button>
              </div>
              <Card>
                <CardHeader title={`학생 ${inClass.length}`} />
                <ul className="divide-y">
                  {inClass.map((r) => { const s = r.students; return (
                    <li key={s.id} className="flex flex-wrap items-center gap-3 px-5 py-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-foreground"><StudentLink s={s} /> <span className="text-foreground-lighter">{s.name_en}</span>
                          {!r.is_homeroom && <Badge className="ml-2">타 담임반</Badge>}
                          {s.status !== "active" && <Badge tone={s.status === "leaving" ? "destructive" : s.status === "new" ? "success" : "warning"} className="ml-2">{STATUS_LABEL[s.status]}</Badge>}</p>
                        <p className="text-xs text-foreground-lighter">{[s.grade, s.school].filter(Boolean).join(" · ")}</p>
                      </div>
                      <Select aria-label={`${s.name_ko} 상태`} value={s.status} onChange={(e) => run(act.setStatus(s.id, e.target.value as StudentStatus), `${s.name_ko}: ${STATUS_LABEL[e.target.value as StudentStatus]}`)} className="h-[26px] w-28 text-xs">
                        {(Object.keys(STATUS_LABEL) as StudentStatus[]).map((k) => <option key={k} value={k}>{STATUS_LABEL[k]}</option>)}
                      </Select>
                      <Select aria-label={`${s.name_ko} 반 이동`} value="" onChange={(e) => e.target.value && move(r, e.target.value)} className="h-[26px] w-44 text-xs">
                        <option value="">반 이동</option>
                        {base.classes.filter((c) => c.id !== cid && (future || c.program === cls.program)).map((c) => <option key={c.id} value={c.id}>{c.name} ({size(c.id)})</option>)}
                      </Select>
                      {future && <Button size="tiny" aria-label={`${s.name_ko} 빼기`} onClick={() => run(act.remove(r), `${s.name_ko}: ${cls.name} 빠짐`)}><X /></Button>}
                    </li>
                  ); })}
                  {inClass.length === 0 && <li className="px-5 py-6 text-center text-sm text-foreground-lighter">학생 없음</li>}
                </ul>
              </Card>
              <AddStudent open={adding} classId={cls.id} onClose={(ok) => { setAdding(false); if (ok) void roster.refetch(); }} />
            </>
          ) : <p className="py-10 text-center text-sm text-foreground-lighter">반 없음</p>}
        </div>
      </div>
    </div>
  );
}

function AddStudent({ open, classId, onClose }: { open: boolean; classId: string; onClose: (ok: boolean) => void }) {
  const [f, setF] = useState({ name_ko: "", name_en: "", grade: "", school: "" });
  const [err, setErr] = useState<string>();
  const save = async () => {
    const e = await addStudent(classId, f);
    if (e) { setErr(e); return; }
    setF({ name_ko: "", name_en: "", grade: "", school: "" }); setErr(undefined); onClose(true);
  };
  return (
    <SidePanel open={open} onClose={() => onClose(false)} title="학생 추가"
      footer={<><Button onClick={() => onClose(false)}>취소</Button><Button variant="primary" onClick={save} disabled={!f.name_ko.trim()}>저장</Button></>}>
      <div className="space-y-4">
        <Field label="이름"><Input value={f.name_ko} onChange={(e) => setF({ ...f, name_ko: e.target.value })} /></Field>
        <Field label="영어 이름"><Input value={f.name_en} onChange={(e) => setF({ ...f, name_en: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="학년"><Input value={f.grade} placeholder="초3 · 중1" onChange={(e) => setF({ ...f, grade: e.target.value })} /></Field>
          <Field label="학교"><Input value={f.school} onChange={(e) => setF({ ...f, school: e.target.value })} /></Field>
        </div>
        {err && <Admonition type="destructive" title={err} />}
      </div>
    </SidePanel>
  );
}
