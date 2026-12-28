"use client";
import clsx from "clsx";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { DAY_LABEL, hhmm, useFormDraft } from "@core";
import { SaveFailed, Button, Field, Input, Select, SidePanel } from "@ui";
import { useBase } from "@entities/class";
import { formOf, useSlotActions, useSlots, type Slot, type SlotForm } from "./api";

export type EditTarget = { slot: Slot } | { init: SlotForm };

/** 수업 추가와 수정. 입력은 패널을 닫아도 남고, 실패하면 그대로 남는다. 같은 교실이 겹쳐도 저장한다 */
export function SlotEditor({ term, target, onClose }: { term?: string; target?: EditTarget; onClose: () => void }) {
  if (!target) return null;
  const slot = "slot" in target ? target.slot : undefined;
  return <Editor key={slot?.id ?? "new"} slot={slot} init={slot ? formOf(slot) : (target as { init: SlotForm }).init} term={term} onClose={onClose} />;
}

function Editor({ slot, init, term, onClose }: { slot?: Slot; init: SlotForm; term?: string; onClose: () => void }) {
  const base = useBase(term);
  const all = useSlots(term).data ?? [];
  const act = useSlotActions();
  const [del, setDel] = useState<{ busy?: boolean; error?: string }>({});
  // 수정 초안은 그 행의 지금 값에 묶는다. 그사이 다른 사람이 고쳤으면 새 값에서 다시 시작해 덮어쓰지 않는다
  const key = slot ? `slot|${slot.id}|${JSON.stringify(init)}` : `slot|new|${term ?? ""}`;
  const d = useFormDraft(key, init, (f, sent) => (slot ? act.update(slot, f) : act.add(f, sent)));
  const f = d.form;
  const classById = new Map(base?.classes.map((c) => [c.id, c]) ?? []);
  const teacherById = new Map(base?.teachers.map((t) => [t.id, t]) ?? []);
  // 초안을 쓰는 사이 삭제된 선생님은 새로 배정하지 않는다(원래 담당이면 그대로)
  const gone = !!teacherById.get(f.teacher_id)?.removed_at && f.teacher_id !== slot?.teacher_id;
  const ok = !gone && classById.has(f.class_id) && !!f.start_time && !!f.end_time && f.end_time > f.start_time;
  const busy = d.saving || !!del.busy;

  const save = async () => { if (ok && !del.busy && (await d.submit())) onClose(); };
  const cancel = () => { d.drop(); onClose(); };
  const remove = async () => {
    if (!slot || busy) return;
    const name = classById.get(slot.class_id)?.name ?? slot.class_id;
    if (!confirm(`${name} ${DAY_LABEL[slot.weekday]} ${hhmm(slot.start_time)}–${hhmm(slot.end_time)} 수업 삭제`)) return;
    setDel({ busy: true });
    const error = await act.remove(slot);
    if (error) { setDel({ error }); return; }
    d.drop(); onClose();
  };

  return (
    <SidePanel open onClose={() => { if (!busy) onClose(); }} title={slot ? "수업 수정" : "수업 추가"} description={classById.get(f.class_id)?.name}
      footer={<>
        {slot && <Button variant="text" onClick={remove} loading={del.busy} disabled={d.saving} className="mr-auto text-destructive-600"><Trash2 />삭제</Button>}
        <Button onClick={cancel} disabled={busy}>취소</Button>
        <Button variant="primary" onClick={save} loading={d.saving} disabled={!ok || !!del.busy}>저장</Button>
      </>}>
      {base && (
        <fieldset disabled={busy} className="space-y-5">
          <Field label="반">
            <Select value={f.class_id} onChange={(e) => { const c = classById.get(e.target.value); d.set({ class_id: e.target.value, room_id: c?.program === "elementary" ? c.room_id ?? "" : f.room_id }); }}>
              {base.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
          <fieldset>
            <legend className="mb-2 text-sm text-foreground-light">요일</legend>
            <div className="inline-flex w-full overflow-hidden rounded-md border border-border-control">
              {[1, 2, 3, 4, 5, 6].map((w) => (
                <button key={w} type="button" onClick={() => d.set({ weekday: w })}
                  className={clsx("h-[34px] flex-1 border-r text-sm last:border-r-0", f.weekday === w ? "bg-surface-300 text-foreground" : "bg-background-field text-foreground-lighter hover:text-foreground")}>
                  {DAY_LABEL[w]}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="grid grid-cols-2 gap-3">
            <Field label="시작"><Input type="time" step={300} value={f.start_time} onChange={(e) => d.set({ start_time: e.target.value })} /></Field>
            <Field label="종료"><Input type="time" step={300} value={f.end_time} invalid={!!f.start_time && f.end_time <= f.start_time} onChange={(e) => d.set({ end_time: e.target.value })} /></Field>
          </div>
          <Field label="수업 종류 (교재)">
            <Input list="course-names" value={f.course_name} onChange={(e) => d.set({ course_name: e.target.value })} />
            <datalist id="course-names">{[...new Set(all.map((s) => s.courses?.name).filter(Boolean))].map((n) => <option key={n} value={n!} />)}</datalist>
          </Field>
          <Field label="선생님">
            <Select value={f.teacher_id} onChange={(e) => {
              const t = teacherById.get(e.target.value); const c = classById.get(f.class_id);
              d.set({ teacher_id: e.target.value, room_id: c?.program === "middle" ? t?.room_id ?? f.room_id : f.room_id });
            }}>
              <option value="">없음</option>
              {base.teachers.filter((t) => !t.removed_at || t.id === slot?.teacher_id).map((t) => <option key={t.id} value={t.id}>{t.name} ({t.kind})</option>)}
            </Select>
          </Field>
          <Field label="교실">
            <Select value={f.room_id} onChange={(e) => d.set({ room_id: e.target.value })}>
              <option value="">없음</option>
              {base.rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </Select>
          </Field>
          {d.error && <SaveFailed error={d.error} label="수업" onRetry={save} />}
          {del.error && <SaveFailed error={del.error} label="삭제" onRetry={remove} />}
        </fieldset>
      )}
    </SidePanel>
  );
}
