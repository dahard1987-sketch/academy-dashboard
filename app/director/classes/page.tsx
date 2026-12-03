"use client";
import { useState } from "react";
import clsx from "clsx";
import { UserPlus } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Skeleton } from "@/components/common";
import { Admonition, Badge, Button, Card, CardHeader, Field, Input, Select, SidePanel } from "@/components/ui";
import { supabase } from "@/lib/supabase";
import { STATUS_LABEL, Student, StudentStatus, useBase, useQuery } from "@/lib/data";

export default function ClassesPage() {
  return <AppShell roles={["director"]} page="반 편성">{() => <Composition />}</AppShell>;
}

type Row = Student & { class_id: string };

function Composition() {
  const base = useBase();
  const [sel, setSel] = useState<string>();
  const [adding, setAdding] = useState(false);
  const [msg, setMsg] = useState<string>();
  const rows = useQuery<Row[]>(() => supabase.from("enrollments").select("class_id, students(*)")
    .then(({ data, error }) => ({ data: (data ?? []).map((r) => ({ ...(r as unknown as { students: Student }).students, class_id: (r as { class_id: string }).class_id })), error })), []);
  if (!base || rows.loading) return <div className="p-6"><Skeleton rows={8} /></div>;
  const cid = sel ?? base.classes[0]?.id;
  const cls = base.classes.find((c) => c.id === cid)!;
  const inClass = (rows.data ?? []).filter((r) => r.class_id === cid).sort((a, b) => a.name_ko.localeCompare(b.name_ko, "ko"));
  const size = (id: string) => (rows.data ?? []).filter((r) => r.class_id === id).length;

  const move = async (s: Row, to: string) => {
    const a = await supabase.from("enrollments").update({ class_id: to }).eq("class_id", s.class_id).eq("student_id", s.id);
    if (a.error) { setMsg(a.error.code === "23505" ? "이미 그 반에 있습니다" : a.error.message); return; }
    if (s.homeroom_class_id === s.class_id) await supabase.from("students").update({ homeroom_class_id: to, status: s.status === "moving" ? "active" : s.status }).eq("id", s.id);
    setMsg(`${s.name_ko}: ${cls.name} → ${base.classes.find((c) => c.id === to)?.name}`); rows.reload();
  };
  const setStatus = async (s: Row, status: StudentStatus) => { await supabase.from("students").update({ status }).eq("id", s.id); rows.reload(); };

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
          <div className="md:hidden">
            <Select aria-label="반 선택" value={cid} onChange={(e) => setSel(e.target.value)}>{base.classes.map((c) => <option key={c.id} value={c.id}>{c.name} ({size(c.id)})</option>)}</Select>
          </div>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="heading-title">{cls.name}</h1>
              <p className="mt-1 text-sm text-foreground-light">{cls.program === "middle" ? "중등" : "초등"} · {cls.days} · 담임 {base.teachers.find((t) => t.id === cls.homeroom_teacher_id)?.name ?? "-"} · {inClass.length}명</p>
            </div>
            <Button variant="primary" onClick={() => setAdding(true)}><UserPlus />학생 추가</Button>
          </div>
          {msg && <Admonition type="success" title={msg} />}
          <Card>
            <CardHeader title={`학생 ${inClass.length}`} />
            <ul className="divide-y">
              {inClass.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center gap-3 px-5 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-foreground">{s.name_ko} <span className="text-foreground-lighter">{s.name_en}</span>{s.status !== "active" && <Badge tone={s.status === "leaving" ? "destructive" : s.status === "new" ? "success" : "warning"} className="ml-2">{STATUS_LABEL[s.status]}</Badge>}</p>
                    <p className="text-xs text-foreground-lighter">{[s.grade, s.school].filter(Boolean).join(" · ")}</p>
                  </div>
                  <Select aria-label={`${s.name_ko} 상태`} value={s.status} onChange={(e) => setStatus(s, e.target.value as StudentStatus)} className="h-[26px] w-28 text-xs">
                    {(Object.keys(STATUS_LABEL) as StudentStatus[]).map((k) => <option key={k} value={k}>{STATUS_LABEL[k]}</option>)}
                  </Select>
                  <Select aria-label={`${s.name_ko} 반 이동`} value="" onChange={(e) => e.target.value && move(s, e.target.value)} className="h-[26px] w-44 text-xs">
                    <option value="">반 이동</option>
                    {base.classes.filter((c) => c.id !== cid && c.program === cls.program).map((c) => <option key={c.id} value={c.id}>{c.name} ({size(c.id)})</option>)}
                  </Select>
                </li>
              ))}
              {inClass.length === 0 && <li className="px-5 py-6 text-center text-sm text-foreground-lighter">학생 없음</li>}
            </ul>
          </Card>
        </div>
      </div>
      <AddStudent open={adding} classId={cid} onClose={(ok) => { setAdding(false); if (ok) rows.reload(); }} />
    </div>
  );
}

function AddStudent({ open, classId, onClose }: { open: boolean; classId: string; onClose: (ok: boolean) => void }) {
  const [f, setF] = useState({ name_ko: "", name_en: "", grade: "", school: "" });
  const [err, setErr] = useState<string>();
  const save = async () => {
    const { data: last } = await supabase.from("students").select("id").order("id", { ascending: false }).limit(1);
    const next = `s${String(Number(last?.[0]?.id?.slice(1) ?? 0) + 1).padStart(3, "0")}`;
    const a = await supabase.from("students").insert({ id: next, name_ko: f.name_ko.trim(), name_en: f.name_en.trim() || null, grade: f.grade || null, school: f.school || null, status: "new", homeroom_class_id: classId });
    if (a.error) { setErr(a.error.message); return; }
    await supabase.from("enrollments").insert({ class_id: classId, student_id: next });
    setF({ name_ko: "", name_en: "", grade: "", school: "" }); onClose(true);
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
