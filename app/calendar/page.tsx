"use client";
import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import clsx from "clsx";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { EVENT_LABEL, EventBadge, Skeleton } from "@/components/common";
import { Button, Card, Chip, PageContainer, PageHeader, PageSection } from "@/components/ui";
import { CalEvent, DAY_LABEL, addDays, iso, mdLabel, today, useQuery } from "@/lib/data";
import { isDate } from "@core";
import { DOT, MonthGrid, eventTitle, fetchMonthEvents, fetchWeeklyFocus, focusLines } from "@features/calendar";

export default function CalendarPage() {
  return <AppShell roles={["teacher", "director", "student", "parent"]} page="학원 일정">{(me) => <Suspense><Calendar staff={me.role === "teacher" || me.role === "director"} /></Suspense>}</AppShell>;
}

function Calendar({ staff }: { staff: boolean }) {
  const t = today();
  const asked = useSearchParams().get("date");
  const start = isDate(asked) ? asked : t;
  const [ym, setYm] = useState(start.slice(0, 7));
  const [y, m] = ym.split("-").map(Number);
  // 앞뒤 달의 보이는 칸까지
  const first = addDays(iso(new Date(y, m - 1, 1)), -7), last = addDays(iso(new Date(y, m, 0)), 7);
  const events = useQuery<CalEvent[]>(() => fetchMonthEvents(first, last), [first, last]);
  // 주간 집중업무는 달력과 따로, 고른 날짜가 속한 주의 것을 늘 보여준다
  const kinds = useMemo(() => [...new Set((events.data ?? []).map((e) => e.kind))].filter((k) => k !== "weekly_focus"), [events.data]);
  const [hidden, setHidden] = useState<string[]>(["lesson_no"]);
  const [sel, setSel] = useState<string>(start);
  const visible = (events.data ?? []).filter((e) => e.kind !== "weekly_focus" && !hidden.includes(e.kind));

  const on = (d: string) => visible.filter((e) => e.start_date <= d && d <= e.end_date);
  // 달을 옮기면 고른 날짜도 그 달 1일(이번 달이면 오늘)로
  const move = (n: number) => { const d = iso(new Date(y, m - 1 + n, 1)); setYm(d.slice(0, 7)); setSel(d.slice(0, 7) === t.slice(0, 7) ? t : d); };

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
              {events.loading ? <div className="p-6"><Skeleton rows={6} /></div> : <MonthGrid month={ym} events={visible} selected={sel} onSelect={setSel} />}
            </Card>
            <Card className="self-start">
              <div className="border-b px-5 py-3.5"><h3 className="text-sm text-foreground">{mdLabel(sel)}</h3></div>
              <ul className="divide-y">
                {on(sel).map((e) => (
                  <li key={e.id} className="px-5 py-3">
                    <EventBadge kind={e.kind} />
                    <p className="mt-1 text-sm text-foreground">{eventTitle(e)}</p>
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
  const focus = useQuery<CalEvent[]>(() => fetchWeeklyFocus(day), [day]);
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
            ? <ul className="space-y-1 text-sm leading-6 text-foreground">
                {focusLines(e.title).map((l, i) => (
                  <li key={i} className={clsx("flex gap-2", l.sub && "pl-4 text-foreground-light")}>
                    <span className={clsx("mt-2.5 h-1 w-1 shrink-0 rounded-full", l.sub ? "bg-foreground-muted" : "bg-brand")} />{l.text}
                  </li>
                ))}
              </ul>
            : <p className="text-sm text-foreground-lighter">등록된 집중업무 없음</p>}
        </div>
      </Card>
    </PageSection>
  );
}
