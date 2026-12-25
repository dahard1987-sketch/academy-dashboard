"use client";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { EventBadge, Skeleton } from "@/components/common";
import { Admonition, Card, Meter, PageContainer, PageHeader, PageSection, Table, buttonClass } from "@/components/ui";
import { supabase } from "@/lib/supabase";
import {
  Attendance, CalEvent, STATUS_LABEL, Student, StudentStatus, addDays, mdLabel, startOfWeek, today, useBase, useQuery, weekdayOf, DAYS_OF,
} from "@/lib/data";

export default function DirectorPage() {
  return <AppShell roles={["director"]} page="운영 개요">{() => <Overview />}</AppShell>;
}

function Overview() {
  const base = useBase();
  const t = today();
  const since = addDays(t, -13);
  const students = useQuery<Student[]>(() => supabase.from("students").select("*").returns<Student[]>(), []);
  const enroll = useQuery<{ class_id: string; student_id: string; is_homeroom: boolean }[]>(() => supabase.from("enrollments").select("class_id,student_id,is_homeroom"), []);
  const att = useQuery<Attendance[]>(() => supabase.from("attendance").select("*").gte("date", since).returns<Attendance[]>(), [since]);
  const ws = startOfWeek(t);
  const events = useQuery<CalEvent[]>(() => supabase.from("calendar_events").select("*").lte("start_date", addDays(ws, 13)).gte("end_date", t)
    .in("kind", ["holiday", "exam", "event", "session", "consultation"]).order("start_date").returns<CalEvent[]>(), [t]);

  const loading = !base || students.loading || enroll.loading || att.loading;
  const count = (s: StudentStatus) => (students.data ?? []).filter((x) => x.status === s).length;
  const size = (cid: string) => (enroll.data ?? []).filter((e) => e.class_id === cid).length;
  const rate = (cid: string) => {
    const rows = (att.data ?? []).filter((a) => a.class_id === cid);
    if (!rows.length) return null;
    return Math.round((rows.filter((a) => a.status === "present" || a.status === "late").length / rows.length) * 100);
  };
  const wd = weekdayOf(t);
  const todayClasses = (base?.classes ?? []).filter((c) => DAYS_OF[c.days].includes(wd));
  const missingAtt = todayClasses.filter((c) => (att.data ?? []).filter((a) => a.class_id === c.id && a.date === t).length < size(c.id));
  const leaving = (students.data ?? []).filter((s) => s.status === "leaving" || s.status === "moving");
  const teacherName = (id: string | null) => base?.teachers.find((x) => x.id === id)?.name ?? "-";
  const className = (id: string | null) => base?.classes.find((x) => x.id === id)?.name ?? "-";
  // 지금 학기 담임반(없으면 지금 학기 아무 반)
  const homeroomOf = (sid: string) => { const mine = (enroll.data ?? []).filter((e) => e.student_id === sid && base?.classes.some((c) => c.id === e.class_id)); return (mine.find((e) => e.is_homeroom) ?? mine[0])?.class_id ?? null; };

  return (
    <>
      <PageHeader title="운영 개요" description={mdLabel(t)}
        actions={<><Link href="/director/rooms" className={buttonClass("default", "tiny")}>강의실 점유</Link><Link href="/director/classes" className={buttonClass("primary", "tiny")}>반 편성</Link></>} />
      <PageContainer>
        <PageSection>
          <Card>
            <div className="grid grid-cols-2 divide-x divide-y sm:grid-cols-5 sm:divide-y-0">
              {[["재원생", (students.data ?? []).length], ["신규", count("new")], ["반 이동", count("moving")], ["퇴원 예정", count("leaving")], ["휴원", count("on_leave")]].map(([l, v]) => (
                <div key={l as string} className="px-5 py-4">
                  <p className="text-xs text-foreground-lighter">{l}</p>
                  <p className="tabular mt-1.5 text-2xl text-foreground">{loading ? "…" : v}</p>
                </div>
              ))}
            </div>
          </Card>
        </PageSection>

        <PageSection title="처리할 일">
          {loading ? <Skeleton /> : (
            <div className="space-y-2">
              {missingAtt.length > 0 && (
                <Admonition type="warning" title={`오늘 출결 미완료 ${missingAtt.length}개 반`}>{missingAtt.map((c) => c.name).join(", ")}</Admonition>
              )}
              {leaving.length > 0 && (
                <Admonition type="note" title={`퇴원 예정 · 반 이동 ${leaving.length}명`} actions={<Link href="/director/classes" className={buttonClass("default", "tiny")}>반 편성</Link>}>
                  {leaving.map((s) => `${s.name_ko}(${STATUS_LABEL[s.status]}, ${className(homeroomOf(s.id))})`).join(", ")}
                </Admonition>
              )}
              {missingAtt.length === 0 && leaving.length === 0 && <p className="text-sm text-foreground-lighter">없음</p>}
            </div>
          )}
        </PageSection>

        <PageSection title="반별 현황" description="출석률은 최근 2주">
          <Card>
            {loading ? <div className="p-5"><Skeleton rows={6} /></div> : (
              <Table>
                <thead><tr><th>반</th><th>과정</th><th>요일</th><th>담임</th><th className="!text-right">학생</th><th className="w-48">출석률</th></tr></thead>
                <tbody>
                  {base!.classes.map((c) => {
                    const r = rate(c.id);
                    return (
                      <tr key={c.id}>
                        <td><Link href={`/teacher/class?id=${c.id}`} className="text-foreground hover:underline">{c.name}</Link></td>
                        <td className="text-foreground-light">{c.program === "middle" ? "중등" : "초등"}</td>
                        <td className="text-foreground-light">{c.days}</td>
                        <td className="text-foreground-light">{teacherName(c.homeroom_teacher_id)}</td>
                        <td className="tabular text-right text-foreground">{size(c.id)}</td>
                        <td>{r == null ? <span className="text-xs text-foreground-muted">기록 없음</span> : (
                          <span className="flex items-center gap-2"><Meter value={r} tone={r < 85 ? "warning" : "brand"} className="flex-1" /><span className="tabular w-10 text-right text-xs text-foreground-light">{r}%</span></span>
                        )}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </Table>
            )}
          </Card>
        </PageSection>

        <PageSection title="다가오는 일정">
          <Card>
            <ul className="divide-y">
              {(events.data ?? []).slice(0, 12).map((e) => (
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
    </>
  );
}
