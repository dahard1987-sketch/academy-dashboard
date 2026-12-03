"use client";
import { useMemo, useState } from "react";
import clsx from "clsx";
import {
  BookOpen, BookX, Hand, Heart, Star, VolumeX, Clock, Sparkles, ThumbsUp, Undo2, Users, CheckSquare, Plus, Gift, EyeOff,
} from "lucide-react";
import { Badge, Button, Field, Input, SidePanel, Tabs } from "@/components/ui";
import { Skeleton } from "@/components/common";
import { supabase } from "@/lib/supabase";
import { CreditEvent, CreditReason, mdLabel, useQuery } from "@/lib/data";
import type { TabProps } from "./types";

const ICONS: Record<string, React.ComponentType<{ size?: number; strokeWidth?: number }>> = {
  book: BookOpen, "book-x": BookX, hand: Hand, heart: Heart, star: Star, "volume-x": VolumeX, clock: Clock, sparkles: Sparkles, thumbs: ThumbsUp,
};
const AVATAR = ["bg-subject-eng/20 text-subject-eng", "bg-subject-math/20 text-subject-math", "bg-subject-kor/20 text-subject-kor", "bg-subject-sci/20 text-subject-sci", "bg-brand/20 text-brand-600"];

export function CreditsTab({ cls, students, me }: TabProps) {
  const reasons = useQuery<CreditReason[]>(() => supabase.from("credit_reasons").select("*").or(`class_id.is.null,class_id.eq.${cls.id}`).order("points", { ascending: false }).returns<CreditReason[]>(), [cls.id]);
  const events = useQuery<CreditEvent[]>(() => supabase.from("credit_events").select("*").in("student_id", students.map((s) => s.id)).order("created_at", { ascending: false }).returns<CreditEvent[]>(), [students]);
  const [multi, setMulti] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [target, setTarget] = useState<string[] | null>(null);
  const [toast, setToast] = useState<string>();

  const total = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of events.data ?? []) m.set(e.student_id, (m.get(e.student_id) ?? 0) + e.points);
    return m;
  }, [events.data]);
  const nameOf = (id: string) => students.find((s) => s.id === id)?.name_ko ?? id;
  const reasonOf = (id: number | null) => (reasons.data ?? []).find((r) => r.id === id);

  const give = async (ids: string[], points: number, reason_id: number | null, note: string | null) => {
    const rows = ids.map((student_id) => ({ student_id, class_id: cls.id, reason_id, points, note, created_by: me.user_id }));
    const { error } = await supabase.from("credit_events").insert(rows);
    setToast(error ? `저장 실패: ${error.message}` : `${ids.length === students.length ? "반 전체" : ids.map(nameOf).join(", ")} ${points > 0 ? "+" : ""}${points}`);
    setTimeout(() => setToast(undefined), 2500);
    setTarget(null); setPicked([]); setMulti(false); events.reload();
  };
  const undo = async (id: number) => { await supabase.from("credit_events").delete().eq("id", id); events.reload(); };

  const onCard = (id: string) => {
    if (multi) setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
    else setTarget([id]);
  };

  if (reasons.loading || events.loading) return <div className="p-6"><Skeleton rows={6} /></div>;
  return (
    <div className="pb-10">
      <div className="flex flex-wrap items-center gap-2 border-b px-4 py-2 sm:px-6">
        <Button onClick={() => setTarget(students.map((s) => s.id))}><Users />반 전체</Button>
        <Button variant={multi ? "secondary" : "default"} onClick={() => { setMulti(!multi); setPicked([]); }}><CheckSquare />여러 명 선택</Button>
        {multi && <Button variant="primary" disabled={!picked.length} onClick={() => setTarget(picked)}>{picked.length}명에게 주기</Button>}
        {toast && <span className="ml-auto text-xs text-foreground-light">{toast}</span>}
      </div>

      <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3 sm:p-6 md:grid-cols-4 xl:grid-cols-6">
        {students.map((s, i) => {
          const on = picked.includes(s.id);
          return (
            <button key={s.id} onClick={() => onCard(s.id)}
              className={clsx("group flex flex-col items-center gap-2 rounded-xl border bg-surface-100 px-3 pb-3 pt-4 transition-[transform,box-shadow] hover:-translate-y-0.5 hover:shadow-xs",
                on && "border-brand ring-2 ring-brand")}>
              <span className={clsx("flex h-14 w-14 items-center justify-center rounded-full text-lg", AVATAR[i % AVATAR.length])}>{s.name_ko.slice(-2)}</span>
              <span className="w-full truncate text-center text-sm text-foreground">{s.name_ko}</span>
              <span className={clsx("tabular rounded-full px-2.5 py-0.5 text-sm", (total.get(s.id) ?? 0) < 0 ? "bg-destructive/10 text-destructive-600" : "bg-success/15 text-success-600")}>{total.get(s.id) ?? 0}</span>
            </button>
          );
        })}
      </div>

      <section className="px-4 sm:px-6">
        <h3 className="mb-2 text-sm text-foreground">최근 내역</h3>
        <ul className="divide-y rounded-md border">
          {(events.data ?? []).slice(0, 15).map((e) => {
            const r = reasonOf(e.reason_id);
            return (
              <li key={e.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                <span className={clsx("tabular w-10 text-right", e.points < 0 ? "text-destructive-600" : "text-success-600")}>{e.points > 0 ? "+" : ""}{e.points}</span>
                <span className="text-foreground">{nameOf(e.student_id)}</span>
                <span className="min-w-0 flex-1 truncate text-foreground-lighter">{r?.name ?? e.note ?? ""}</span>
                <span className="tabular text-xs text-foreground-muted">{mdLabel(e.created_at.slice(0, 10))}</span>
                <button onClick={() => undo(e.id)} className="rounded p-1 text-foreground-lighter hover:bg-surface-300" aria-label="되돌리기"><Undo2 size={14} /></button>
              </li>
            );
          })}
          {(events.data ?? []).length === 0 && <li className="px-3 py-6 text-center text-sm text-foreground-lighter">내역 없음</li>}
        </ul>
      </section>

      <GivePanel ids={target} students={students} reasons={reasons.data ?? []} classId={cls.id} onGive={give}
        onClose={() => setTarget(null)} onReasonsChange={reasons.reload} />
    </div>
  );
}

