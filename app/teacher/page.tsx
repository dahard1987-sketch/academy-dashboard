import Link from "next/link";
import { ChevronRight } from "lucide-react";
import clsx from "clsx";
import { AppShell } from "@/components/AppShell";
import { DayTimeline, SessionRow } from "@/components/Schedule";
import { subjectTint } from "@/lib/subject";
import { Admonition, Badge, Card, CardHeader, Meter, PageContainer, PageHeader, PageSection, Table, buttonClass } from "@/components/ui";
import { DAYS, ME_TEACHER, NOW, attendanceFor, classOf, classes, findConflicts, fmt, homework, roomOf, sessions } from "@/lib/mock";

export default function TeacherHome() {
  const myClasses = classes.filter((c) => c.teacherId === ME_TEACHER);
  const mine = sessions.filter((s) => classOf(s.classId).teacherId === ME_TEACHER);
  const today = mine.filter((s) => s.day === NOW.day).sort((a, b) => a.start - b.start);
  const live = today.find((s) => s.start <= NOW.minutes && NOW.minutes < s.end);
  const next = today.find((s) => s.start > NOW.minutes);
  const conflicts = findConflicts(sessions);
  const myConflicts = mine.filter((s) => conflicts.has(s.id));
  const students = myClasses.reduce((a, c) => a + c.studentIds.length, 0);

  return (
    <AppShell role="teacher" page="홈">
      <PageHeader
        title="김서연 선생님"
        description={NOW.label}
        actions={<>
          <Link href="/teacher/schedule" className={buttonClass("primary", "tiny")}>일정 편집</Link>
        </>}
      />
      <PageContainer>
        <PageSection>
          <Card>
            <div className="grid divide-y sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              <Stat label="지금" value={live ? classOf(live.classId).name : "수업 없음"} sub={live ? `${roomOf(live.roomId).name} · ${fmt(live.end)} 종료` : undefined} dot={live ? "bg-success" : undefined} />
              <Stat label="다음" value={next ? classOf(next.classId).name : "없음"} sub={next ? `${fmt(next.start)} · ${roomOf(next.roomId).name} · ${next.start - NOW.minutes}분 뒤` : undefined} />
              <Stat label="종료" value={today.length ? fmt(today[today.length - 1].end) : "-"} />
            </div>
            <div className="border-t px-5 pb-4 pt-3">
              <DayTimeline list={today} />
            </div>
          </Card>
          {myConflicts.length > 0 && (
            <Admonition type="destructive" title={`강의실 중복 ${myConflicts.length}건`}
              actions={<Link href={`/teacher/schedule?focus=${myConflicts[0].id}`} className={buttonClass("default", "tiny")}>강의실 바꾸기</Link>}>
              {myConflicts.map((s) => {
                const other = sessions.find((o) => o.id !== s.id && o.day === s.day && o.roomId === s.roomId && o.start < s.end && s.start < o.end)!;
                return <span key={s.id} className="block">{DAYS[s.day]} {fmt(s.start)} · {roomOf(s.roomId).name} · {classOf(s.classId).name} / {classOf(other.classId).name}</span>;
              })}
            </Admonition>
          )}
        </PageSection>

        <PageSection title="내 반">
          <Card>
            <Table>
              <thead><tr><th>반</th><th>요일</th><th className="w-48">인원</th><th className="text-right">출석률</th><th className="w-8" /></tr></thead>
              <tbody>
                {myClasses.map((c) => {
                  const r = (c.studentIds.length / c.capacity) * 100;
                  const att = c.studentIds.flatMap((s) => attendanceFor(s, c.id));
                  const rate = Math.round((att.filter((a) => a === "present").length / att.length) * 100);
                  return (
                    <tr key={c.id} className="cursor-pointer">
                      <td><Link href={`/teacher/classes/${c.id}`} className="flex items-center gap-2 text-foreground"><span className={clsx("h-2 w-2 rounded-full", subjectTint[c.subject].dot)} />{c.name}</Link></td>
                      <td className="text-foreground-light">{[...new Set(sessions.filter((s) => s.classId === c.id).map((s) => DAYS[s.day]))].join(" · ")}</td>
                      <td>
                        <div className="flex items-center gap-3">
                          <Meter value={r} tone={r >= 100 ? "destructive" : r >= 90 ? "warning" : "brand"} className="flex-1" />
                          <span className="tabular w-12 text-right text-xs text-foreground-light">{c.studentIds.length}/{c.capacity}</span>
                        </div>
                      </td>
                      <td className="tabular text-right text-foreground-light">{rate}%</td>
                      <td><Link href={`/teacher/classes/${c.id}`} aria-label={`${c.name} 열기`}><ChevronRight size={14} className="text-foreground-muted" /></Link></td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </Card>
        </PageSection>

        <PageSection title="이번 주">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader title="과제" />
              <ul className="divide-y">
                {homework.filter((h) => classOf(h.classId).teacherId === ME_TEACHER).map((h) => (
                  <li key={h.id} className="flex items-center gap-3 px-5 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm text-foreground">{h.title}</p>
                      <p className="text-xs text-foreground-lighter">{classOf(h.classId).name} · 마감 {h.due}</p>
                    </div>
                    <Badge tone="warning">채점 전</Badge>
                  </li>
                ))}
              </ul>
            </Card>
            <Card>
              <CardHeader title="다가오는 수업" />
              <div className="space-y-2 p-4">
                {mine.filter((s) => s.day > NOW.day).sort((a, b) => a.day - b.day || a.start - b.start).slice(0, 4).map((s) => (
                  <SessionRow key={s.id} s={s} showDay conflict={conflicts.has(s.id)} />
                ))}
              </div>
            </Card>
          </div>
        </PageSection>
      </PageContainer>
    </AppShell>
  );
}

function Stat({ label, value, sub, dot }: { label: string; value: string; sub?: string; dot?: string }) {
  return (
    <div className="px-5 py-4">
      <p className="flex items-center gap-1.5 text-xs text-foreground-lighter">{dot && <span className={clsx("h-1.5 w-1.5 rounded-full", dot)} />}{label}</p>
      <p className="tabular mt-1.5 truncate text-base text-foreground">{value}</p>
      {sub && <p className="tabular mt-0.5 truncate text-xs text-foreground-lighter">{sub}</p>}
    </div>
  );
}
