"use client";
import { useState } from "react";
import clsx from "clsx";
import { Pencil, Phone, Plus, Star, Trash2 } from "lucide-react";
import { Badge, Button } from "@/components/ui";
import { RELATION, contactName, type Contact, type ContactForm, type useNotes } from "./api";

const BOX = "h-[26px] rounded-md border border-border-control bg-control px-2 text-xs text-foreground outline-none focus:border-foreground-muted";

/** 연락처 카드. 카드를 누르면 그 대상으로 상담 시작(시각 기록) */
export function Contacts({ studentId, list, n, active, onStart }: {
  studentId: string; list: Contact[]; n: ReturnType<typeof useNotes>; active?: number; onStart: (c: Contact) => void;
}) {
  const [edit, setEdit] = useState<ContactForm | null>(null);
  const [err, setErr] = useState<string>();
  const [busy, setBusy] = useState(false);
  const open = (v: ContactForm | null) => { setEdit(v); setErr(undefined); };
  const save = async () => {
    if (!edit || busy) return;
    setBusy(true);
    const r = await n.saveContact(studentId, edit);
    setBusy(false);
    if (r.error) { setEdit(r.form); setErr(r.error); } else open(null);
  };
  const remove = async () => {
    const c = list.find((x) => x.id === edit?.id);
    if (!c || busy || !confirm(`${contactName(c)} ${c.phone ?? ""} 연락처 삭제`)) return;
    setBusy(true);
    const e = await n.removeContact(c.id);
    setBusy(false);
    if (e) setErr(e); else open(null);
  };
  const form = edit && <Form v={edit} set={setEdit} err={err} busy={busy} onSave={() => void save()} onCancel={() => open(null)} onRemove={list.some((c) => c.id === edit.id) ? () => void remove() : undefined} />;
  return (
    <div className="flex flex-wrap gap-2">
      {list.map((c) => edit?.id === c.id ? <div key={c.id}>{form}</div> : (
        <div key={c.id} className={clsx("group relative flex min-w-[168px] items-stretch rounded-md border bg-surface-100", active === c.id && "ring-2 ring-brand")}>
          <button onClick={() => onStart(c)} className="flex-1 px-3 py-2 text-left hover:bg-surface-200">
            <span className="flex items-center gap-1.5 text-sm text-foreground">{contactName(c)}{c.is_primary && <Badge tone="brand">주상담</Badge>}</span>
            <span className="tabular mt-0.5 flex items-center gap-1 text-xs text-foreground-light"><Phone size={11} />{c.phone || "—"}</span>
          </button>
          <button disabled={busy} onClick={() => open({ ...c })} aria-label={`${contactName(c)} 연락처 수정`} className="px-2 text-foreground-lighter hover:text-foreground"><Pencil size={13} /></button>
        </div>
      ))}
      {edit && !list.some((c) => c.id === edit.id) ? form
        : <button disabled={busy} onClick={() => open({ created_at: new Date().toISOString(), relation: list.length ? "father" : "mother", is_primary: list.length === 0 })} aria-label="연락처 추가"
            className="flex min-h-[54px] items-center rounded-md border border-dashed px-3 text-foreground-lighter hover:text-foreground"><Plus size={16} /></button>}
    </div>
  );
}

function Form({ v, set, err, busy, onSave, onCancel, onRemove }: {
  v: ContactForm; set: (v: ContactForm) => void; err?: string; busy: boolean; onSave: () => void; onCancel: () => void; onRemove?: () => void;
}) {
  return (
    <fieldset disabled={busy} className="flex flex-wrap items-center gap-1.5 rounded-md border bg-surface-100 p-2">
      <select aria-label="관계" value={v.relation ?? "mother"} onChange={(e) => set({ ...v, relation: e.target.value as Contact["relation"] })} className={BOX}>
        {Object.entries(RELATION).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
      </select>
      {v.relation === "other" && <input aria-label="관계 직접 입력" value={v.label ?? ""} onChange={(e) => set({ ...v, label: e.target.value })} className={clsx(BOX, "w-20")} />}
      <input aria-label="전화번호" type="tel" inputMode="tel" value={v.phone ?? ""} onChange={(e) => set({ ...v, phone: e.target.value })} className={clsx(BOX, "tabular w-32")} />
      <button onClick={() => set({ ...v, is_primary: !v.is_primary })} aria-label="주상담 대상" aria-pressed={!!v.is_primary}
        className={clsx("rounded p-1", v.is_primary ? "text-brand-600" : "text-foreground-muted hover:text-foreground")}><Star size={14} fill={v.is_primary ? "currentColor" : "none"} /></button>
      {onRemove && <button onClick={onRemove} disabled={busy} aria-label="연락처 삭제" className="rounded p-1 text-foreground-lighter hover:text-destructive-600"><Trash2 size={14} /></button>}
      <Button onClick={onCancel} disabled={busy}>취소</Button><Button variant="primary" onClick={onSave} loading={busy}>저장</Button>
      {err && <p role="alert" title={err} className="w-full text-xs text-destructive-600">저장 안 됨</p>}
    </fieldset>
  );
}