function GivePanel({ ids, students, reasons, classId, onGive, onClose, onReasonsChange }: {
  ids: string[] | null; students: TabProps["students"]; reasons: CreditReason[]; classId: string;
  onGive: (ids: string[], points: number, reason: number | null, note: string | null) => void; onClose: () => void; onReasonsChange: () => void;
}) {
  const [tab, setTab] = useState<"plus" | "minus" | "use">("plus");
  const [use, setUse] = useState({ points: "", note: "" });
  const [adding, setAdding] = useState({ name: "", points: "" });
  const title = !ids ? "" : ids.length === students.length ? "반 전체" : ids.length === 1 ? students.find((s) => s.id === ids[0])?.name_ko ?? "" : `${ids.length}명`;
  const list = reasons.filter((r) => !r.hidden && (tab === "plus" ? r.points > 0 : r.points < 0));

  const addReason = async () => {
    const p = Number(adding.points);
    if (!adding.name || !p) return;
    await supabase.from("credit_reasons").insert({ class_id: classId, name: adding.name, points: tab === "minus" ? -Math.abs(p) : Math.abs(p), icon: "sparkles" });
    setAdding({ name: "", points: "" }); onReasonsChange();
  };
  const hide = async (r: CreditReason) => { await supabase.from("credit_reasons").update({ hidden: true }).eq("id", r.id); onReasonsChange(); };

  return (
    <SidePanel open={!!ids} onClose={onClose} title={title}>
      <Tabs value={tab} onChange={setTab} items={[{ value: "plus", label: "칭찬" }, { value: "minus", label: "개선 필요" }, { value: "use", label: "사용" }]} />
      {tab !== "use" ? (
        <>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {list.map((r) => {
              const I = ICONS[r.icon ?? ""] ?? Sparkles;
              return (
                <div key={r.id} className="group relative">
                  <button onClick={() => ids && onGive(ids, r.points, r.id, null)}
                    className={clsx("flex w-full flex-col items-center gap-1.5 rounded-xl border px-2 py-3 transition-transform active:scale-95",
                      r.points > 0 ? "bg-success-200 hover:border-success-500" : "bg-destructive-200 hover:border-destructive-500")}>
                    <span className={clsx("flex h-10 w-10 items-center justify-center rounded-full", r.points > 0 ? "bg-success/20 text-success-600" : "bg-destructive/15 text-destructive-600")}><I size={20} strokeWidth={1.75} /></span>
                    <span className="text-center text-xs text-foreground">{r.name}</span>
                    <span className={clsx("tabular text-xs", r.points > 0 ? "text-success-600" : "text-destructive-600")}>{r.points > 0 ? "+" : ""}{r.points}</span>
                  </button>
                  {r.class_id && (
                    <button onClick={() => hide(r)} aria-label={`${r.name} 숨기기`} className="absolute right-1 top-1 hidden rounded p-0.5 text-foreground-lighter hover:bg-surface-300 group-hover:block"><EyeOff size={12} /></button>
                  )}
                </div>
              );
            })}
          </div>
          <div className="mt-5 flex items-end gap-2 rounded-md border border-dashed p-3">
            <Field label="이 반 사유 추가"><Input value={adding.name} placeholder="사유" onChange={(e) => setAdding({ ...adding, name: e.target.value })} className="h-[26px] text-xs" /></Field>
            <Input type="number" aria-label="점수" value={adding.points} placeholder="점수" onChange={(e) => setAdding({ ...adding, points: e.target.value })} className="h-[26px] w-16 text-xs" />
            <Button onClick={addReason} disabled={!adding.name || !Number(adding.points)}><Plus />추가</Button>
          </div>
        </>
      ) : (
        <div className="mt-4 space-y-4">
          <Field label="사용할 포인트"><Input type="number" min={1} value={use.points} onChange={(e) => setUse({ ...use, points: e.target.value })} /></Field>
          <Field label="사용처"><Input value={use.note} placeholder="예: 간식 교환" onChange={(e) => setUse({ ...use, note: e.target.value })} /></Field>
          <Button variant="primary" block disabled={!Number(use.points)} onClick={() => ids && onGive(ids, -Math.abs(Number(use.points)), null, `사용: ${use.note || "포인트 사용"}`)}>
            <Gift />차감
          </Button>
          <Badge>잔액은 모든 내역의 합계</Badge>
        </div>
      )}
    </SidePanel>
  );
}
