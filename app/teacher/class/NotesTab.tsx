"use client";
import { useState } from "react";
import clsx from "clsx";
import { Trash2 } from "lucide-react";
import { Badge, Button, EmptyState, Tabs } from "@/components/ui";
import { Skeleton } from "@/components/common";
import { supabase } from "@/lib/supabase";
import { Note, mdLabel, useQuery } from "@/lib/data";
import type { TabProps } from "./types";

export function NotesTab({ students, me }: TabProps) {
  const [sid, setSid] = useState(students[0]?.id);
  const [kind, setKind] = useState<Note["kind"]>("counseling");
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const notes = useQuery<Note[]>(() => supabase.from("counseling_notes").select("*").in("student_id", students.map((s) => s.id)).order("created_at", { ascending: false }).returns<Note[]>(), [students]);
  const authors = useQuery<{ user_id: string; display_name: string }[]>(() => supabase.from("profiles").select("user_id,display_name"), []);
  const authorOf = (id: string | null) => authors.data?.find((a) => a.user_id === id)?.display_name ?? "-";
  const count = (id: string) => (notes.data ?? []).filter((n) => n.student_id === id).length;
  const mine = (notes.data ?? []).filter((n) => n.student_id === sid);
  const student = students.find((s) => s.id === sid);

  const add = async () => {
    if (!sid || !text.trim()) return;
    setSaving(true);
    await supabase.from("counseling_notes").insert({ student_id: sid, kind, content: text.trim(), created_by: me.user_id });
    setSaving(false); setText(""); notes.reload();
  };
  const remove = async (id: number) => { await supabase.from("counseling_notes").delete().eq("id", id); notes.reload(); };

  if (!students.length) return <div className="p-6"><EmptyState title="학생 없음" /></div>;
  return (
    <div className="flex min-h-full flex-col lg:flex-row">
      <aside className="border-b lg:w-60 lg:shrink-0 lg:border-b-0 lg:border-r">
        <ul className="max-h-48 overflow-y-auto lg:max-h-none">
          {students.map((s) => (
            <li key={s.id}>
              <button onClick={() => setSid(s.id)} className={clsx("flex w-full items-center px-4 py-2 text-left text-sm", s.id === sid ? "bg-surface-300 text-foreground" : "text-foreground-light hover:bg-surface-200")}>
                <span className="min-w-0 flex-1 truncate">{s.name_ko}</span>
                {count(s.id) > 0 && <span className="tabular text-xs text-foreground-muted">{count(s.id)}</span>}
              </button>
            </li>
          ))}
        </ul>
      </aside>
      <div className="min-w-0 flex-1 p-4 sm:p-6">
        <h3 className="text-base text-foreground">{student?.name_ko} <span className="text-sm text-foreground-lighter">{student?.name_en}</span></h3>
        <div className="mt-4 rounded-md border bg-surface-100">
          <div className="px-3 pt-1"><Tabs value={kind} onChange={setKind} items={[{ value: "counseling", label: "상담 기록" }, { value: "note", label: "특이사항" }]} className="border-b-0" /></div>
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} aria-label="내용"
            className="block w-full resize-y border-t bg-background-field px-3 py-2 text-sm text-foreground outline-none placeholder:text-foreground-muted"
            placeholder={kind === "counseling" ? "상담 내용" : "특이사항"} />
          <div className="flex justify-end border-t px-3 py-2"><Button variant="primary" onClick={add} loading={saving} disabled={!text.trim()}>저장</Button></div>
        </div>
        {notes.loading ? <div className="mt-6"><Skeleton /></div> : (
          <ul className="mt-6 space-y-3">
            {mine.map((n) => (
              <li key={n.id} className="rounded-md border px-4 py-3">
                <div className="mb-1.5 flex items-center gap-2 text-xs text-foreground-lighter">
                  <Badge tone={n.kind === "note" ? "warning" : "default"}>{n.kind === "note" ? "특이사항" : "상담"}</Badge>
                  <span className="tabular">{mdLabel(n.created_at.slice(0, 10))}</span>
                  <span>· {authorOf(n.created_by)}</span>
                  {n.created_by === me.user_id && <button onClick={() => remove(n.id)} className="ml-auto rounded p-1 hover:bg-surface-300" aria-label="삭제"><Trash2 size={13} /></button>}
                </div>
                <p className="whitespace-pre-line text-sm text-foreground">{n.content}</p>
              </li>
            ))}
            {mine.length === 0 && <li className="py-6 text-center text-sm text-foreground-lighter">기록 없음</li>}
          </ul>
        )}
      </div>
    </div>
  );
}
