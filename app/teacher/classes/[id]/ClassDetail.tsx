"use client";
import Link from "next/link";
import { useState } from "react";
import clsx from "clsx";
import { Search, Table2, CalendarDays, ClipboardList, Download, MessageSquare } from "lucide-react";
import { ProductMenuGroup, ProductMenuItem } from "@/components/AppShell";
import { SessionRow } from "@/components/Schedule";
import { subjectTint } from "@/lib/subject";
import { Badge, Button, EmptyState, Input } from "@/components/ui";
import { Attendance, ME_TEACHER, SUBJECT_LABEL, attendanceFor, classOf, classes, homework, roomOf, sessions, studentOf } from "@/lib/mock";

const mine = classes.filter((c) => c.teacherId === ME_TEACHER);

export function ClassMenu({ id }: { id: string }) {
  const [q, setQ] = useState("");
  return (
    <>
      <div className="border-b px-3 py-3">
        <p className="mb-2 px-1 text-sm text-foreground">내 반</p>
        <div className="relative">
          <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-foreground-muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="반 검색" className="h-[26px] pl-7 text-xs" />
        </div>
      </div>
      <ProductMenuGroup title={`반 (${mine.length})`}>
        {mine.filter((c) => c.name.includes(q.trim())).map((c) => (
          <ProductMenuItem key={c.id} href={`/teacher/classes/${c.id}`} active={c.id === id}
            right={<span className="tabular text-xs text-foreground-muted">{c.studentIds.length}</span>}>
            <span className="flex items-center gap-2"><Table2 size={14} strokeWidth={1.5} className="shrink-0 text-foreground-lighter" />{c.name}</span>
          </ProductMenuItem>
        ))}
      </ProductMenuGroup>
      <ProductMenuGroup title="다른 선생님 반">
        {classes.filter((c) => c.teacherId !== ME_TEACHER).slice(0, 4).map((c) => (
          <li key={c.id} className="flex h-7 items-center gap-2 px-2 text-sm text-foreground-muted">
            <Table2 size={14} strokeWidth={1.5} className="shrink-0" /><span className="truncate">{c.name}</span>
          </li>
        ))}
      </ProductMenuGroup>
    </>
  );
}

const attCell: Record<Attendance, { cls: string; label: string }> = {
  present: { cls: "text-success-600", label: "출석" },
  late: { cls: "text-warning-600", label: "지각" },
  absent: { cls: "text-destructive-600", label: "결석" },
  none: { cls: "text-foreground-muted", label: "-" },
};
const lessonDates = ["11/16", "11/18", "11/20", "11/23", "11/25", "11/27"];

