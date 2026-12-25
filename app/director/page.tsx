"use client";
import { Fragment } from "react";
import { to } from "@core";
import { ClassLink } from "@entities/class";
import { LoadError } from "@ui";
import { StudentLink } from "@entities/student";
import { TeacherLink } from "@entities/teacher";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { EventBadge, Skeleton } from "@/components/common";
import { Admonition, Card, Meter, PageContainer, PageHeader, PageSection, Table, buttonClass } from "@/components/ui";
import { listDirectorStudents, listDirectorEnrollments, listDirectorEvents } from "@features/dashboard";
import { listAttendanceSince } from "@features/attendance";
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
  const students = useQuery<Student[]>(() => listDirectorStudents(), []);
  const classIds = (base?.classes ?? []).map((c) => c.id);
  const enroll = useQuery<{ class_id: string; student_id: string; is_homeroom: boolean }[]>(
    async () => (base ? listDirectorEnrollments(classIds) : { data: null, error: null }), [classIds.join()]);
  const att = useQuery<Attendance[]>(() => listAttendanceSince(since, t), [since, t]);
  const ws = startOfWeek(t);
  const events = useQuery<CalEvent[]>(() => listDirectorEvents(t, addDays(ws, 13)), [t]);

  // 조회 실패를 0명, 없음으로 보이지 않게: 실패하면 숫자와 할 일을 비우고 다시 시도를 띄운다
  const failed = !!(students.error || enroll.error || att.error);
  const retry = () => { void students.reload(); void enroll.reload(); void att.reload(); };
  const loading = !base || students.loading || enroll.loading || att.loading || failed;
  const count = (s: StudentStatus) => (students.data ?? []).filter((x) => x.status === s).length;
  // 집계는 지금 반 명단에 있는 학생만(전출생 기록은 빼고)
  const members = (cid: string) => new Set((enroll.data ?? []).filter((e) => e.class_id === cid).map((e) => e.student_id));
  const size = (cid: string) => members(cid).size;
  const attOf = (cid: string) => { const m = members(cid); return (att.data ?? []).filter((a) => a.class_id === cid && m.has(a.student_id)); };
  const rate = (cid: string) => {
    const rows = attOf(cid);
    if (!rows.length) return null;
    return Math.round((rows.filter((a) => a.status === "present" || a.status === "late").length / rows.length) * 100);
  };
  const wd = weekdayOf(t);
  const todayClasses = (base?.classes ?? []).filter((c) => DAYS_OF[c.days].includes(wd));
  const missingAtt = todayClasses.filter((c) => attOf(c.id).filter((a) => a.date === t).length < size(c.id));
  const leaving = (students.data ?? []).filter((s) => s.status === "leaving" || s.status === "moving");
  const teacherOf = (id: string | null) => base?.teachers.find((x) => x.id === id);
  // 지금 학기 담임반(없으면 지금 학기 아무 반)
  const homeroomOf = (sid: string) => { const mine = (enroll.data ?? []).filter((e) => e.student_id === sid && base?.classes.some((c) => c.id === e.class_id)); return (mine.find((e) => e.is_homeroom) ?? mine[0])?.class_id ?? null; };

  return (
    <>
      <PageHeader title="운영 개요" description={mdLabel(t)}
        actions={<><Link href={to.rooms()} className={buttonClass("default", "tiny")}>강의실 점유</Link><Link href={to.placement()} className={buttonClass("primary", "tiny")}>반 편성</Link></>} />
      <PageContainer>
        {failed && <LoadError onRetry={retry} />}
        <PageSection>
          <Card>
            <div className="grid grid-cols-2 divide-x divide-y sm:grid-cols-5 sm:divide-y-0">
              {[["재원생", (students.data ?? []).filter((x) => x.status !== "on_leave").length], ["신규", count("new")], ["반 이동", count("moving")], ["퇴원 예정", count("leaving")], ["휴원", count("on_leave")]].map(([l, v]) => (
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
                <Admonition type="warning" title={`오늘 출결 미완료 ${missingAtt.length}개 반`}>{missingAtt.map((c, i) => <Fragment key={c.id}>{i > 0 && ", "}<ClassLink c={c} tab="attendance" /></Fragment>)}</Admonition>
              )}
              {leaving.length > 0 && (
                <Admonition type="note" title={`퇴원 예정 · 반 이동 ${leaving.length}명`} actions={<Link href={to.placement()} className={buttonClass("default", "tiny")}>반 편성</Link>}>
                  {leaving.map((s, i) => {
                    const cid = homeroomOf(s.id);
                    const c = base?.classes.find((c) => c.id === cid);
                    return <Fragment key={s.id}>{i > 0 && ", "}<StudentLink s={s} />({STATUS_LABEL[s.status]}, {c ? <ClassLink c={c} /> : "-"})</Fragment>;
                  })}
                </Admonition>
              )}
              {missingAtt.length === 0 && leaving.length === 0 && <p className="text-sm text-foreground-lighter">없음</p>}
            </div>
          )}
        </PageSection>

        <PageSection title="반별 현황">
          <Card>
            {loading ? <div className="p-5"><Skeleton rows={6} /></div> : (
              <Table>
                <thead><tr><th>반</th><th>과정</th><th>요일</th><th>담임</th><th className="!text-right">학생</th><th className="w-48">출석률 2주</th></tr></thead>
                <tbody>
                  {base!.classes.map((c) => {
                    const r = rate(c.id);
                    const teacher = teacherOf(c.homeroom_teacher_id);
                    return (
                      <tr key={c.id}>
                        <td><ClassLink c={c} className="text-foreground" /></td>
                        <td className="text-foreground-light">{c.program === "middle" ? "중등" : "초등"}</td>
                        <td className="text-foreground-light">{c.days}</td>
                        <td className="text-foreground-light">{teacher ? <TeacherLink t={teacher} /> : "-"}</td>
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
