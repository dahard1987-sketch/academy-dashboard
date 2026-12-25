"use client";
import { useEffect, useState } from "react";
import { DayStrip, WeekGrid } from "@ui";
import { EventBadge, Skeleton } from "./common";
import { Card, CardHeader, Chip, PageContainer, PageHeader, PageSection } from "./ui";
import { supabase } from "@/lib/supabase";
import {
  CalEvent, ClassRow, 
  SLOT_SELECT, Slot, Student, addDays, mdLabel, today, useBase, useQuery, weekdayOf,
} from "@/lib/data";
import { AttendanceList, CreditList, useCredits, useReading } from "@entities/student";
import { StudentHomework } from "@features/homework";
import { useOnehourRate } from "@features/onehour";
import { readingStat } from "@features/reading";
import { StudentWords } from "@features/words";
import { useNowMin } from "@/lib/useNow";
import type { Profile } from "@/lib/session";
import { currentTermId } from "@core";

export function StudentHome({ me }: { me: Profile }) {
  const kids = useQuery<Student[]>(() => supabase.from("students").select("*").order("id").returns<Student[]>(), [me.user_id]);
  const [sid, setSid] = useState<string>();
  useEffect(() => { if (kids.data?.length && !sid) setSid(kids.data[0].id); }, [kids.data, sid]);
  if (kids.loading) return <div className="p-6"><Skeleton rows={6} /></div>;
  if (!kids.data?.length) return <PageContainer><PageSection><p className="text-sm text-foreground-lighter">연결된 학생이 없습니다. 원장에게 문의하세요.</p></PageSection></PageContainer>;
  const s = kids.data.find((k) => k.id === sid) ?? kids.data[0];
  return (
    <>
      <PageHeader title={s.name_ko} description={[s.name_en, s.grade, s.school].filter(Boolean).join(" · ")}>
        {kids.data.length > 1 && (
          <div className="flex gap-1.5 pb-4">{kids.data.map((k) => <Chip key={k.id} selected={k.id === s.id} onClick={() => setSid(k.id)}>{k.name_ko}</Chip>)}</div>
        )}
      </PageHeader>
      <Detail key={s.id} s={s} />
    </>
  );
}

function Detail({ s }: { s: Student }) {
  const base = useBase();
  const nowMin = useNowMin();
  const t = today();
  const enr = useQuery<{ class_id: string }[]>(() => supabase.from("enrollments").select("class_id,classes!inner(term_id)").eq("student_id", s.id).eq("classes.term_id", currentTermId()), [s.id, currentTermId()]);
  const cids = (enr.data ?? []).map((e) => e.class_id);
  const slots = useQuery<Slot[]>(() => supabase.from("timetable_slots").select(SLOT_SELECT).in("class_id", cids).returns<Slot[]>(), [cids.join()]);
  const credits = useCredits(s.id);
  const reading = useReading(s.id);
  const onehour = useOnehourRate(s.id, t);
  const events = useQuery<CalEvent[]>(() => supabase.from("calendar_events").select("*").gte("end_date", t).lte("start_date", addDays(t, 21)).order("start_date").returns<CalEvent[]>(), [t]);

  const classById = new Map((base?.classes ?? []).map((c) => [c.id, c] as [string, ClassRow]));
  const label = (x: Slot) => ({ title: x.courses?.name ?? classById.get(x.class_id)?.name ?? "", sub: [classById.get(x.class_id)?.name, x.room_id].filter(Boolean).join(" · "), colorKey: x.courses?.name ?? x.class_id });
  const mySlots = slots.data ?? [];
  const wd = weekdayOf(t);
  const days = [...new Set(mySlots.map((x) => x.weekday))].sort();
  const balance = (credits.data ?? []).reduce((a, c) => a + c.points, 0);
  const book = readingStat([...(reading.data ?? [])].reverse(), t);
  const wait = (q: { isPending: boolean; isError: boolean }) => (q.isPending ? "…" : q.isError ? "불러오지 못함" : undefined);

  return (
    <PageContainer>
      <PageSection>
        <Card>
          <div className="grid grid-cols-2 divide-x divide-y sm:grid-cols-4 sm:divide-y-0">
            <Cell label="크레딧" value={wait(credits) ?? String(balance)} />
            <Cell label="독서" value={wait(reading) ?? (book.last ? `${book.last.books_total}권` : "-")} sub={book.up == null ? undefined : `이번 주 ${book.up < 0 ? "" : "+"}${book.up}`} />
            <Cell label={`원아워 ${Number(t.slice(5, 7))}월`} value={wait(onehour) ?? (onehour.data == null ? "-" : `${onehour.data}%`)} />
            <Cell label="반" value={cids.map((c) => classById.get(c)?.name).filter(Boolean).join(", ") || "-"} />
          </div>
          <div className="border-t px-5 pb-4 pt-3">
            {slots.loading ? <Skeleton /> : <DayStrip slots={mySlots.filter((x) => x.weekday === wd)} label={label} nowMin={nowMin} />}
          </div>
        </Card>
      </PageSection>

      <PageSection title="숙제">
        <Card><StudentHomework id={s.id} /></Card>
      </PageSection>

      <PageSection title="단어시험">
        <Card>
          <StudentWords studentId={s.id} since={addDays(t, -21)} />
        </Card>
      </PageSection>

      <PageSection title="출결 · 크레딧">
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader title="최근 출결" />
            <AttendanceList id={s.id} />
          </Card>
          <Card>
            <CardHeader title="크레딧 내역" />
            <CreditList id={s.id} />
          </Card>
        </div>
      </PageSection>

      <PageSection title="시간표">
        <Card className="p-3 sm:p-4">{slots.loading ? <Skeleton /> : <WeekGrid slots={mySlots} days={days.length ? days : [1, 2, 3, 4, 5]} label={label} nowMin={nowMin} />}</Card>
      </PageSection>

      <PageSection title="학원 일정">
        <Card>
          <ul className="divide-y">
            {(events.data ?? []).slice(0, 10).map((e) => (
              <li key={e.id} className="flex items-center gap-3 px-5 py-2.5 text-sm">
                <span className="tabular w-32 shrink-0 text-xs text-foreground-light">{mdLabel(e.start_date)}{e.end_date !== e.start_date ? ` ~ ${mdLabel(e.end_date)}` : ""}</span>
                <span className="min-w-0 flex-1 truncate text-foreground">{e.title}</span>
                <EventBadge kind={e.kind} />
              </li>
            ))}
            {!events.loading && (events.data ?? []).length === 0 && <li className="px-5 py-6 text-center text-sm text-foreground-lighter">일정 없음</li>}
          </ul>
        </Card>
      </PageSection>
    </PageContainer>
  );
}

function Cell({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="px-5 py-4">
      <p className="text-xs text-foreground-lighter">{label}</p>
      <p className="tabular mt-1.5 truncate text-base text-foreground">{value}</p>
      {sub && <p className="tabular mt-0.5 text-xs text-foreground-lighter">{sub}</p>}
    </div>
  );
}
