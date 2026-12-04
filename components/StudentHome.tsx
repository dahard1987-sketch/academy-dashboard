"use client";
import { useEffect, useState } from "react";
import clsx from "clsx";
import { DayStrip, WeekGrid } from "./Timetable";
import { EventBadge, Skeleton } from "./common";
import { Badge, Card, CardHeader, Chip, PageContainer, PageHeader, PageSection, Table } from "./ui";
import { supabase } from "@/lib/supabase";
import {
  ATT_LABEL, Attendance, CalEvent, ClassRow, CreditEvent, HW_LABEL, HomeworkRecord, LessonItem, OnehourCheck, RETEST_LABEL, ReadingLog,
  SLOT_SELECT, Slot, Student, WordResult, WordTest, addDays, mdLabel, passScore, startOfWeek, today, useBase, useQuery, weekdayOf,
} from "@/lib/data";
import { useNowMin } from "@/lib/useNow";
import type { Profile } from "@/lib/session";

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
  const enr = useQuery<{ class_id: string }[]>(() => supabase.from("enrollments").select("class_id").eq("student_id", s.id), [s.id]);
  const cids = (enr.data ?? []).map((e) => e.class_id);
  const slots = useQuery<Slot[]>(() => supabase.from("timetable_slots").select(SLOT_SELECT).in("class_id", cids).returns<Slot[]>(), [cids.join()]);
  const lessons = useQuery<LessonItem[]>(() => supabase.from("lesson_items").select("*").in("class_id", cids).not("homework", "is", null)
    .gte("homework_due", addDays(t, -14)).lte("homework_due", addDays(t, 14)).order("homework_due").returns<LessonItem[]>(), [cids.join(), t]);
  const hw = useQuery<HomeworkRecord[]>(() => supabase.from("homework_records").select("*").eq("student_id", s.id).returns<HomeworkRecord[]>(), [s.id]);
  const tests = useQuery<WordTest[]>(() => supabase.from("word_tests").select("*").in("class_id", cids).lte("date", t).gte("date", addDays(t, -21)).order("date", { ascending: false }).returns<WordTest[]>(), [cids.join(), t]);
  const results = useQuery<WordResult[]>(() => supabase.from("word_test_results").select("*").eq("student_id", s.id).returns<WordResult[]>(), [s.id]);
  const personal = useQuery<{ id: number; title: string; due_date: string | null; done: boolean }[]>(() => supabase.from("student_homework").select("id,title,due_date,done")
    .eq("student_id", s.id).or(`done.eq.false,due_date.gte.${addDays(t, -7)}`).order("due_date", { ascending: true, nullsFirst: false }), [s.id, t]);
  const att = useQuery<Attendance[]>(() => supabase.from("attendance").select("*").eq("student_id", s.id).order("date", { ascending: false }).limit(10).returns<Attendance[]>(), [s.id]);
  const credits = useQuery<CreditEvent[]>(() => supabase.from("credit_events").select("*").eq("student_id", s.id).order("created_at", { ascending: false }).returns<CreditEvent[]>(), [s.id]);
  const reading = useQuery<ReadingLog[]>(() => supabase.from("reading_logs").select("*").eq("student_id", s.id).order("recorded_on").returns<ReadingLog[]>(), [s.id]);
  const onehour = useQuery<OnehourCheck[]>(() => supabase.from("onehour_checks").select("*").eq("student_id", s.id).gte("date", `${t.slice(0, 7)}-01`).returns<OnehourCheck[]>(), [s.id, t]);
  const events = useQuery<CalEvent[]>(() => supabase.from("calendar_events").select("*").gte("end_date", t).lte("start_date", addDays(t, 21)).order("start_date").returns<CalEvent[]>(), [t]);

  const classById = new Map((base?.classes ?? []).map((c) => [c.id, c] as [string, ClassRow]));
  const label = (x: Slot) => ({ title: x.courses?.name ?? classById.get(x.class_id)?.name ?? "", sub: [classById.get(x.class_id)?.name, x.room_id].filter(Boolean).join(" · "), colorKey: x.courses?.name ?? x.class_id });
  const mySlots = slots.data ?? [];
  const wd = weekdayOf(t);
  const days = [...new Set(mySlots.map((x) => x.weekday))].sort();
  const balance = (credits.data ?? []).reduce((a, c) => a + c.points, 0);
  const latest = (reading.data ?? []).slice(-1)[0];
  const prev = (reading.data ?? []).filter((r) => r.recorded_on < startOfWeek(t)).slice(-1)[0];
  const oh = onehour.data ?? [];
  const ohRate = oh.length ? Math.round((oh.reduce((a, c) => a + Number(c.word) + Number(c.sentence) + Number(c.speaking), 0) / (oh.length * 3)) * 100) : null;

  return (
    <PageContainer>
      <PageSection>
        <Card>
          <div className="grid grid-cols-2 divide-x divide-y sm:grid-cols-4 sm:divide-y-0">
            <Cell label="크레딧" value={credits.loading ? "…" : String(balance)} />
            <Cell label="독서" value={latest ? `${latest.books_total}권` : "-"} sub={latest ? `이번 주 +${latest.books_total - (prev?.books_total ?? 0)}` : undefined} />
            <Cell label={`원아워 ${Number(t.slice(5, 7))}월`} value={ohRate == null ? "-" : `${ohRate}%`} />
            <Cell label="반" value={cids.map((c) => classById.get(c)?.name).filter(Boolean).join(", ") || "-"} />
          </div>
          <div className="border-t px-5 pb-4 pt-3">
            {slots.loading ? <Skeleton /> : <DayStrip slots={mySlots.filter((x) => x.weekday === wd)} label={label} nowMin={nowMin} />}
          </div>
        </Card>
      </PageSection>

      {(personal.data ?? []).length > 0 && (
        <PageSection title="개별 숙제">
          <Card>
            <ul className="divide-y">
              {personal.data!.map((h) => (
                <li key={h.id} className="flex items-start gap-3 px-5 py-3">
                  <span className={clsx("tabular w-20 shrink-0 text-xs", h.due_date === t ? "text-brand-600" : "text-foreground-light")}>{h.due_date ? mdLabel(h.due_date) : ""}</span>
                  <span className="min-w-0 flex-1 text-sm text-foreground">{h.title}</span>
                  {h.done ? <Badge tone="success">완료</Badge> : h.due_date && h.due_date < t ? <Badge tone="destructive">마감 지남</Badge> : null}
                </li>
              ))}
            </ul>
          </Card>
        </PageSection>
      )}

      <PageSection title="숙제">
        <Card>
          {lessons.loading || hw.loading ? <div className="p-5"><Skeleton /></div> : (
            <ul className="divide-y">
              {(lessons.data ?? []).map((l) => {
                const r = (hw.data ?? []).find((x) => x.lesson_item_id === l.id);
                const past = (l.homework_due ?? "") < t;
                return (
                  <li key={l.id} className="flex items-start gap-3 px-5 py-3">
                    <span className={clsx("tabular w-20 shrink-0 text-xs", l.homework_due === t ? "text-brand-600" : "text-foreground-light")}>{l.homework_due ? mdLabel(l.homework_due) : ""}</span>
                    <span className="min-w-0 flex-1 text-sm text-foreground">{l.homework}<span className="block text-xs text-foreground-lighter">{classById.get(l.class_id)?.name}{l.course ? ` · ${l.course}` : ""}</span></span>
                    {r ? <Badge tone={r.completion === "done" ? "success" : r.completion === "partial" ? "warning" : "destructive"}>{HW_LABEL[r.completion]}</Badge> : past ? <Badge>확인 전</Badge> : null}
                  </li>
                );
              })}
              {(lessons.data ?? []).length === 0 && <li className="px-5 py-6 text-center text-sm text-foreground-lighter">숙제 없음</li>}
            </ul>
          )}
        </Card>
      </PageSection>

      <PageSection title="단어시험">
        <Card>
          {tests.loading || results.loading ? <div className="p-5"><Skeleton /></div> : (
            <Table>
              <thead><tr><th>날짜</th><th>범위</th><th className="!text-right">점수</th><th>결과</th></tr></thead>
              <tbody>
                {(tests.data ?? []).map((w) => {
                  const r = (results.data ?? []).find((x) => x.test_id === w.id);
                  const ps = passScore(w);
                  const failed = r?.score != null && ps != null && r.score < ps;
                  return (
                    <tr key={w.id}>
                      <td className="tabular whitespace-nowrap text-foreground-light">{mdLabel(w.date)}</td>
                      <td className="max-w-[260px] truncate text-foreground-light">{w.range}</td>
                      <td className="tabular text-right text-foreground">{r?.score ?? "-"}{w.max_score != null && r?.score != null ? ` / ${w.max_score}` : ""}</td>
                      <td>{r?.score == null ? <span className="text-xs text-foreground-muted">-</span> : !failed ? <Badge tone="success">통과</Badge> :
                        r.retest_result ? <Badge tone={r.retest_result === "pass" ? "success" : "destructive"}>재시험 {RETEST_LABEL[r.retest_result]}{r.retest_score != null ? ` ${r.retest_score}` : ""}</Badge> : <Badge tone="warning">재시험 대상</Badge>}</td>
                    </tr>
                  );
                })}
                {(tests.data ?? []).length === 0 && <tr><td colSpan={4} className="py-6 text-center text-foreground-lighter">최근 시험 없음</td></tr>}
              </tbody>
            </Table>
          )}
        </Card>
      </PageSection>

      <PageSection title="출결 · 크레딧">
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader title="최근 출결" />
            <ul className="divide-y">
              {(att.data ?? []).map((a) => (
                <li key={`${a.class_id}-${a.date}`} className="flex items-center gap-3 px-5 py-2.5 text-sm">
                  <span className="tabular w-20 text-xs text-foreground-light">{mdLabel(a.date)}</span>
                  <Badge tone={a.status === "present" ? "success" : a.status === "absent" ? "destructive" : "warning"}>{ATT_LABEL[a.status]}</Badge>
                  <span className="min-w-0 flex-1 truncate text-foreground-lighter">{a.reason}</span>
                </li>
              ))}
              {!att.loading && (att.data ?? []).length === 0 && <li className="px-5 py-6 text-center text-sm text-foreground-lighter">기록 없음</li>}
            </ul>
          </Card>
          <Card>
            <CardHeader title="크레딧 내역" />
            <ul className="divide-y">
              {(credits.data ?? []).slice(0, 10).map((c) => (
                <li key={c.id} className="flex items-center gap-3 px-5 py-2.5 text-sm">
                  <span className={clsx("tabular w-10 text-right", c.points < 0 ? "text-destructive-600" : "text-success-600")}>{c.points > 0 ? "+" : ""}{c.points}</span>
                  <span className="min-w-0 flex-1 truncate text-foreground-light">{c.note ?? ""}</span>
                  <span className="tabular text-xs text-foreground-muted">{mdLabel(c.created_at.slice(0, 10))}</span>
                </li>
              ))}
              {!credits.loading && (credits.data ?? []).length === 0 && <li className="px-5 py-6 text-center text-sm text-foreground-lighter">내역 없음</li>}
            </ul>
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
