"use client";
import { Fragment } from "react";
import { to, useNowMin, STATUS_LABEL, addDays, mdLabel, startOfWeek, today, weekdayOf } from "@core";
import { ClassLink, useBase, useRoster } from "@entities/class";
import { LoadError, Skeleton, Admonition, Card, Meter, PageContainer, PageHeader, PageSection, Table, buttonClass } from "@ui";
import { StudentLink, useStudentIndex } from "@entities/student";
import { TeacherLink } from "@entities/teacher";
import Link from "next/link";
import { AppShell } from "@apps/shell";
import { EventRows, useEvents } from "@features/calendar";
import { attendanceDue, StaffBoard, StudentCounts } from "@features/dashboard";
import { useAttendanceSince } from "@features/attendance";
import { useSlots } from "@features/timetable";

/** 다가오는 일정에 보일 종류 */
const KINDS = ["holiday", "exam", "event", "session", "consultation"];

export default function DirectorPage() {
  return <AppShell roles={["director"]} page="운영 개요">{() => <Overview />}</AppShell>;
}

function Overview() {
  const base = useBase();
  const t = today();
  const since = addDays(t, -13);
  const students = useStudentIndex(0);
  const classIds = (base?.classes ?? []).map((c) => c.id);
  const enroll = useRoster(classIds);
  const att = useAttendanceSince(since, t);
  const ws = startOfWeek(t);
  const events = useEvents(t, addDays(ws, 13));

  const wd = weekdayOf(t);
  const nowMin = useNowMin();
  const slots = useSlots();
  const daySlots = (slots.data ?? []).filter((s) => s.weekday === wd);

  // 조회 실패를 0명, 없음으로 보이지 않게: 실패하면 숫자와 할 일을 비우고 다시 시도를 띄운다
  const asked = [students, enroll, att, events, slots];
  const failed = asked.some((q) => q.isError);
  const retry = () => { for (const q of asked) if (q.isError) void q.refetch(); };
  const loading = !base || failed || asked.some((q) => q.isLoading);
  // 집계는 지금 반 명단에 있는 학생만(전출생 기록은 빼고)
  const members = (cid: string) => new Set((enroll.data ?? []).filter((e) => e.class_id === cid).map((e) => e.student_id));
  const size = (cid: string) => members(cid).size;
  const attOf = (cid: string) => { const m = members(cid); return (att.data ?? []).filter((a) => a.class_id === cid && m.has(a.student_id)); };
  const rate = (cid: string) => {
    const rows = attOf(cid);
    if (!rows.length) return null;
    return Math.round((rows.filter((a) => a.status === "present" || a.status === "late").length / rows.length) * 100);
  };
  const holiday = (events.data ?? []).some((e) => e.kind === "holiday" && e.start_date <= t && t <= e.end_date);
  const todayClasses = (base?.classes ?? []).filter((c) => attendanceDue(c, wd, { slots: daySlots, holiday, nowMin }));
  const missingAtt = todayClasses.filter((c) => attOf(c.id).filter((a) => a.date === t).length < size(c.id));
  const leaving = (students.data ?? []).filter((s) => s.status === "leaving" || s.status === "moving").sort((a, b) => a.id.localeCompare(b.id));
  const teacherOf = (id: string | null) => base?.teachers.find((x) => x.id === id);
  // 지금 학기 담임반(없으면 지금 학기 아무 반)
  const homeroomOf = (sid: string) => { const mine = (enroll.data ?? []).filter((e) => e.student_id === sid && base?.classes.some((c) => c.id === e.class_id)); const id = (mine.find((e) => e.is_homeroom) ?? mine[0])?.class_id; return base?.classes.find((c) => c.id === id); };

  return (
    <>
      <PageHeader title="운영 개요" description={mdLabel(t)}
        actions={<><Link href={to.rooms()} className={buttonClass("default", "tiny")}>강의실 점유</Link><Link href={to.placement()} className={buttonClass("primary", "tiny")}>반 편성</Link></>} />
      <PageContainer>
        {failed && <LoadError onRetry={retry} />}
        <PageSection>
          <Card>
            <StudentCounts students={students.data ?? []} classOf={homeroomOf} loading={loading} />
          </Card>
        </PageSection>

        <PageSection title="선생님 위치">
          {base && <StaffBoard teachers={base.staff} rooms={base.rooms} classes={base.classes} />}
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
                    const c = homeroomOf(s.id);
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
            <EventRows events={(events.data ?? []).filter((e) => KINDS.includes(e.kind))} max={12} loading={!events.data} />
          </Card>
        </PageSection>
      </PageContainer>
    </>
  );
}
