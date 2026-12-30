"use client";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { DayStrip, LoadError, Tabs, WeekGrid, Skeleton, Card, CardHeader, Chip, PageContainer, PageHeader, PageSection } from "@ui";
import { EventRows, useEvents } from "@features/calendar";
import { useClassSlots, type Slot } from "@features/timetable";
import { firstLoad, ClassRow, Student, addDays, to, today, weekdayOf, useNowMin, type Profile } from "@core";
import { useBase } from "@entities/class";
import { AttendanceList, CreditList, useCredits, useMyStudents, useReading, useStudentClasses } from "@entities/student";
import { StudentHistory } from "@features/history";
import { StudentHomework } from "@features/homework";
import { ListeningShelf } from "@features/listening";
import { useOnehourRate } from "@features/onehour";
import { readingStat } from "@features/reading";
import { CardRows } from "@features/report";
import { StudyTime } from "@features/study";
import { VocabShelf } from "@features/vocab";
import { StudentWords } from "@features/words";
import { Todo } from "./Todo";

/** 학생: 할 일(첫 화면)과 내 기록. 학부모: 기록만 */
export function StudentHome({ me }: { me: Profile }) {
  const param = useSearchParams().get("tab"), tab = param === "record" || param === "words" ? param : "todo";
  const router = useRouter();
  const kids = useMyStudents(me.user_id);
  const [sid, setSid] = useState<string>();
  useEffect(() => { if (kids.data?.length && !sid) setSid(kids.data[0].id); }, [kids.data, sid]);
  if (firstLoad(kids)) return <div className="p-6"><Skeleton rows={6} /></div>;
  if (kids.isError) return <LoadError onRetry={() => void kids.refetch()} />;
  if (!kids.data?.length) return <PageContainer><PageSection><p className="text-sm text-foreground-lighter">연결된 학생 없음</p></PageSection></PageContainer>;
  const s = kids.data.find((k) => k.id === sid) ?? kids.data[0];
  if (me.role === "student") return (
    <>
      <div className="border-b bg-background"><PageContainer>
        <Tabs items={[{ value: "todo", label: "할 일" }, { value: "words", label: "단어장" }, { value: "record", label: "내 기록" }]} value={tab} className="border-b-0 pt-2"
          onChange={(t) => router.push(to.studentHome(t === "todo" ? undefined : t))} />
      </PageContainer></div>
      {tab === "record" ? <Detail key={s.id} s={s} user={me.user_id} solve /> : tab === "words" ? <PageContainer size="small" className="py-6 sm:py-8"><VocabShelf key={s.id} student={s.id} /></PageContainer> : <Todo key={s.id} s={s} />}
    </>
  );
  return (
    <>
      <PageHeader title={s.name_ko} description={[s.name_en, s.grade, s.school].filter(Boolean).join(" · ")}>
        {kids.data.length > 1 && (
          <div className="flex gap-1.5 pb-4">{kids.data.map((k) => <Chip key={k.id} selected={k.id === s.id} onClick={() => setSid(k.id)}>{k.name_ko}{/* link-ok */}</Chip>)}</div>
        )}
      </PageHeader>
      <Detail key={s.id} s={s} user={me.user_id} solve={false} />
    </>
  );
}

function Detail({ s, user, solve }: { s: Student; /** 로그인한 사람 */ user: string; solve: boolean }) {
  const base = useBase();
  const nowMin = useNowMin();
  const t = today();
  const enr = useStudentClasses(s.id);
  const cids = (enr.data ?? []).map((c) => c.id);
  const slots = useClassSlots(cids);
  const credits = useCredits(s.id);
  const reading = useReading(s.id);
  const onehour = useOnehourRate(s.id, t);
  const events = useEvents(t, addDays(t, 21));

  const classById = new Map((base?.classes ?? []).map((c) => [c.id, c] as [string, ClassRow]));
  const label = (x: Slot) => ({ title: x.courses?.name ?? classById.get(x.class_id)?.name ?? "", sub: [classById.get(x.class_id)?.name, x.room_id].filter(Boolean).join(" · "), colorKey: x.courses?.name ?? x.class_id });
  const mySlots = slots.data ?? [];
  const slotsLoading = enr.isPending || slots.isLoading;
  const slotsFailed = enr.error || slots.error ? <LoadError onRetry={() => { void enr.refetch(); if (cids.length) void slots.refetch(); }} /> : null;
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
            <Cell label="반" value={enr.error ? "불러오지 못함" : cids.map((c) => classById.get(c)?.name).filter(Boolean).join(", ") || "-"} />
          </div>
          <div className="border-t px-5 pb-4 pt-3">
            {slotsFailed ?? (slotsLoading ? <Skeleton /> : <DayStrip slots={mySlots.filter((x) => x.weekday === wd)} label={label} nowMin={nowMin} />)}
          </div>
        </Card>
      </PageSection>

      <CardRows user={user} student={s.id} frame={(x) => <PageSection title="성적표"><Card>{x}</Card></PageSection>} />

      {solve && (
        <PageSection title="온라인 학습">
          <Card><StudyTime id={s.id} /></Card>
          <StudentHistory id={s.id} />
        </PageSection>
      )}

      <PageSection title="숙제">
        <Card><StudentHomework id={s.id} solve={solve} /></Card>
      </PageSection>

      <ListeningShelf student={s.id} frame={(x) => <PageSection title="리스닝"><Card>{x}</Card></PageSection>} />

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
        <Card className="p-3 sm:p-4">{slotsFailed ?? (slotsLoading ? <Skeleton /> : <WeekGrid slots={mySlots} days={days.length ? days : [1, 2, 3, 4, 5]} label={label} nowMin={nowMin} />)}</Card>
      </PageSection>

      <PageSection title="학원 일정">
        <Card>
          {events.error ? <LoadError onRetry={() => void events.refetch()} /> : <EventRows events={events.data ?? []} max={10} loading={events.isPending} />}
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
