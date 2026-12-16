"use client";
import { useState } from "react";
import clsx from "clsx";
import { Trash2 } from "lucide-react";
import { mdLabel } from "@core";
import { LoadError } from "@ui";
import { Badge, Button, EmptyState, Tabs } from "@/components/ui";
import { contactName, RELATION, useNotes, type CNote, type Contact } from "./api";
import { Contacts } from "./Contacts";

type Student = { id: string; name_ko: string; name_en: string | null };
const hm = (ts: string) => new Date(ts).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false });

/** 반 상담: 학생 목록 + 연락처(누르면 상담 시작·시각 기록) + 기록. single은 학생 화면용(목록 없이 한 명) */
export function NotesBoard({ students, me, single }: { students: Student[]; me: string; single?: boolean }) {
  const n = useNotes(students.map((s) => s.id));
  const [sid, setSid] = useState(students[0]?.id);
  const [kind, setKind] = useState<CNote["kind"]>("counseling");
  const [text, setText] = useState("");
  const [call, setCall] = useState<{ c: Contact; at: string }>();
  const [err, setErr] = useState<string>();
  const [saving, setSaving] = useState(false);
  const notes = n.data?.notes ?? [];
  const student = students.find((s) => s.id === sid);
  const contacts = (n.data?.contacts ?? []).filter((c) => c.student_id === sid);
  const mine = notes.filter((x) => x.student_id === sid);
  const author = (id: string | null) => n.data?.authors.find((a) => a.user_id === id)?.display_name ?? "—";
  const pickStudent = (id: string) => { setSid(id); setCall(undefined); setText(""); setErr(undefined); };

  const save = async () => {
    if (!sid || !text.trim() || saving) return;
    setSaving(true);
    const c = kind === "counseling" ? call?.c : undefined;
    const e = await n.addNote({ student_id: sid, kind, content: text.trim(), created_by: me,
      ...(c ? { contact_id: c.id, target: c.relation, target_label: c.label, contacted_at: call!.at } : {}) });
    setSaving(false); setErr(e);
    if (!e) { setText(""); setCall(undefined); }
  };

  if (!students.length) return <div className="p-6"><EmptyState title="학생 없음" /></div>;
  if (n.error && !n.data) return <LoadError onRetry={() => void n.refetch()} />;
  return (
    <div className="flex min-h-full flex-col lg:flex-row">
      {!single && <aside className="border-b lg:w-60 lg:shrink-0 lg:border-b-0 lg:border-r">
        <ul className="max-h-48 overflow-y-auto lg:max-h-none">
          {students.map((s) => {
            const cnt = notes.filter((x) => x.student_id === s.id).length;
            const pri = n.data?.contacts.find((c) => c.student_id === s.id && c.is_primary);
            return (
              <li key={s.id}>
                <button onClick={() => pickStudent(s.id)} className={clsx("flex w-full items-center gap-2 px-4 py-2 text-left text-sm", s.id === sid ? "bg-surface-300 text-foreground" : "text-foreground-light hover:bg-surface-200")}>
                  <span className="min-w-0 flex-1 truncate">{s.name_ko}</span>
                  {pri && <span className="text-[11px] text-foreground-muted">{contactName(pri)}</span>}
                  {cnt > 0 && <span className="tabular text-xs text-foreground-muted">{cnt}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </aside>}
      <div className="min-w-0 flex-1 space-y-5 p-4 sm:p-6">
        {!single && <h3 className="text-base text-foreground">{student?.name_ko} <span className="text-sm text-foreground-lighter">{student?.name_en}</span></h3>}
        {sid && <Contacts studentId={sid} list={contacts} n={n} active={call?.c.id} onStart={(c) => { setKind("counseling"); setCall({ c, at: new Date().toISOString() }); }} />}
        <div className="rounded-md border bg-surface-100">
          <div className="flex items-center gap-3 px-3 pt-1">
            <Tabs value={kind} onChange={setKind} items={[{ value: "counseling", label: "상담 기록" }, { value: "note", label: "특이사항" }]} className="border-b-0" />
            {kind === "counseling" && call && <span className="tabular ml-auto text-xs text-foreground-light">{contactName(call.c)} · {hm(call.at)}</span>}
          </div>
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} aria-label="내용"
            className="block w-full resize-y border-t bg-background-field px-3 py-2 text-sm text-foreground outline-none" />
          <div className="flex items-center justify-end gap-3 border-t px-3 py-2">{err && <span role="alert" title={err} className="text-xs text-destructive-600">저장 안 됨</span>}<Button variant="primary" onClick={save} loading={saving} disabled={!text.trim()}>저장</Button></div>
        </div>
        <ul className="space-y-3">
          {mine.map((x) => (
            <li key={x.id} className="rounded-md border px-4 py-3">
              <div className="mb-1.5 flex flex-wrap items-center gap-2 text-xs text-foreground-lighter">
                <Badge tone={x.kind === "note" ? "warning" : "default"}>{x.kind === "note" ? "특이사항" : "상담"}</Badge>
                {x.target && <span className="text-foreground-light">{x.target === "other" && x.target_label ? x.target_label : RELATION[x.target]}</span>}
                <span className="tabular">{mdLabel((x.contacted_at ?? x.created_at).slice(0, 10))}{x.contacted_at && ` ${hm(x.contacted_at)}`}</span>
                <span>· {author(x.created_by)}</span>
                {x.created_by === me && <button onClick={() => n.removeNote(x.id)} className="ml-auto rounded p-1 hover:bg-surface-300" aria-label="삭제"><Trash2 size={13} /></button>}
              </div>
              <p className="whitespace-pre-line text-sm text-foreground">{x.content}</p>
            </li>
          ))}
          {!n.isPending && mine.length === 0 && <li className="py-6 text-center text-sm text-foreground-lighter">기록 없음</li>}
        </ul>
      </div>
    </div>
  );
}
