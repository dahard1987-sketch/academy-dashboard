"use client";
import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import clsx from "clsx";
import { currentTermId, useNowMin } from "@core";
import { LoadError, WeekGrid, weekDays } from "@ui";
import { ClassPeek, TermPicker } from "@entities/class";
import { Skeleton } from "@/components/common";
import { Button, Card, PageContainer, PageHeader, PageSection, Select } from "@/components/ui";
import { useBase } from "@/lib/data";
import { useSlots, type Slot } from "./api";
import { SlotEditor, type EditTarget } from "./SlotEditor";

export type ScheduleFilter = { kind: "teacher" | "class" | "room"; id: string };

/** 시간표: 선생님, 반, 교실로 걸러 보고 고친다 */
export function ScheduleBoard({ initial, myTeacher }: { initial: ScheduleFilter; myTeacher: string }) {
  const [term, setTerm] = useState(currentTermId);
  const base = useBase(term);
  const nowMin = useNowMin();
  const q = useSlots(term);
  const [filter, setFilter] = useState(initial);
  const [edit, setEdit] = useState<EditTarget>();
  const [peek, setPeek] = useState<Slot>();

  const classById = useMemo(() => new Map(base?.classes.map((c) => [c.id, c]) ?? []), [base]);
  const teacherById = useMemo(() => new Map(base?.teachers.map((t) => [t.id, t]) ?? []), [base]);
  const slots = (q.data ?? []).filter((s) =>
    filter.id === "" ? true : filter.kind === "teacher" ? s.teacher_id === filter.id : filter.kind === "class" ? s.class_id === filter.id : s.room_id === filter.id);

  const create = () => {
    const c = filter.kind === "class" && filter.id ? filter.id : base?.classes[0]?.id ?? "";
    setEdit({ init: { class_id: c, weekday: 1, start_time: "16:00", end_time: "16:50", course_name: "",
      teacher_id: filter.kind === "teacher" ? filter.id : "", room_id: filter.kind === "room" ? filter.id : classById.get(c)?.room_id ?? "" } });
  };
  const label = (s: Slot) => {
    const t = s.teacher_id ? teacherById.get(s.teacher_id)?.name : "";
    if (filter.kind === "class") return { title: s.courses?.name ?? "수업", sub: [t, s.room_id].filter(Boolean).join(" · "), colorKey: s.courses?.name ?? s.class_id, short: s.courses?.name };
    return { title: classById.get(s.class_id)?.name ?? s.class_id, sub: [filter.kind === "teacher" ? s.courses?.name : t, s.room_id].filter(Boolean).join(" · "),
      colorKey: s.class_id, short: s.courses?.name ?? undefined };
  };

  return (
    <>
      <PageHeader title="시간표" actions={<Button variant="primary" onClick={create}><Plus />수업 추가</Button>}>
        <div className="-mb-px flex flex-wrap items-end gap-3 pb-4">
          <TermPicker value={term} onChange={(t) => { setTerm(t); setFilter((f) => (f.kind === "class" ? { ...f, id: "" } : f)); }} />
          <div className="inline-flex overflow-hidden rounded-md border border-border-strong">
            {(["teacher", "class", "room"] as const).map((k) => (
              <button key={k} onClick={() => setFilter({ kind: k, id: k === "teacher" ? myTeacher : "" })}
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
            {q.error && !q.data ? <LoadError onRetry={() => void q.refetch()} />
              : q.isPending || !base ? <Skeleton rows={6} />
              : <WeekGrid slots={slots} days={weekDays(slots)} label={label} onSelect={setPeek} onEdit={(s) => setEdit({ slot: s })}
                  selectedId={edit && "slot" in edit ? edit.slot.id : peek?.id} nowMin={term === currentTermId() ? nowMin : undefined} />}
          </Card>
        </PageSection>
      </PageContainer>

      <ClassPeek classId={peek?.class_id} focusSlot={peek?.id} onClose={() => setPeek(undefined)}
        onEdit={(id) => { const s = q.data?.find((x) => x.id === id); if (s) setEdit({ slot: s }); }} />
      <SlotEditor term={term} target={edit} onClose={() => setEdit(undefined)} />
    </>
  );
}

