import clsx from "clsx";
import { Phone } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { DayTimeline } from "@/components/Schedule";
import { subjectTint } from "@/lib/subject";
import { Admonition, Badge, Card, CardHeader, PageContainer, PageHeader, PageSection, Table, buttonClass } from "@/components/ui";
import { Attendance, DAYS, ME_STUDENT, NOW, attendanceFor, classOf, classes, fmt, notices, roomOf, sessions, studentOf, teacherOf } from "@/lib/mock";

const att: Record<Attendance, { label: string; cls: string }> = {
  present: { label: "출석", cls: "text-success-600" },
  late: { label: "지각", cls: "text-warning-600" },
  absent: { label: "결석", cls: "text-destructive-600" },
  none: { label: "-", cls: "text-foreground-muted" },
};
const dates = ["11/16", "11/18", "11/20", "11/23", "11/25", "11/27"];

export default function ParentHome() {
  const child = studentOf(ME_STUDENT);
  const myClasses = classes.filter((c) => c.studentIds.includes(ME_STUDENT));
  const today = sessions.filter((s) => myClasses.some((c) => c.id === s.classId) && s.day === NOW.day).sort((a, b) => a.start - b.start);
  const live = today.find((s) => s.start <= NOW.minutes && NOW.minutes < s.end);
  const last = today[today.length - 1];

  return (
    <AppShell role="parent" page="홈">
      <PageHeader title={child.name} description={`${child.school} ${child.grade}`} />
      <PageContainer>
        <PageSection>
          <Card>
            <div className="grid divide-y sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              <Cell label="등원" value="15:52" />
              <Cell label="지금" value={live ? `${roomOf(live.roomId).name} · ${classOf(live.classId).name}` : "수업 없음"} sub={live ? `~${fmt(live.end)}` : undefined} dot={!!live} />
              <Cell label="하원" value={last ? fmt(last.end) : "-"} sub={last ? classOf(last.classId).name : undefined} />
            </div>
            <div className="border-t px-5 pb-4 pt-3"><DayTimeline list={today} /></div>
          </Card>
          <Admonition type="note" title="12/25(금) 성탄절 휴강">금요일 수업은 12/26(토) 오전으로 보강합니다.</Admonition>
        </PageSection>

        <PageSection title="출결">
          <div id="attendance" className="-mt-16 pt-16" />
          <Card>
            <Table>
              <thead><tr><th>반</th>{dates.map((d) => <th key={d} className="tabular !text-center">{d}</th>)}<th>담당</th></tr></thead>
              <tbody>
                {myClasses.map((c) => (
                  <tr key={c.id}>
                    <td className="whitespace-nowrap"><span className="flex items-center gap-2 text-foreground"><span className={clsx("h-2 w-2 rounded-full", subjectTint[c.subject].dot)} />{c.name}</span>
                      <span className="block pl-4 text-xs text-foreground-lighter">{[...new Set(sessions.filter((s) => s.classId === c.id).map((s) => DAYS[s.day]))].join(" · ")}</span></td>
                    {attendanceFor(ME_STUDENT, c.id).map((a, i) => <td key={i} className={clsx("text-center text-xs", att[a].cls)}>{att[a].label}</td>)}
                    <td className="whitespace-nowrap text-foreground-light">{teacherOf(c.teacherId).name}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        </PageSection>

        <PageSection>
          <div id="notice" className="-mt-16 pt-16" />
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader title="공지" />
              <ul className="divide-y">
                {notices.map((n) => (
                  <li key={n.id} className="flex items-center gap-3 px-5 py-3">
                    <Badge tone={n.tag === "시험" ? "brand" : "default"}>{n.tag}</Badge>
                    <p className="min-w-0 flex-1 truncate text-sm text-foreground">{n.title}</p>
                    <span className="tabular text-xs text-foreground-muted">{n.date}</span>
                  </li>
                ))}
              </ul>
            </Card>
            <Card>
              <CardHeader title="선생님" />
              <ul className="divide-y">
                {[...new Set(myClasses.map((c) => c.teacherId))].map((tid) => {
                  const t = teacherOf(tid);
                  return (
                    <li key={tid} className="flex items-center gap-3 px-5 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-foreground">{t.name}</p>
                        <p className="truncate text-xs text-foreground-lighter">{myClasses.filter((c) => c.teacherId === tid).map((c) => c.name).join(", ")}</p>
                      </div>
                      <a href={`tel:${t.phone}`} className={buttonClass("default", "tiny")}><Phone />전화</a>
                    </li>
                  );
                })}
              </ul>
            </Card>
          </div>
        </PageSection>
      </PageContainer>
    </AppShell>
  );
}

function Cell({ label, value, sub, dot }: { label: string; value: string; sub?: string; dot?: boolean }) {
  return (
    <div className="px-5 py-4">
      <p className="flex items-center gap-1.5 text-xs text-foreground-lighter">{dot && <span className="h-1.5 w-1.5 rounded-full bg-success" />}{label}</p>
      <p className="tabular mt-1.5 truncate text-base text-foreground">{value}</p>
      {sub && <p className="mt-0.5 truncate text-xs text-foreground-lighter">{sub}</p>}
    </div>
  );
}
