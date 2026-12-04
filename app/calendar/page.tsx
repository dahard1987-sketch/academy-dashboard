"use client";
import { useMemo, useState } from "react";
import clsx from "clsx";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { EVENT_LABEL, EventBadge, Skeleton } from "@/components/common";
import { Button, Card, Chip, PageContainer, PageHeader, PageSection } from "@/components/ui";
import { supabase } from "@/lib/supabase";
import { CalEvent, DAY_LABEL, iso, mdLabel, today, useQuery } from "@/lib/data";

const DOT: Record<string, string> = {
  holiday: "bg-destructive", exam: "bg-warning", event: "bg-brand", session: "bg-brand/50", no_word_test: "bg-foreground-muted",
  staff: "bg-subject-math", meeting: "bg-subject-kor", consultation: "bg-subject-sci", lesson_no: "bg-border-stronger", weekly_focus: "bg-border-stronger",
};

export default function CalendarPage() {
  return <AppShell roles={["teacher", "director", "student", "parent"]} page="학원 일정">{(me) => <Calendar staff={me.role === "teacher" || me.role === "director"} />}</AppShell>;
}

function Calendar({ staff }: { staff: boolean }) {
  const t = today();
  const [ym, setYm] = useState(t.slice(0, 7));
  const [y, m] = ym.split("-").map(Number);
  const first = iso(new Date(y, m - 1, 1)), last = iso(new Date(y, m, 0));
  const events = useQuery<CalEvent[]>(() => supabase.from("calendar_events").select("*").lte("start_date", last).gte("end_date", first).order("start_date").returns<CalEvent[]>(), [first, last]);
  // 주간 집중업무는 달력과 따로, 고른 날짜가 속한 주의 것을 늘 보여준다
  const kinds = useMemo(() => [...new Set((events.data ?? []).map((e) => e.kind))].filter((k) => k !== "weekly_focus"), [events.data]);
  const [hidden, setHidden] = useState<string[]>(["lesson_no"]);
  const [sel, setSel] = useState<string>(t);
  const visible = (events.data ?? []).filter((e) => e.kind !== "weekly_focus" && !hidden.includes(e.kind));

  const cells: (string | null)[] = [];
  const lead = new Date(y, m - 1, 1).getDay();
  for (let i = 0; i < lead; i++) cells.push(null);
  for (let d = 1; d <= new Date(y, m, 0).getDate(); d++) cells.push(iso(new Date(y, m - 1, d)));
  while (cells.length % 7) cells.push(null);
  const on = (d: string) => visible.filter((e) => e.start_date <= d && d <= e.end_date);
  const move = (n: number) => { const d = new Date(y, m - 1 + n, 1); setYm(iso(d).slice(0, 7)); };

  return (
    <>
      <PageHeader title="학원 일정" description={`${y}년 ${m}월`}
        actions={<div className="flex gap-1"><Button onClick={() => move(-1)} aria-label="이전 달"><ChevronLeft /></Button><Button onClick={() => { setYm(t.slice(0, 7)); setSel(t); }}>오늘</Button><Button onClick={() => move(1)} aria-label="다음 달"><ChevronRight /></Button></div>}>
        {staff && kinds.length > 0 && (
          <div className="scrollbar-none -mb-px flex gap-1.5 overflow-x-auto pb-4">
            {kinds.map((k) => (
              <Chip key={k} selected={!hidden.includes(k)} onClick={() => setHidden((h) => (h.includes(k) ? h.filter((x) => x !== k) : [...h, k]))}>
                <span className={clsx("h-2 w-2 rounded-full", DOT[k])} />{EVENT_LABEL[k] ?? k}
              </Chip>
            ))}
          </div>
        )}
      </PageHeader>
      <PageContainer>
        {staff && <WeeklyFocus day={sel} />}
        <PageSection>
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
            <Card>
              <div className="grid grid-cols-7 border-b text-center text-xs text-foreground-lighter">
                {DAY_LABEL.map((d, i) => <div key={d} className={clsx("py-2", i === 0 && "text-destructive-600")}>{d}</div>)}
              </div>
              {events.loading ? <div className="p-6"><Skeleton rows={6} /></div> : (
                <div className="grid grid-cols-7">
                  {cells.map((d, i) => {
                    const list = d ? on(d) : [];
                    return (
                      <button key={i} disabled={!d} onClick={() => d && setSel(d)}
                        className={clsx("min-h-[76px] border-b border-r p-1.5 text-left align-top [&:nth-child(7n)]:border-r-0 sm:min-h-[96px]",
                          d === sel && "bg-surface-200", !d && "bg-surface-75")}>
                        {d && (
                          <>
                            <span className={clsx("tabular inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs",
                              d === t ? "bg-brand text-white" : list.some((e) => e.kind === "holiday") ? "text-destructive-600" : "text-foreground-light")}>
                              {Number(d.slice(8))}
                            </span>
                            <ul className="mt-1 space-y-0.5">
                              {list.slice(0, 3).map((e) => (
                                <li key={e.id} className="flex items-center gap-1 truncate text-[11px] leading-4 text-foreground-light">
                                  <span className={clsx("h-1.5 w-1.5 shrink-0 rounded-full", DOT[e.kind])} /><span className="hidden truncate sm:inline">{e.title}</span>
                                </li>
                              ))}
                              {list.length > 3 && <li className="hidden text-[11px] text-foreground-muted sm:block">+{list.length - 3}</li>}
                            </ul>
                          </>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </Card>
            <Card className="self-start">
              <div className="border-b px-5 py-3.5"><h3 className="text-sm text-foreground">{mdLabel(sel)}</h3></div>
              <ul className="divide-y">
                {on(sel).map((e) => (
                  <li key={e.id} className="px-5 py-3">
                    <EventBadge kind={e.kind} />
                    <p className="mt-1 whitespace-pre-line text-sm text-foreground">{e.title}</p>
                    {e.end_date !== e.start_date && <p className="tabular mt-0.5 text-xs text-foreground-lighter">{mdLabel(e.start_date)} ~ {mdLabel(e.end_date)}</p>}
                  </li>
                ))}
                {on(sel).length === 0 && <li className="px-5 py-6 text-center text-sm text-foreground-lighter">일정 없음</li>}
              </ul>
            </Card>
          </div>
        </PageSection>
      </PageContainer>
    </>
  );
}

/** 주간 집중업무 — 고른 날짜가 속한 주. 그 주에 없으면 가장 가까운 앞 주의 것을 보여준다 */
function WeeklyFocus({ day }: { day: string }) {
  const focus = useQuery<CalEvent[]>(() => supabase.from("calendar_events").select("*").eq("kind", "weekly_focus")
    .lte("start_date", day).order("start_date", { ascending: false }).limit(1).returns<CalEvent[]>(), [day]);
  const e = focus.data?.[0];
  const current = e && e.end_date >= day;
  return (
    <PageSection>
      <Card className="border-brand/40">
        <div className="flex flex-wrap items-baseline gap-x-3 border-b px-5 py-3">
          <h3 className="text-sm font-medium text-foreground">주간 집중업무</h3>
          {e && <span className="tabular text-xs text-foreground-lighter">{mdLabel(e.start_date)} ~ {mdLabel(e.end_date)}{!current && " (지난 주)"}</span>}
        </div>
        <div className="px-5 py-3.5">
          {focus.loading ? <Skeleton /> : e
            ? <p className="whitespace-pre-line text-sm leading-6 text-foreground">{e.title}</p>
            : <p className="text-sm text-foreground-lighter">등록된 집중업무 없음</p>}
        </div>
      </Card>
    </PageSection>
  );
}
