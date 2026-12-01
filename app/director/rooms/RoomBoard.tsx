"use client";
import { useState } from "react";
import clsx from "clsx";
import { subjectTint } from "@/lib/subject";
import { Card, CardHeader, PageContainer, PageHeader, PageSection } from "@/components/ui";
import { DAYS, NOW, classOf, findConflicts, fmt, roomOccupancy, rooms, sessions, teacherOf } from "@/lib/mock";

const heat = (p: number) =>
  p === 0 ? "bg-surface-200 text-foreground-muted"
  : p < 25 ? "bg-brand/10 text-foreground-light"
  : p < 40 ? "bg-brand/25 text-foreground"
  : p < 55 ? "bg-brand/45 text-foreground"
  : "bg-brand text-white";

export function RoomBoard() {
  const [day, setDay] = useState(NOW.day);
  const conflicts = findConflicts(sessions);
  const from = day === 5 ? 9 : 14;
  const to = day === 5 ? 17 : 22;
  const pct = (m: number) => ((m - from * 60) / ((to - from) * 60)) * 100;
  const hours = Array.from({ length: to - from + 1 }, (_, i) => from + i);

  return (
    <>
      <PageHeader title="강의실 점유" />
      <PageContainer>
        <PageSection>
          <Card>
            <div className="relative overflow-x-auto p-4">
              <table className="w-full min-w-[560px] border-separate border-spacing-1 text-center text-sm">
                <thead>
                  <tr>
                    <th className="w-28" />
                    {DAYS.map((d, i) => (
                      <th key={d} className={clsx("pb-1 text-xs font-normal", i === day ? "text-foreground" : "text-foreground-lighter")}>
                        {d}{i === NOW.day && " · 오늘"}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rooms.map((r) => (
                    <tr key={r.id}>
                      <th className="pr-3 text-left font-normal">
                        <span className="block text-sm text-foreground">{r.name}</span>
                        <span className="block text-xs text-foreground-lighter">{r.seats}석 · {r.floor}층</span>
                      </th>
                      {DAYS.map((_, d) => {
                        const p = roomOccupancy(r.id, d);
                        const bad = sessions.some((s) => s.roomId === r.id && s.day === d && conflicts.has(s.id));
                        return (
                          <td key={d} className="p-0">
                            <button onClick={() => setDay(d)} aria-pressed={d === day}
                              aria-label={`${r.name} ${DAYS[d]}요일 ${p}%${bad ? ", 중복 있음" : ""}`}
                              className={clsx("tabular relative h-10 w-full rounded-md text-xs transition-shadow", heat(p),
                                d === day && "shadow-[inset_0_0_0_1px_rgb(var(--foreground)/0.5)]",
                                bad && "shadow-[inset_0_0_0_2px_rgb(var(--destructive))]")}>
                              {p}%
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center gap-4 border-t px-5 py-3 text-xs text-foreground-lighter">
              <span className="flex items-center gap-1.5">0%
                <span className="flex overflow-hidden rounded-sm">{["bg-surface-200", "bg-brand/10", "bg-brand/25", "bg-brand/45", "bg-brand"].map((c) => <span key={c} className={clsx("h-2.5 w-5", c)} />)}</span>100%</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-5 rounded-sm shadow-[inset_0_0_0_2px_rgb(var(--destructive))]" />중복</span>
            </div>
          </Card>
        </PageSection>

        <PageSection>
          <Card>
            <CardHeader title={`${DAYS[day]}요일`}
              action={<div className="inline-flex overflow-hidden rounded-md border border-border-strong">
                {DAYS.map((d, i) => (
                  <button key={d} onClick={() => setDay(i)} className={clsx("h-[26px] w-8 border-r text-xs last:border-r-0", i === day ? "bg-surface-300 text-foreground" : "bg-background-button text-foreground-lighter hover:text-foreground")}>{d}</button>
                ))}
              </div>} />
            <div className="relative overflow-x-auto p-4">
              <div className="min-w-[720px]">
                <div className="relative ml-28 h-5">
                  {hours.map((h) => <span key={h} className="tabular absolute -translate-x-1/2 text-[11px] text-foreground-muted" style={{ left: `${pct(h * 60)}%` }}>{h}</span>)}
                </div>
                <div className="space-y-1">
                  {rooms.map((r) => {
                    const list = sessions.filter((s) => s.roomId === r.id && s.day === day).sort((a, b) => a.start - b.start);
                    return (
                      <div key={r.id} className="flex items-stretch">
                        <div className="w-28 shrink-0 py-2 pr-3">
                          <p className="text-sm text-foreground">{r.name}</p>
                          <p className="tabular text-xs text-foreground-lighter">{roomOccupancy(r.id, day)}%</p>
                        </div>
                        <div className="relative h-14 flex-1 rounded-md border border-border-muted bg-surface-75">
                          {hours.map((h) => <div key={h} className="absolute bottom-0 top-0 border-l border-border-muted" style={{ left: `${pct(h * 60)}%` }} />)}
                          {list.map((s, i) => {
                            const c = classOf(s.classId);
                            const bad = conflicts.has(s.id);
                            const lower = bad && list.slice(0, i).some((o) => conflicts.has(o.id) && o.start < s.end && s.start < o.end);
                            return (
                              <div key={s.id}
                                className={clsx("absolute overflow-hidden rounded border px-2", bad ? "border-destructive bg-destructive-200" : subjectTint[c.subject].block)}
                                style={{ left: `${pct(s.start)}%`, width: `${pct(s.end) - pct(s.start)}%`, top: bad ? (lower ? "50%" : "3px") : "3px", height: bad ? "calc(50% - 4px)" : "calc(100% - 6px)" }}>
                                <p className="truncate pt-1 text-xs text-foreground">{c.name}</p>
                                {!bad && <p className="tabular truncate text-[11px] text-foreground-lighter">{fmt(s.start)}–{fmt(s.end)} · {teacherOf(c.teacherId).name} · {c.studentIds.length}/{r.seats}석</p>}
                              </div>
                            );
                          })}
                          {day === NOW.day && <div className="pointer-events-none absolute bottom-0 top-0 z-10 w-px bg-brand" style={{ left: `${pct(NOW.minutes)}%` }} />}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </Card>
        </PageSection>
      </PageContainer>
    </>
  );
}
