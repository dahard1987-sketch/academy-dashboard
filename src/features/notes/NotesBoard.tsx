"use client";
import { useState } from "react";
import clsx from "clsx";
import { Trash2, X } from "lucide-react";
import { dropDraft, getDraft, holdDraft, kstDate, kstTime, mdLabel, useDrafts } from "@core";
import { StudentLink } from "@entities/student";
import { TeacherLink } from "@entities/teacher";
import { LoadError } from "@ui";
import { Badge, Button, EmptyState, Tabs } from "@/components/ui";
import { ALREADY, contactName, RELATION, useNotes, type CNote, type Contact, type SentNote } from "./api";
import { Contacts } from "./Contacts";

type Student = { id: string; name_ko: string; name_en: string | null };
type Memo = { text: string; call?: { c: Contact; at: string }; sent?: SentNote };

/** 반 상담: 학생 목록 + 연락처(누르면 상담 시작·시각 기록) + 기록. single은 학생 화면용(목록 없이 한 명) */
export function NotesBoard({ students, me, single }: { students: Student[]; me: string; single?: boolean }) {
  const n = useNotes(students.map((s) => s.id));
  const [sid, setSid] = useState(students[0]?.id);
  const [kind, setKind] = useState<CNote["kind"]>("counseling");
  const [removing, setRemoving] = useState<Record<number, string | null>>({}); // null = 지우는 중, 문자열 = 실패
  const draft = useDrafts();
  const notes = n.data?.notes ?? [];
  const student = students.find((s) => s.id === sid);
  const contacts = (n.data?.contacts ?? []).filter((c) => c.student_id === sid);
  const mine = notes.filter((x) => x.student_id === sid);
  const author = (id: string | null) => {
    const a = n.data?.authors.find((x) => x.user_id === id);
    return a?.teacher_id ? <TeacherLink t={{ id: a.teacher_id, name: a.display_name }} /> : a?.display_name ?? "—";
  };
  // 쓰던 글, 상담 대상, 시작 시각은 학생과 종류마다 남는다
  const key = `note|${sid}|${kind}`;
  const d = draft<Memo>(key), text = d?.patch.text ?? "", call = d?.patch.call;
  const write = (k: string, p: Partial<Memo>) => {
    const next = { text: "", ...getDraft<Memo>(k)?.patch, ...p };
    if (next.text || next.call || next.sent) holdDraft(k, next); else dropDraft(k);
  };
  const start = (c: Contact) => {
    setKind("counseling");
    if (getDraft(`note|${sid}|counseling`)?.saving) return;
    write(`note|${sid}|counseling`, { call: { c, at: new Date().toISOString() } });
  };
  const writing = (id: string) => (["counseling", "note"] as const).some((k) => draft<Memo>(`note|${id}|${k}`)?.patch.text);

  const save = async () => {
    const cur = getDraft<Memo>(key);
    if (!sid || !cur?.patch.text.trim() || cur.saving) return;
    const { text, call, sent } = cur.patch;
    holdDraft(key, cur.patch, { saving: true });
    const r = await n.addNote({ student_id: sid, kind, content: text.trim(), created_by: me,
      ...(call ? { contact_id: call.c.id, target: call.c.relation, target_label: call.c.label, contacted_at: call.at } : {}) }, sent);
    if (getDraft(key)?.patch !== cur.patch) return; // 그 사이 로그아웃
    if (r.error) holdDraft(key, { text, call, sent: r.sent }, { saving: false, error: r.error }); else dropDraft(key);
  };
  const remove = async (x: CNote) => {
    if (!confirm(`${mdLabel(kstDate(x.contacted_at ?? x.created_at))} ${x.kind === "note" ? "특이사항" : "상담"} 기록 삭제\n${x.content.slice(0, 40)}`)) return;
    setRemoving((r) => ({ ...r, [x.id]: null }));
    const e = await n.removeNote(x.id);
    setRemoving(({ [x.id]: _, ...r }) => (e ? { ...r, [x.id]: e } : r));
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
                <button onClick={() => setSid(s.id)} className={clsx("flex w-full items-center gap-2 px-4 py-2 text-left text-sm", s.id === sid ? "bg-surface-300 text-foreground" : "text-foreground-light hover:bg-surface-200")}>
                  <span className="min-w-0 flex-1 truncate">{s.name_ko}{/* link-ok */}</span>
                  {writing(s.id) && <span className="text-[11px] text-warning-600">작성 중</span>}
                  {pri && <span className="text-[11px] text-foreground-muted">{contactName(pri)}</span>}
                  {cnt > 0 && <span className="tabular text-xs text-foreground-muted">{cnt}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </aside>}
      <div className="min-w-0 flex-1 space-y-5 p-4 sm:p-6">
        {!single && <h3 className="text-base text-foreground">{student && <StudentLink s={student}>{student.name_ko} <span className="text-sm text-foreground-lighter">{student.name_en}</span></StudentLink>}</h3>}
        {sid && n.data && <Contacts key={sid} studentId={sid} list={contacts} n={n} active={call?.c.id} onStart={start} />}
        <div className="rounded-md border bg-surface-100">
          <div className="flex items-center gap-3 px-3 pt-1">
            <Tabs value={kind} onChange={setKind} items={[{ value: "counseling", label: "상담 기록" }, { value: "note", label: "특이사항" }]} className="border-b-0" />
            {kind === "counseling" && call && <span className="tabular ml-auto flex items-center gap-1 text-xs text-foreground-light">{contactName(call.c)} {kstTime(call.at)}<button onClick={() => write(key, { call: undefined })} disabled={d?.saving} aria-label="상담 대상 지우기" className="rounded p-0.5 hover:bg-surface-300"><X size={12} /></button></span>}
          </div>
          <textarea value={text} disabled={d?.saving} onChange={(e) => write(key, { text: e.target.value })} rows={4} aria-label="내용"
            className="block w-full resize-y border-t bg-background-field px-3 py-2 text-sm text-foreground outline-none" />
          <div className="flex items-center justify-end gap-3 border-t px-3 py-2">{d?.error && <span role="alert" title={d.error} className="text-xs text-destructive-600">{d.error === ALREADY ? ALREADY : "저장 안 됨"}</span>}<Button variant="primary" onClick={save} loading={d?.saving} disabled={!text.trim()}>저장</Button></div>
        </div>
        <ul className="space-y-3">
          {mine.map((x) => (
            <li key={x.id} className="rounded-md border px-4 py-3">
              <div className="mb-1.5 flex flex-wrap items-center gap-2 text-xs text-foreground-lighter">
                <Badge tone={x.kind === "note" ? "warning" : "default"}>{x.kind === "note" ? "특이사항" : "상담"}</Badge>
                {x.target && <span className="text-foreground-light">{x.target === "other" && x.target_label ? x.target_label : RELATION[x.target]}</span>}
                <span className="tabular">{mdLabel(kstDate(x.contacted_at ?? x.created_at))}{x.contacted_at && ` ${kstTime(x.contacted_at)}`}</span>
                <span>· {author(x.created_by)}</span>
                {x.created_by === me && <button onClick={() => void remove(x)} disabled={removing[x.id] === null} className="ml-auto rounded p-1 hover:bg-surface-300 disabled:opacity-40" aria-label="기록 삭제"><Trash2 size={13} /></button>}
              </div>
              <p className="whitespace-pre-line text-sm text-foreground">{x.content}</p>
              {removing[x.id] && <p role="alert" title={removing[x.id]!} className="mt-1 text-xs text-destructive-600">삭제 안 됨</p>}
            </li>
          ))}
          {!n.isPending && mine.length === 0 && <li className="py-6 text-center text-sm text-foreground-lighter">기록 없음</li>}
        </ul>
      </div>
    </div>
  );
}
