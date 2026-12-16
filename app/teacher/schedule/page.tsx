"use client";
import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import clsx from "clsx";
import { AppShell, STAFF } from "@/components/AppShell";
import { WeekGrid } from "@/components/Timetable";
import { Skeleton } from "@/components/common";
import { Admonition, Button, Card, Field, Input, PageContainer, PageHeader, PageSection, Select, SidePanel } from "@/components/ui";
import { supabase } from "@/lib/supabase";
import { DAY_LABEL, SLOT_SELECT, Slot, toMin, useBase, useQuery } from "@/lib/data";
import { useNowMin } from "@/lib/useNow";
import type { Profile } from "@/lib/session";
import { ClassPeek } from "@entities/class";

export default function SchedulePage() {
  return <AppShell roles={STAFF} page="시간표">{(p) => <Schedule me={p} />}</AppShell>;
}

type Filter = { kind: "teacher" | "class" | "room"; id: string };
type Draft = { id?: number; class_id: string; weekday: number; start_time: string; end_time: string; course_name: string; teacher_id: string; room_id: string };

function Schedule({ me }: { me: Profile }) {
  const base = useBase();
  const nowMin = useNowMin();
  const params = useSearchParams();
  const [filter, setFilter] = useState<Filter>(() => {
    const k = (["teacher", "class", "room"] as const).find((x) => params.get(x));
    return k ? { kind: k, id: params.get(k)! } : { kind: "teacher", id: me.teacher_id ?? "" };
  });
  const [draft, setDraft] = useState<Draft>();
  const [peek, setPeek] = useState<Slot>();
  const [err, setErr] = useState<string>();
  const [saving, setSaving] = useState(false);
  const all = useQuery<Slot[]>(() => supabase.from("timetable_slots").select(SLOT_SELECT).returns<Slot[]>(), []);

  const classById = useMemo(() => new Map(base?.classes.map((c) => [c.id, c]) ?? []), [base]);
  const teacherById = useMemo(() => new Map(base?.teachers.map((t) => [t.id, t]) ?? []), [base]);
  const slots = (all.data ?? []).filter((s) =>
    filter.id === "" ? true : filter.kind === "teacher" ? s.teacher_id === filter.id : filter.kind === "class" ? s.class_id === filter.id : s.room_id === filter.id);
  const days = slots.some((s) => s.weekday === 6) ? [1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5];

  // 같은 교실 · 같은 요일 · 겹치는 시간 (저장 전 미리 보기)
  const clashWith = (d: Draft) => (all.data ?? []).find((o) => o.id !== d.id && d.room_id && o.room_id === d.room_id && o.weekday === d.weekday
    && toMin(o.start_time) < toMin(d.end_time) && toMin(d.start_time) < toMin(o.end_time));
  const clash = draft ? clashWith(draft) : undefined;

  const open = (s: Slot) => {
    setErr(undefined);
    setDraft({ id: s.id, class_id: s.class_id, weekday: s.weekday, start_time: s.start_time.slice(0, 5), end_time: s.end_time.slice(0, 5),
      course_name: s.courses?.name ?? "", teacher_id: s.teacher_id ?? "", room_id: s.room_id ?? "" });
  };
  const create = () => {
    setErr(undefined);
    const c = filter.kind === "class" ? filter.id : base?.classes[0]?.id ?? "";
    setDraft({ class_id: c, weekday: 1, start_time: "16:00", end_time: "16:50", course_name: "", teacher_id: filter.kind === "teacher" ? filter.id : "", room_id: classById.get(c)?.room_id ?? "" });
  };
  const set = (p: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...p } : d));

  const save = async () => {
    if (!draft) return;
    setSaving(true); setErr(undefined);
    let course_id: number | null = null;
    if (draft.course_name.trim()) {
      const name = draft.course_name.trim();
      const found = await supabase.from("courses").select("id").eq("name", name).maybeSingle();
      course_id = found.data?.id ?? (await supabase.from("courses").insert({ name, textbook: name }).select("id").single()).data?.id ?? null;
    }
    const row = { class_id: draft.class_id, weekday: draft.weekday, start_time: draft.start_time, end_time: draft.end_time,
      course_id, teacher_id: draft.teacher_id || null, room_id: draft.room_id || null };
    const res = draft.id ? await supabase.from("timetable_slots").update(row).eq("id", draft.id) : await supabase.from("timetable_slots").insert(row);
    setSaving(false);
    if (res.error) {
      setErr(res.error.code === "23P01" ? "같은 시간에 이 교실을 쓰는 수업이 있습니다" : res.error.code === "23514" ? "종료가 시작보다 늦어야 합니다" : res.error.message);
      return;
    }
    setDraft(undefined); all.reload();
  };
  const remove = async () => {
    if (!draft?.id) return;
    const res = await supabase.from("timetable_slots").delete().eq("id", draft.id);
    if (res.error) { setErr(res.error.message); return; }
    setDraft(undefined); all.reload();
  };

  const label = (s: Slot) => {
    const c = classById.get(s.class_id);
    const t = s.teacher_id ? teacherById.get(s.teacher_id)?.name : "";
    if (filter.kind === "class") return { title: s.courses?.name ?? "수업", sub: [t, s.room_id].filter(Boolean).join(" · "), colorKey: s.courses?.name ?? s.class_id };
    return { title: c?.name ?? s.class_id, sub: [filter.kind === "teacher" ? s.courses?.name : t, s.room_id].filter(Boolean).join(" · "), colorKey: s.class_id };
  };

  return (
    <>
      <PageHeader title="시간표" actions={<Button variant="primary" onClick={create}><Plus />수업 추가</Button>}>
        <div className="-mb-px flex flex-wrap items-end gap-3 pb-4">
          <div className="inline-flex overflow-hidden rounded-md border border-border-strong">
            {(["teacher", "class", "room"] as const).map((k) => (
              <button key={k} onClick={() => setFilter({ kind: k, id: k === "teacher" ? me.teacher_id ?? "" : "" })}
                className={clsx("h-[26px] border-r px-3 text-xs last:border-r-0", filter.kind === k ? "bg-surface-300 text-foreground" : "bg-background-button text-foreground-lighter hover:text-foreground")}>
                {k === "teacher" ? "선생님" : k === "class" ? "반" : "교실"}
              </button>
            ))}
          </div>
          <Select aria-label="대상 선택" value={filter.id} onChange={(e) => setFilter({ ...filter, id: e.target.value })} className="h-[26px] w-56 text-xs">
            <option value="">전체</option>
            {filter.kind === "teacher" && base?.teachers.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.kind})</option>)}
            {filter.kind === "class" && base?.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            {filter.kind === "room" && base?.rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </Select>
        </div>
      </PageHeader>
      <PageContainer size="full">
        <PageSection>
          <Card className="p-3 sm:p-4">
            {all.loading || !base ? <Skeleton rows={6} /> : <WeekGrid slots={slots} days={days} label={label} onSelect={setPeek} onEdit={open} selectedId={draft?.id ?? peek?.id} nowMin={nowMin} />}
          </Card>
        </PageSection>
      </PageContainer>

      <ClassPeek classId={peek?.class_id} focusSlot={peek?.id} onClose={() => setPeek(undefined)}
        onPick={(p) => setFilter({ kind: p.kind, id: p.id })}
        onEdit={(id) => { const s = all.data?.find((x) => x.id === id); if (s) open(s); }} />
      <SidePanel open={!!draft} onClose={() => setDraft(undefined)} title={draft?.id ? "수업 수정" : "수업 추가"}
        description={draft ? classById.get(draft.class_id)?.name : undefined}
        footer={draft && <>
          {draft.id && <Button variant="text" onClick={remove} className="mr-auto text-destructive-600"><Trash2 />삭제</Button>}
          <Button onClick={() => setDraft(undefined)}>취소</Button>
          <Button variant="primary" onClick={save} loading={saving} disabled={!!clash || draft.end_time <= draft.start_time || !draft.class_id}>저장</Button>
        </>}>
        {draft && base && (
          <div className="space-y-5">
            <Field label="반">
              <Select value={draft.class_id} onChange={(e) => { const c = classById.get(e.target.value); set({ class_id: e.target.value, room_id: c?.program === "elementary" ? c.room_id ?? "" : draft.room_id }); }}>
                {base.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </Field>
            <fieldset>
              <legend className="mb-2 text-sm text-foreground-light">요일</legend>
              <div className="inline-flex w-full overflow-hidden rounded-md border border-border-control">
                {[1, 2, 3, 4, 5, 6].map((d) => (
                  <button key={d} type="button" onClick={() => set({ weekday: d })}
                    className={clsx("h-[34px] flex-1 border-r text-sm last:border-r-0", draft.weekday === d ? "bg-surface-300 text-foreground" : "bg-background-field text-foreground-lighter hover:text-foreground")}>
                    {DAY_LABEL[d]}
                  </button>
                ))}
              </div>
            </fieldset>
            <div className="grid grid-cols-2 gap-3">
              <Field label="시작"><Input type="time" step={300} value={draft.start_time} onChange={(e) => set({ start_time: e.target.value })} /></Field>
              <Field label="종료"><Input type="time" step={300} value={draft.end_time} onChange={(e) => set({ end_time: e.target.value })} /></Field>
            </div>
            <Field label="수업 종류 (교재)">
              <Input list="course-names" value={draft.course_name} onChange={(e) => set({ course_name: e.target.value })} />
              <datalist id="course-names">{[...new Set((all.data ?? []).map((s) => s.courses?.name).filter(Boolean))].map((n) => <option key={n} value={n!} />)}</datalist>
            </Field>
            <Field label="선생님">
              <Select value={draft.teacher_id} onChange={(e) => {
                const t = teacherById.get(e.target.value); const c = classById.get(draft.class_id);
                set({ teacher_id: e.target.value, room_id: c?.program === "middle" ? t?.room_id ?? draft.room_id : draft.room_id });
              }}>
                <option value="">없음</option>
                {base.teachers.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.kind})</option>)}
              </Select>
            </Field>
            <Field label="교실">
              <Select value={draft.room_id} onChange={(e) => set({ room_id: e.target.value })}>
                <option value="">없음</option>
                {base.rooms.map((r) => {
                  const busy = clashWith({ ...draft, room_id: r.id });
                  return <option key={r.id} value={r.id}>{r.name}{busy ? ` — 사용 중 (${classById.get(busy.class_id)?.name})` : ""}</option>;
                })}
              </Select>
            </Field>
            {clash && <Admonition type="destructive" title={`${draft.room_id} 사용 중`}>{classById.get(clash.class_id)?.name} {DAY_LABEL[clash.weekday]} {clash.start_time.slice(0, 5)}–{clash.end_time.slice(0, 5)}</Admonition>}
            {err && <Admonition type="destructive" title={err} />}
          </div>
        )}
      </SidePanel>
    </>
  );
}
