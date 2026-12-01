"use client";
import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import clsx from "clsx";
import { WeekGrid } from "@/components/Schedule";
import { subjectTint } from "@/lib/subject";
import { Admonition, Button, Card, Field, PageContainer, PageHeader, PageSection, Select, SidePanel } from "@/components/ui";
import { DAYS, ME_TEACHER, Session, SUBJECT_LABEL, classOf, classes, findConflicts, fmt, roomOf, rooms, sessions as seed } from "@/lib/mock";

const times = Array.from({ length: (22 - 9) * 2 + 1 }, (_, i) => 9 * 60 + i * 30);
const myClasses = classes.filter((c) => c.teacherId === ME_TEACHER);

export function ScheduleEditor() {
  const params = useSearchParams();
  const focus = params.get("focus");
  const [all, setAll] = useState<Session[]>(seed);
  const [draft, setDraft] = useState<Session | undefined>(() => seed.find((s) => s.id === focus));
  const [filter, setFilter] = useState<string>("all");
  const [toast, setToast] = useState<string>();

  const ids = myClasses.map((c) => c.id);
  const preview = draft ? [...all.filter((s) => s.id !== draft.id), draft] : all;
  const conflicts = useMemo(() => findConflicts(preview), [preview]);
  const visible = (draft ? preview : all).filter((s) => ids.includes(s.classId) && (filter === "all" || s.classId === filter));
  const clash = draft && conflicts.has(draft.id)
    ? preview.find((o) => o.id !== draft.id && o.day === draft.day && o.roomId === draft.roomId && o.start < draft.end && draft.start < o.end)
    : undefined;
  const original = draft && all.find((s) => s.id === draft.id);
  const isNew = draft && !original;
  const dirty = draft && (isNew || JSON.stringify(draft) !== JSON.stringify(original));
  const seatShort = draft && classOf(draft.classId).studentIds.length > roomOf(draft.roomId).seats;

  const create = (day = 0, start = 16 * 60) =>
    setDraft({ id: `new-${Date.now()}`, classId: filter === "all" ? ids[0] : filter, day, start, end: start + 90, roomId: rooms[0].id });
  const set = (patch: Partial<Session>) => setDraft((d) => (d ? { ...d, ...patch } : d));
  const close = () => setDraft(undefined);
  const flash = (m: string) => { setToast(m); setTimeout(() => setToast(undefined), 2600); };
  const save = () => {
    if (!draft) return;
    setAll((p) => (p.some((s) => s.id === draft.id) ? p.map((s) => (s.id === draft.id ? draft : s)) : [...p, draft]));
    flash(`${classOf(draft.classId).name} · ${DAYS[draft.day]} ${fmt(draft.start)} 저장했습니다`);
    close();
  };
  const remove = () => {
    if (!draft) return;
    setAll((p) => p.filter((s) => s.id !== draft.id));
    flash(`${classOf(draft.classId).name} · ${DAYS[draft.day]} ${fmt(draft.start)} 수업을 삭제했습니다`);
    close();
  };
  const totalConflicts = findConflicts(all);
  const myClashCount = all.filter((s) => ids.includes(s.classId) && totalConflicts.has(s.id)).length;

  return (
    <>
      <PageHeader title="일정"
        actions={<Button variant="primary" onClick={() => create()}><Plus />수업 추가</Button>}>
        <div className="scrollbar-none -mb-px flex gap-5 overflow-x-auto">
          {[{ id: "all", name: "전체" }, ...myClasses].map((c) => (
            <button key={c.id} onClick={() => setFilter(c.id)}
              className={clsx("relative h-10 shrink-0 text-sm", filter === c.id ? "text-foreground" : "text-foreground-lighter hover:text-foreground-light")}>
              {c.name}
              {filter === c.id && <span className="absolute inset-x-0 bottom-0 h-px bg-foreground" />}
            </button>
          ))}
        </div>
      </PageHeader>
      <PageContainer>
        <PageSection>
          {myClashCount > 0 && (
            <Admonition type="destructive" title={`강의실 중복 ${myClashCount}건`} />
          )}
          <Card className="p-3 sm:p-4">
            <WeekGrid list={visible} from={Math.min(14, ...visible.map((s) => Math.floor(s.start / 60)))} conflicts={conflicts} onSelect={(s) => setDraft({ ...s })} selectedId={draft?.id} onEmptyClick={(d, m) => create(d, m)} />
          </Card>
          <div className="flex flex-wrap gap-4 text-xs text-foreground-lighter">
            {myClasses.map((c) => (
              <span key={c.id} className="flex items-center gap-1.5">
                <span className={clsx("h-2 w-2 rounded-full", subjectTint[c.subject].dot)} />{c.name}
                <span className="tabular text-foreground-muted">주 {all.filter((s) => s.classId === c.id).length}회</span>
              </span>
            ))}
          </div>
        </PageSection>
      </PageContainer>

      <SidePanel open={!!draft} onClose={close} title={isNew ? "수업 추가" : "수업 수정"} description={draft ? classOf(draft.classId).name : undefined}
        footer={draft && <>
          {!isNew && <Button variant="text" onClick={remove} className="mr-auto text-destructive-600"><Trash2 />삭제</Button>}
          <Button onClick={close}>취소</Button>
          <Button variant="primary" onClick={save} disabled={!!clash || draft.end <= draft.start || !dirty}>저장</Button>
        </>}>
        {draft && (
          <div className="space-y-6">
            <Field label="반">
              <Select value={draft.classId} onChange={(e) => set({ classId: e.target.value })}>
                {myClasses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </Field>
            <fieldset>
              <legend className="mb-2 text-sm text-foreground-light">요일</legend>
              <div className="inline-flex w-full overflow-hidden rounded-md border border-border-control">
                {DAYS.map((d, i) => (
                  <button key={d} type="button" onClick={() => set({ day: i })}
                    className={clsx("h-[34px] flex-1 border-r text-sm last:border-r-0",
                      draft.day === i ? "bg-surface-300 text-foreground" : "bg-background-field text-foreground-lighter hover:text-foreground")}>
                    {d}
                  </button>
                ))}
              </div>
            </fieldset>
            <div className="grid grid-cols-2 gap-3">
              <Field label="시작">
                <Select value={draft.start} onChange={(e) => { const v = +e.target.value; set({ start: v, end: Math.max(draft.end, v + 30) }); }}>
                  {times.slice(0, -1).map((t) => <option key={t} value={t}>{fmt(t)}</option>)}
                </Select>
              </Field>
              <Field label="종료">
                <Select value={draft.end} onChange={(e) => set({ end: +e.target.value })}>
                  {times.filter((t) => t > draft.start).map((t) => <option key={t} value={t}>{fmt(t)}</option>)}
                </Select>
              </Field>
            </div>
            <Field label="강의실">
              <Select value={draft.roomId} onChange={(e) => set({ roomId: e.target.value })}>
                {rooms.map((r) => {
                  const busy = preview.some((o) => o.id !== draft.id && o.day === draft.day && o.roomId === r.id && o.start < draft.end && draft.start < o.end);
                  return <option key={r.id} value={r.id}>{r.name} · {r.seats}석{busy ? " — 사용 중" : ""}</option>;
                })}
              </Select>
            </Field>
            {clash && (
              <Admonition type="destructive" title={`${roomOf(draft.roomId).name} 사용 중`}>
                {classOf(clash.classId).name} ({SUBJECT_LABEL[classOf(clash.classId).subject]}) {fmt(clash.start)}–{fmt(clash.end)}
              </Admonition>
            )}
            {!clash && seatShort && (
              <Admonition type="warning" title={`좌석 부족 · ${classOf(draft.classId).studentIds.length}명 / ${roomOf(draft.roomId).seats}석`} />
            )}
          </div>
        )}
      </SidePanel>

      {toast && (
        <div role="status" className="fixed bottom-6 right-6 z-[80] flex items-center gap-2 rounded-md border bg-background-alternative px-4 py-3 text-sm shadow-overlay">
          <span className="h-1.5 w-1.5 rounded-full bg-success" />{toast}
        </div>
      )}
    </>
  );
}
