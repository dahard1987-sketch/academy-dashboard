"use client";

import { CoverPick } from "./CoverPick";
import { useId, useRef, useState, type FormEvent } from "react";
import { Save, Trash2 } from "lucide-react";
import { kstDate, useFormDraft } from "@core";
import { LoadError, SaveFailed, Button, Field, Input, Select, SidePanel } from "@ui";
import { addTextbookUse, deleteTextbookUse, updateTextbookUse, type BookFilters, type TextbookInput, type TextbookUse } from "./api";

/** gone: 삭제한 선생님. 이미 고른 값일 때만 보인다 */
type Option = { id: string; label: string; gone?: boolean };
export type BookOptions = { classes: Option[]; students: Option[]; teachers: Option[]; vocab: Option[] };

export function BookSelect({ label, value, options, empty, onChange, className }: {
  label: string; value?: string | null; options: Option[]; empty: string; onChange: (value: string) => void; className?: string;
}) {
  return (
    <Select aria-label={label} className={className} value={value ?? ""} onChange={(e) => onChange(e.target.value)}>
      <option value="">{empty}</option>
      {value && !options.some((o) => o.id === value) && <option value={value}>{value}</option>}
      {options.filter((o) => !o.gone || o.id === value).map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
    </Select>
  );
}

export function TextbookPanel({ row, filters, me, options, titles, retryTitles, onClose, onSaved }: {
  row: TextbookUse | null; filters: BookFilters; me: string; options: BookOptions; titles: string[];
  retryTitles?: () => void; onClose: () => void; onSaved: () => void;
}) {
  const formId = useId();
  const listId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string>();
  const lock = useRef(false);
  const initial: TextbookInput = {
    title: row?.title ?? "", class_id: row ? row.class_id : filters.class ?? null,
    historical_class_name: row?.historical_class_name ?? null, student_id: row ? row.student_id : filters.student ?? null,
    teacher_id: row ? row.teacher_id : filters.teacher ?? null, start_date: row?.start_date ?? kstDate(new Date().toISOString()),
    end_date: row?.end_date ?? null, note: row?.note ?? null, vocab_book_id: row?.vocab_book_id ?? null,
  };
  const { form, set, submit, saving, error, drop } = useFormDraft<TextbookInput>(`textbook|${me}|${row?.id ?? "new"}`, initial, async (f, sent) => {
    const input = { ...f, title: f.title.trim(), historical_class_name: f.historical_class_name?.trim() || null, note: f.note?.trim() || null };
    if (!input.title || !input.start_date || !(input.class_id || input.historical_class_name || input.student_id)
      || (input.end_date && input.end_date < input.start_date)) return { error: "입력값을 확인하세요", sent };
    try {
      return await (row ? updateTextbookUse(row.id, input) : addTextbookUse(input, me, sent));
    } catch (e) {
      return { error: e instanceof Error ? e.message : String(e), sent };
    }
  });
  const busy = saving || deleting;
  const valid = !!(form.title.trim() && form.start_date && (form.class_id || form.historical_class_name?.trim() || form.student_id)
    && (!form.end_date || form.end_date >= form.start_date));
  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!valid || lock.current) return;
    lock.current = true;
    try {
      setDeleteError(undefined);
      if (await submit()) onSaved();
    } finally {
      lock.current = false;
    }
  };
  const remove = async () => {
    if (!row || lock.current || !window.confirm(`"${row.title}" 사용 이력을 삭제할까요?`)) return;
    lock.current = true;
    setDeleting(true);
    setDeleteError(undefined);
    try {
      const result = await deleteTextbookUse(row.id);
      if (result.error) setDeleteError(result.error);
      else { drop(); onSaved(); }
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : String(e));
    } finally {
      lock.current = false;
      setDeleting(false);
    }
  };

  return (
    <SidePanel open title={row ? "교재 사용 이력 수정" : "교재 사용 이력 추가"} onClose={() => { if (!lock.current) onClose(); }} footer={
      <>
        {row && <Button className="mr-auto" disabled={busy} loading={deleting} onClick={() => void remove()}><Trash2 />삭제</Button>}
        <Button type="submit" form={formId} variant="primary" loading={saving} disabled={busy || !valid}><Save />저장</Button>
      </>
    }>
      <form id={formId} ref={formRef} onSubmit={(e) => void save(e)}>
        <fieldset disabled={busy} className="space-y-4">
          <Field label="교재"><Input required list={listId} value={form.title} onChange={(e) => set({ title: e.target.value })} /></Field>
          {retryTitles && <LoadError onRetry={retryTitles} />}
          <datalist id={listId}>{titles.map((title) => <option key={title} value={title} />)}</datalist>
          <Field label="표지"><CoverPick title={form.title.trim()} /></Field>
          <Field label="단어장"><BookSelect label="단어장" options={options.vocab} value={form.vocab_book_id?.toString()} empty="없음"
            onChange={(value) => set({ vocab_book_id: value ? Number(value) : null })} /></Field>
          <Field label="반"><BookSelect label="반" options={options.classes} value={form.class_id} empty="선택 안 함"
            onChange={(value) => set(value ? { class_id: value, historical_class_name: null } : { class_id: null })} /></Field>
          <Field label="옛 반 이름"><Input value={form.historical_class_name ?? ""}
            onChange={(e) => set({ historical_class_name: e.target.value || null, ...(e.target.value ? { class_id: null } : {}) })} /></Field>
          <Field label="학생"><BookSelect label="학생" options={options.students} value={form.student_id} empty="선택 안 함"
            onChange={(value) => set({ student_id: value || null })} /></Field>
          <Field label="선생님"><BookSelect label="선생님" options={options.teachers} value={form.teacher_id} empty="선택 안 함"
            onChange={(value) => set({ teacher_id: value || null })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="시작일"><Input required type="date" value={form.start_date} onChange={(e) => set({ start_date: e.target.value })} /></Field>
            <Field label="끝일"><Input type="date" min={form.start_date || undefined} value={form.end_date ?? ""} onChange={(e) => set({ end_date: e.target.value || null })} /></Field>
          </div>
          <Field label="메모"><textarea value={form.note ?? ""} onChange={(e) => set({ note: e.target.value || null })} rows={3}
            className="block w-full rounded-md border border-border-control bg-background-field px-3 py-2 text-sm text-foreground" /></Field>
        </fieldset>
        {error && !busy && <SaveFailed error={error} label="교재 사용 이력" onRetry={() => formRef.current?.requestSubmit()} />}
        {deleteError && <div role="alert" title={deleteError} className="mt-2 text-sm text-destructive-600">삭제 안 됨</div>}
      </form>
    </SidePanel>
  );
}
