"use client";
import Link from "next/link";
import clsx from "clsx";
import { ExternalLink, Pencil } from "lucide-react";
import { DAY_LABEL, hhmm, mdLabel, to } from "@core";
import { Badge, Button, SidePanel } from "@/components/ui";
import { useClassPeek, type PeekLesson, type PeekSlot } from "./api";

export type PeekPick = { kind: "teacher" | "room" | "class"; id: string };
const DAYS = { MWF: "월수금", TTH: "화목", MF: "월금" } as Record<string, string>;
const PROGRAM = { elementary: "초등", middle: "중등" } as Record<string, string>;
const STATUS: Record<string, string> = { new: "신규", moving: "반 이동", leaving: "퇴원 예정", on_leave: "휴원" };

/** 시간표 칸을 눌렀을 때 반 정보를 한눈에. 이름을 누르면 그 대상으로 시간표가 바뀐다 */
export function ClassPeek({ classId, focusSlot, onClose, onPick, onEdit }: {
  classId?: string; focusSlot?: number; onClose: () => void; onPick: (p: PeekPick) => void; onEdit?: (slotId: number) => void;
}) {
  const q = useClassPeek(classId);
  const d = q.data;
  const pick = (p: PeekPick) => { onPick(p); onClose(); };
  const Chip = ({ p, children }: { p: PeekPick; children: React.ReactNode }) => (
    <button type="button" onClick={() => pick(p)} className="rounded px-1 text-foreground underline-offset-2 hover:bg-surface-300 hover:underline">{children}</button>
  );
  const meta = d && [PROGRAM[d.cls.program], DAYS[d.cls.days]].filter(Boolean).join(" · ");

  return (
    <SidePanel open={!!classId} onClose={onClose} title={d?.cls.name ?? "…"} description={meta || undefined}
      footer={classId && (<>
        {onEdit && focusSlot != null && <Button onClick={() => { onEdit(focusSlot); onClose(); }}><Pencil />수정</Button>}
        <Link href={to.class(classId)} className="inline-flex h-[26px] items-center gap-1.5 rounded-md border border-border-strong bg-background-button px-2.5 text-xs text-foreground hover:bg-surface-300"><ExternalLink size={14} />반 화면</Link>
      </>)}>
      {q.isPending && <div className="space-y-2">{[0, 1, 2, 3].map((i) => <div key={i} className="h-5 animate-pulse rounded bg-surface-200" />)}</div>}
      {q.error && <p className="text-sm text-destructive-600">{String(q.error)}</p>}
      {d && (
        <div className="space-y-6 text-sm">
          <dl className="grid grid-cols-[72px_1fr] gap-y-1.5">
            <dt className="text-foreground-lighter">담임</dt>
            <dd>{d.cls.homeroom_teacher_id ? <Chip p={{ kind: "teacher", id: d.cls.homeroom_teacher_id }}>{d.cls.teachers?.name}</Chip> : "—"}</dd>
            <dt className="text-foreground-lighter">교실</dt>
            <dd>{d.cls.room_id ? <Chip p={{ kind: "room", id: d.cls.room_id }}>{d.cls.rooms?.name ?? d.cls.room_id}</Chip> : "—"}</dd>
            <dt className="text-foreground-lighter">반 시간표</dt>
            <dd><Chip p={{ kind: "class", id: d.cls.id }}>{d.cls.name}</Chip></dd>
          </dl>

          <Section title="주간 수업" count={d.slots.length}>
            <ul className="divide-y rounded-md border">
              {d.slots.map((s) => <SlotRow key={s.id} s={s} focus={s.id === focusSlot} Chip={Chip} />)}
            </ul>
          </Section>

          <Section title="진도">
            <div className="grid grid-cols-2 gap-2">
              <LessonCard label="지난 수업" l={d.last} />
              <LessonCard label="다음 수업" l={d.next} />
            </div>
            {d.test && <p className="mt-2 text-xs text-foreground-light">단어시험 <span className="tabular">{mdLabel(d.test.date)}</span>{d.test.range && ` · ${d.test.range}`}</p>}
          </Section>

          <Section title="학생" count={d.students.length}>
            <ul className="flex flex-wrap gap-1.5">
              {d.students.map((s) => (
                <li key={s.id} className="inline-flex items-center gap-1 rounded-md border bg-surface-100 px-2 py-0.5 text-xs">
                  {s.name_ko}{s.name_en && <span className="text-foreground-lighter">{s.name_en}</span>}
                  {STATUS[s.status] && <Badge tone="warning">{STATUS[s.status]}</Badge>}
                </li>
              ))}
            </ul>
          </Section>
        </div>
      )}
    </SidePanel>
  );
}

function Section({ title, count, children }: { title: string; count?: number; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 text-xs text-foreground-lighter">{title}{count != null && <span className="tabular ml-1">{count}</span>}</h3>
      {children}
    </section>
  );
}

function SlotRow({ s, focus, Chip }: { s: PeekSlot; focus: boolean; Chip: (p: { p: PeekPick; children: React.ReactNode }) => React.ReactNode }) {
  return (
    <li className={clsx("flex items-center gap-2 px-2.5 py-1.5 text-xs", focus && "bg-brand-200")}>
      <span className="w-4 text-foreground-light">{DAY_LABEL[s.weekday]}</span>
      <span className="tabular w-[76px] text-foreground-light">{hhmm(s.start_time)}–{hhmm(s.end_time)}</span>
      <span className="min-w-0 flex-1 truncate text-foreground">{s.courses?.name ?? "수업"}</span>
      {s.teacher_id && <Chip p={{ kind: "teacher", id: s.teacher_id }}>{s.teachers?.name ?? s.teacher_id}</Chip>}
      {s.room_id && <Chip p={{ kind: "room", id: s.room_id }}>{s.room_id}</Chip>}
    </li>
  );
}

function LessonCard({ label, l }: { label: string; l: PeekLesson | null }) {
  return (
    <div className="rounded-md border bg-surface-100 p-2.5 text-xs">
      <p className="text-foreground-lighter">{label}{l && <span className="tabular ml-1">{mdLabel(l.date)}</span>}</p>
      {l ? (<>
        <p className="mt-1 truncate text-foreground">{[l.course, l.progress].filter(Boolean).join(" · ")}</p>
        {l.homework && <p className="mt-0.5 truncate text-foreground-light">숙제 {l.homework}</p>}
      </>) : <p className="mt-1 text-foreground-muted">—</p>}
    </div>
  );
}
