"use client";
import Link from "next/link";
import clsx from "clsx";
import { ChevronRight } from "lucide-react";
import { AppShell, STAFF } from "@/components/AppShell";
import { DayStrip, dotOf } from "@/components/Timetable";
import { Admonition, Card, CardHeader, EmptyState, PageContainer, PageHeader, PageSection, Table, buttonClass } from "@/components/ui";
import { supabase } from "@/lib/supabase";
import {
  CalEvent, ClassRow, DAYS_OF, SLOT_SELECT, Slot, addDays, hhmm, mdLabel, startOfWeek, toMin, today, useBase, useQuery, weekdayOf,
} from "@/lib/data";
import { useNowMin } from "@/lib/useNow";
import type { Profile } from "@/lib/session";
import { EventBadge, Skeleton } from "@/components/common";

export default function TeacherHomePage() {
  return <AppShell roles={STAFF} page="홈">{(p) => <TeacherHome me={p} />}</AppShell>;
}

/** notBefore: 이 시각(분) 전에는 띄우지 않는다 — 오늘 수업 시작 시각 */
type Todo = { key: string; tone: "destructive" | "warning" | "note"; title: string; detail: string; href: string; notBefore?: number };

function TeacherHome({ me }: { me: Profile }) {
  const base = useBase();
  const nowMin = useNowMin();
  const day = today();
  const wd = weekdayOf(day);
  const tid = me.teacher_id;

  const slots = useQuery<Slot[]>(() => supabase.from("timetable_slots").select(SLOT_SELECT).eq("teacher_id", tid ?? "").returns<Slot[]>(), [tid]);
  const weekStart = startOfWeek(day);
  const events = useQuery<CalEvent[]>(() => supabase.from("calendar_events").select("*")
    .lte("start_date", addDays(weekStart, 6)).gte("end_date", weekStart).not("kind", "in", "(lesson_no,weekly_focus)").order("start_date").returns<CalEvent[]>(), [weekStart]);
  const todos = useQuery<Todo[]>(async () => ({ data: await buildTodos(tid, day), error: null }), [tid, day]);

  const shown = (todos.data ?? []).filter((t) => t.notBefore == null || nowMin >= t.notBefore);
  const classById = new Map(base?.classes.map((c) => [c.id, c]) ?? []);
  const mine = slots.data ?? [];
  const todaySlots = mine.filter((s) => s.weekday === wd && s.courses?.name !== undefined);
  const live = todaySlots.find((s) => toMin(s.start_time) <= nowMin && nowMin < toMin(s.end_time));
  const next = todaySlots.filter((s) => toMin(s.start_time) > nowMin).sort((a, b) => toMin(a.start_time) - toMin(b.start_time))[0];
  const last = [...todaySlots].sort((a, b) => toMin(b.end_time) - toMin(a.end_time))[0];
  const homeroom = base?.classes.filter((c) => c.homeroom_teacher_id === tid) ?? [];
  const label = (s: Slot) => ({ title: classById.get(s.class_id)?.name ?? s.class_id, sub: `${s.courses?.name ?? ""}${s.room_id ? ` · ${s.room_id}` : ""}`, colorKey: s.class_id });

  return (
    <>
      <PageHeader title={`${me.display_name} 선생님`} description={mdLabel(day)}
        actions={<Link href="/teacher/schedule" className={buttonClass("default", "tiny")}>시간표</Link>} />
      <PageContainer>
        <PageSection>
          <Card>
            <div className="grid divide-y sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              <Stat label="지금" dot={!!live} value={live ? classById.get(live.class_id)?.name ?? "" : "수업 없음"} sub={live ? `${live.courses?.name ?? ""} · ~${hhmm(live.end_time)}` : undefined} />
              <Stat label="다음" value={next ? classById.get(next.class_id)?.name ?? "" : "없음"} sub={next ? `${hhmm(next.start_time)} · ${next.room_id ?? ""} · ${toMin(next.start_time) - nowMin}분 뒤` : undefined} />
              <Stat label="종료" value={last ? hhmm(last.end_time) : "-"} />
            </div>
            <div className="border-t px-5 pb-4 pt-3">
              {slots.loading ? <Skeleton /> : <DayStrip slots={todaySlots} label={label} nowMin={nowMin} />}
            </div>
          </Card>
        </PageSection>

        <PageSection title="할 일">
          {todos.loading ? <Skeleton /> : shown.length === 0 ? (
            <EmptyState title="밀린 기록 없음" />
          ) : (
            <div className="space-y-2">
              {shown.map((t) => (
                <Admonition key={t.key} type={t.tone} title={t.title}
                  actions={<Link href={t.href} className={buttonClass("default", "tiny")}>열기</Link>}>{t.detail}</Admonition>
              ))}
            </div>
          )}
        </PageSection>

        <PageSection title="담임반">
          <Card>
            {homeroom.length === 0 ? <p className="px-5 py-6 text-sm text-foreground-lighter">담임반 없음</p> : (
              <ul className="divide-y">
                {homeroom.map((c) => (
                  <li key={c.id}>
                    <Link href={`/teacher/class?id=${c.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-surface-200">
                      <span className={clsx("h-2 w-2 rounded-full", dotOf(c.id))} />
                      <span className="min-w-0 flex-1 truncate text-sm text-foreground">{c.name}</span>
                      <span className="text-xs text-foreground-lighter">{c.days} · {c.program === "middle" ? "중등" : "초등"}</span>
                      <ChevronRight size={14} className="text-foreground-muted" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </PageSection>

        <PageSection title="이번 주 학원 일정">
          <Card>
            {events.loading ? <div className="p-5"><Skeleton /></div> : (
              <Table>
                <thead><tr><th>날짜</th><th>일정</th><th>구분</th></tr></thead>
                <tbody>
                  {(events.data ?? []).map((e) => (
                    <tr key={e.id}>
                      <td className="tabular whitespace-nowrap text-foreground-light">{mdLabel(e.start_date)}{e.end_date !== e.start_date && ` ~ ${mdLabel(e.end_date)}`}</td>
                      <td className="text-foreground">{e.title}</td>
                      <td><EventBadge kind={e.kind} /></td>
                    </tr>
                  ))}
                  {(events.data ?? []).length === 0 && <tr><td colSpan={3} className="py-6 text-center text-foreground-lighter">일정 없음</td></tr>}
                </tbody>
              </Table>
            )}
          </Card>
        </PageSection>
      </PageContainer>
    </>
  );
}

function Stat({ label, value, sub, dot }: { label: string; value: string; sub?: string; dot?: boolean }) {
  return (
    <div className="px-5 py-4">
      <p className="flex items-center gap-1.5 text-xs text-foreground-lighter">{dot && <span className="h-1.5 w-1.5 rounded-full bg-success" />}{label}</p>
      <p className="tabular mt-1.5 truncate text-base text-foreground">{value}</p>
      {sub && <p className="tabular mt-0.5 truncate text-xs text-foreground-lighter">{sub}</p>}
    </div>
  );
}

/** 담임반 기준으로 비어 있는 기록을 찾는다 (반별 반복 대신 한꺼번에 조회) */
async function buildTodos(tid: string | null, day: string): Promise<Todo[]> {
  if (!tid) return [];
  const { data: classes } = await supabase.from("classes").select("*").eq("homeroom_teacher_id", tid).order("sort").returns<ClassRow[]>();
  const cids = (classes ?? []).map((c) => c.id);
  if (!cids.length) return [];
  const wd = weekdayOf(day);
  const [enr, att, due, tests, todaySlots] = await Promise.all([
    supabase.from("enrollments").select("class_id,student_id").in("class_id", cids),
    supabase.from("attendance").select("class_id").in("class_id", cids).eq("date", day),
    supabase.from("lesson_items").select("id,class_id,homework,homework_due").in("class_id", cids).not("homework", "is", null)
      .lte("homework_due", day).gte("homework_due", addDays(day, -14)).order("homework_due", { ascending: false }),
    supabase.from("word_tests").select("id,class_id,date,range").in("class_id", cids).lte("date", day).gte("date", addDays(day, -7)).order("date", { ascending: false }),
    supabase.from("timetable_slots").select("class_id,start_time").in("class_id", cids).eq("weekday", wd),
  ]);
  // 반별 오늘 첫 수업 시작 시각
  const startOf = (cid: string) => {
    const mins = (todaySlots.data ?? []).filter((s) => s.class_id === cid).map((s) => toMin(s.start_time));
    return mins.length ? Math.min(...mins) : undefined;
  };
  const sids = [...new Set((enr.data ?? []).map((e) => e.student_id))];
  const [hw, wr, rd] = await Promise.all([
    supabase.from("homework_records").select("lesson_item_id").in("lesson_item_id", (due.data ?? []).map((l) => l.id)),
    supabase.from("word_test_results").select("test_id").not("score", "is", null).in("test_id", (tests.data ?? []).map((x) => x.id)),
    wd === 5 ? supabase.from("reading_logs").select("student_id").in("student_id", sids).eq("recorded_on", day) : Promise.resolve({ data: [] as { student_id: string }[] }),
  ]);
  const cnt = <T,>(rows: T[] | null | undefined, f: (r: T) => boolean) => (rows ?? []).filter(f).length;
  const out: Todo[] = [];
  for (const c of classes ?? []) {
    const members = (enr.data ?? []).filter((e) => e.class_id === c.id).map((e) => e.student_id);
    const n = members.length;
    if (!n) continue;
    const start = startOf(c.id);
    if (DAYS_OF[c.days].includes(wd)) {
      const k = cnt(att.data, (a) => a.class_id === c.id);
      if (k < n) out.push({ key: `att-${c.id}`, tone: "warning", title: `${c.name} 오늘 출결 ${k}/${n}`, detail: "출석 체크가 끝나지 않았습니다.", href: `/teacher/class?id=${c.id}&tab=attendance`, notBefore: start });
    }
    const l = (due.data ?? []).find((x) => x.class_id === c.id && cnt(hw.data, (h) => h.lesson_item_id === x.id) < n);
    // 오늘 마감 숙제는 오늘 수업이 시작된 뒤에만 알린다
    if (l) out.push({ key: `hw-${l.id}`, tone: "warning", title: `${c.name} 교재 숙제 미입력`, detail: `${mdLabel(l.homework_due!)} 마감 · ${l.homework}`, href: `/teacher/class?id=${c.id}&tab=lessons`, notBefore: l.homework_due === day ? start : undefined });
    const w = (tests.data ?? []).find((x) => x.class_id === c.id && cnt(wr.data, (r) => r.test_id === x.id) < n);
    if (w) out.push({ key: `wt-${w.id}`, tone: "warning", title: `${c.name} 단어시험 결과 미입력`, detail: `${mdLabel(w.date)} · ${w.range ?? ""}`, href: `/teacher/class?id=${c.id}&tab=words` });
    if (wd === 5 && c.reading_platform) {
      const k = cnt(rd.data, (r) => members.includes(r.student_id));
      if (k < n) out.push({ key: `rd-${c.id}`, tone: "note", title: `${c.name} 금요일 확인`, detail: `독서(${c.reading_platform}) 권수 갱신 ${k}/${n}`, href: `/teacher/class?id=${c.id}&tab=homework` });
    }
  }
  return out;
}
