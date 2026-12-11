"use client";
import { useState } from "react";
import clsx from "clsx";
import { Pencil, Phone, Plus, Star, Trash2 } from "lucide-react";
import { Badge, Button } from "@/components/ui";
import { RELATION, contactName, type Contact, type useNotes } from "./api";

const BOX = "h-[26px] rounded-md border border-border-control bg-control px-2 text-xs text-foreground outline-none focus:border-foreground-muted";

/** 연락처 카드. 카드를 누르면 그 대상으로 상담 시작(시각 기록) */
export function Contacts({ studentId, list, n, active, onStart }: {
  studentId: string; list: Contact[]; n: ReturnType<typeof useNotes>; active?: number; onStart: (c: Contact) => void;
}) {
  const [edit, setEdit] = useState<Partial<Contact> | null>(null);
  return (
    <div className="flex flex-wrap gap-2">
      {list.map((c) => edit?.id === c.id ? <Form key={c.id} v={edit} set={setEdit} n={n} studentId={studentId} /> : (
        <div key={c.id} className={clsx("group relative flex min-w-[168px] items-stretch rounded-md border bg-surface-100", active === c.id && "ring-2 ring-brand")}>
          <button onClick={() => onStart(c)} className="flex-1 px-3 py-2 text-left hover:bg-surface-200">
            <span className="flex items-center gap-1.5 text-sm text-foreground">{contactName(c)}{c.is_primary && <Badge tone="brand">주상담</Badge>}</span>
            <span className="tabular mt-0.5 flex items-center gap-1 text-xs text-foreground-light"><Phone size={11} />{c.phone || "—"}</span>
          </button>
          <button onClick={() => setEdit(c)} aria-label="연락처 수정" className="hidden px-2 text-foreground-lighter hover:text-foreground group-hover:block"><Pencil size={13} /></button>
        </div>
      ))}
      {edit && !edit.id ? <Form v={edit} set={setEdit} n={n} studentId={studentId} />
        : <button onClick={() => setEdit({ relation: list.length ? "father" : "mother", is_primary: list.length === 0 })} aria-label="연락처 추가"
            className="flex min-h-[54px] items-center rounded-md border border-dashed px-3 text-foreground-lighter hover:text-foreground"><Plus size={16} /></button>}
    </div>
  );
}

function Form({ v, set, n, studentId }: { v: Partial<Contact>; set: (v: Partial<Contact> | null) => void; n: ReturnType<typeof useNotes>; studentId: string }) {
  const [err, setErr] = useState<string>();
  const save = async () => { const e = await n.saveContact({ ...v, student_id: studentId }); if (e) setErr(e); else set(null); };
  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-md border bg-surface-100 p-2">
      <select aria-label="관계" value={v.relation ?? "mother"} onChange={(e) => set({ ...v, relation: e.target.value as Contact["relation"] })} className={BOX}>
        {Object.entries(RELATION).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
      </select>
      {v.relation === "other" && <input aria-label="관계 직접 입력" value={v.label ?? ""} onChange={(e) => set({ ...v, label: e.target.value })} className={clsx(BOX, "w-20")} />}
      <input aria-label="전화번호" type="tel" inputMode="tel" value={v.phone ?? ""} onChange={(e) => set({ ...v, phone: e.target.value })} className={clsx(BOX, "tabular w-32")} />
      <button onClick={() => set({ ...v, is_primary: !v.is_primary })} aria-label="주상담 대상" aria-pressed={!!v.is_primary}
        className={clsx("rounded p-1", v.is_primary ? "text-brand-600" : "text-foreground-muted hover:text-foreground")}><Star size={14} fill={v.is_primary ? "currentColor" : "none"} /></button>
      {v.id && <button onClick={async () => { await n.removeContact(v.id!); set(null); }} aria-label="삭제" className="rounded p-1 text-foreground-lighter hover:text-destructive-600"><Trash2 size={14} /></button>}
      <Button onClick={() => set(null)}>취소</Button><Button variant="primary" onClick={save}>저장</Button>
      {err && <p className="w-full text-xs text-destructive-600">{err}</p>}
    </div>
  );
}