export function ClassDetail({ id }: { id: string }) {
  const c = classOf(id);
  const [view, setView] = useState<"students" | "schedule" | "homework">("students");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const rows = c.studentIds.map((sid) => {
    const st = studentOf(sid);
    const att = attendanceFor(sid, id);
    return { st, att, rate: Math.round((att.filter((a) => a === "present").length / att.length) * 100) };
  }).filter((r) => r.st.name.includes(q.trim()));
  const list = sessions.filter((s) => s.classId === id).sort((a, b) => a.day - b.day || a.start - b.start);
  const hw = homework.filter((h) => h.classId === id);
  const toggle = (sid: string) => setSelected((s) => { const n = new Set(s); n.has(sid) ? n.delete(sid) : n.add(sid); return n; });

  return (
    <div className="flex h-full flex-col">
      {/* 상단: 반 탭(모바일 대체) + 보기 전환 툴바 */}
      <div className="scrollbar-none flex h-10 shrink-0 items-center gap-1 overflow-x-auto border-b px-2 lg:hidden">
        {mine.map((x) => (
          <Link key={x.id} href={`/teacher/classes/${x.id}`} className={clsx("shrink-0 rounded-md px-2 py-1 text-xs", x.id === id ? "bg-surface-300 text-foreground" : "text-foreground-lighter")}>{x.name}</Link>
        ))}
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b px-3 py-2">
        <div className="inline-flex overflow-hidden rounded-md border border-border-strong">
          {([["students", "학생", Table2], ["schedule", "일정", CalendarDays], ["homework", "과제", ClipboardList]] as const).map(([v, l, I]) => (
            <button key={v} onClick={() => setView(v)}
              className={clsx("flex h-[26px] items-center gap-1.5 border-r px-2.5 text-xs last:border-r-0", view === v ? "bg-surface-300 text-foreground" : "bg-background-button text-foreground-lighter hover:text-foreground")}>
              <I size={13} strokeWidth={1.5} />{l}
            </button>
          ))}
        </div>
        {view === "students" && (
          <div className="relative">
            <Search size={13} className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-foreground-muted" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="이름" className="h-[26px] w-40 pl-7 text-xs" />
          </div>
        )}
        <span className="hidden text-xs text-foreground-lighter md:inline">
          {SUBJECT_LABEL[c.subject]} · {c.level} · {[...new Set(list.map((s) => roomOf(s.roomId).name))].join(", ")} · 정원 {c.capacity}명
        </span>
        <div className="ml-auto flex items-center gap-2">
          {selected.size > 0 && <Button><MessageSquare />보호자 {selected.size}명에게 알림</Button>}
          <Button><Download />내보내기</Button>
        </div>
      </div>

      {view === "students" && (
        <>
          <div className="min-h-0 flex-1 overflow-auto">
            <table className="w-max min-w-full border-separate border-spacing-0 text-xs">
              <thead className="sticky top-0 z-10">
                <tr className="bg-surface-75 text-left">
                  <th className="sticky left-0 z-10 w-10 border-b border-r bg-surface-75 px-3"><input type="checkbox" aria-label="전체 선택" className="accent-[rgb(var(--brand))]"
                    checked={selected.size === rows.length && rows.length > 0} onChange={(e) => setSelected(e.target.checked ? new Set(rows.map((r) => r.st.id)) : new Set())} /></th>
                  <Th name="이름" type="text" sticky />
                  <Th name="학교" type="text" />
                  <Th name="학년" type="text" />
                  {lessonDates.map((d) => <Th key={d} name={d} type="출결" narrow />)}
                  <Th name="출석률" type="%" narrow />
                  <Th name="보호자" type="tel" />
                </tr>
              </thead>
              <tbody>
                {rows.map(({ st, att, rate }) => (
                  <tr key={st.id} className={clsx("group", selected.has(st.id) && "[&>td]:bg-brand-300")}>
                    <td className="sticky left-0 z-[1] h-9 border-b border-r bg-background px-3 group-hover:bg-surface-75"><input type="checkbox" aria-label={`${st.name} 선택`} checked={selected.has(st.id)} onChange={() => toggle(st.id)} className="accent-[rgb(var(--brand))]" /></td>
                    <Td sticky className="text-foreground">{st.name}</Td>
                    <Td>{st.school}</Td>
                    <Td>{st.grade}</Td>
                    {att.map((a, i) => <Td key={i} className={clsx("text-center", attCell[a].cls)}>{attCell[a].label}</Td>)}
                    <Td className="tabular text-right">{rate < 70 ? <Badge tone="destructive">{rate}%</Badge> : `${rate}%`}</Td>
                    <Td className="tabular font-mono text-foreground-lighter">010-{(1000 + (st.id.length * 731 + Number(st.id.slice(1)) * 97) % 9000)}-{(1000 + Number(st.id.slice(1)) * 389 % 9000)}</Td>
                  </tr>
                ))}
              </tbody>
            </table>
            {rows.length === 0 && <div className="p-6"><EmptyState title={`‘${q}’ 없음`} /></div>}
          </div>
          <footer className="flex h-10 shrink-0 items-center gap-3 border-t px-3 text-xs text-foreground-lighter">
            <span className="tabular">{rows.length}명</span>
          </footer>
        </>
      )}

      {view === "schedule" && (
        <div className="max-w-2xl space-y-2 p-4 sm:p-6">
          {list.map((s) => <SessionRow key={s.id} s={s} showDay />)}
          <Link href="/teacher/schedule" className="inline-block pt-2 text-sm text-brand-600 hover:underline">일정 편집</Link>
        </div>
      )}

      {view === "homework" && (
        <div className="max-w-2xl p-4 sm:p-6">
          {hw.length === 0 ? (
            <EmptyState title="과제 없음" action={<Button variant="primary">과제 등록</Button>} />
          ) : (
            <ul className="divide-y rounded-lg border bg-surface-100">
              {hw.map((h) => (
                <li key={h.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-foreground">{h.title}</p>
                    <p className="text-xs text-foreground-lighter">마감 {h.due} · 제출 {Math.round(c.studentIds.length * 0.6)}/{c.studentIds.length}명</p>
                  </div>
                  <Badge tone="warning">채점 전</Badge>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function Th({ name, type, sticky, narrow }: { name: string; type: string; sticky?: boolean; narrow?: boolean }) {
  return (
    <th className={clsx("h-9 whitespace-nowrap border-b border-r bg-surface-75 px-3 font-normal", narrow ? "min-w-[72px]" : "min-w-[120px]", sticky && "sticky left-10 z-10")}>
      <span className="text-foreground">{name}</span>
      <span className="ml-1.5 font-mono text-[10px] text-foreground-muted">{type}</span>
    </th>
  );
}
function Td({ children, className, sticky }: { children: React.ReactNode; className?: string; sticky?: boolean }) {
  return <td className={clsx("h-9 whitespace-nowrap border-b border-r bg-background px-3 text-foreground-light group-hover:bg-surface-75", sticky && "sticky left-10 z-[1]", className)}>{children}</td>;
}

