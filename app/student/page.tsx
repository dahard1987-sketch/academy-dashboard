import clsx from "clsx";
import { AppShell } from "@/components/AppShell";
import { DayTimeline, WeekGrid } from "@/components/Schedule";
import { Badge, Card, CardHeader, PageContainer, PageHeader, PageSection } from "@/components/ui";
import { ME_STUDENT, NOW, classOf, classes, fmt, homework, notices, roomOf, sessions, studentOf, teacherOf } from "@/lib/mock";

export default function StudentHome() {
  const me = studentOf(ME_STUDENT);
  const myClassIds = classes.filter((c) => c.studentIds.includes(ME_STUDENT)).map((c) => c.id);
  const mine = sessions.filter((s) => myClassIds.includes(s.classId));
  const today = mine.filter((s) => s.day === NOW.day).sort((a, b) => a.start - b.start);
  const live = today.find((s) => s.start <= NOW.minutes && NOW.minutes < s.end);
  const next = today.find((s) => s.start > NOW.minutes);
  const hw = homework.filter((h) => myClassIds.includes(h.classId));

  return (
    <AppShell role="student" page="홈">
      <PageHeader title={me.name} description={`${me.school} ${me.grade}`} />
      <PageContainer>
        <PageSection>
          <Card>
            <div className="grid divide-y sm:grid-cols-2 sm:divide-x sm:divide-y-0">
              <div className="px-5 py-4">
                <p className="flex items-center gap-1.5 text-xs text-foreground-lighter">{live && <span className="h-1.5 w-1.5 rounded-full bg-success" />}지금</p>
                <p className="mt-1.5 text-base text-foreground">{live ? classOf(live.classId).name : "수업 없음"}</p>
                {live && <p className="tabular mt-0.5 text-xs text-foreground-lighter">{roomOf(live.roomId).name} · ~{fmt(live.end)}</p>}
              </div>
              <div className="px-5 py-4">
                <p className="text-xs text-foreground-lighter">다음</p>
                <p className="mt-1.5 text-base text-foreground">{next ? classOf(next.classId).name : "오늘은 끝"}</p>
                {next && <p className="tabular mt-0.5 text-xs text-foreground-lighter">{fmt(next.start)} · {roomOf(next.roomId).name}</p>}
              </div>
            </div>
            <div className="border-t px-5 pb-4 pt-3"><DayTimeline list={today} /></div>
          </Card>
        </PageSection>

        <PageSection title="이번 주 시간표">
          <div id="week" className="-mt-16 pt-16" />
          <Card className="p-3 sm:p-4"><WeekGrid list={mine} from={13} to={22} /></Card>
        </PageSection>

        <PageSection>
          <div id="homework" className="-mt-16 pt-16" />
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader title="과제" />
              <ul className="divide-y">
                {hw.map((h) => (
                  <li key={h.id} className="flex items-center gap-3 px-5 py-3">
                    <span className={clsx("flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                      h.done ? "border-brand bg-brand text-white" : "border-border-stronger")} aria-label={h.done ? "제출 완료" : "미제출"}>
                      {h.done && <svg viewBox="0 0 16 16" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="m3.5 8.5 3 3 6-7" /></svg>}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className={clsx("truncate text-sm", h.done ? "text-foreground-lighter line-through" : "text-foreground")}>{h.title}</p>
                      <p className="text-xs text-foreground-lighter">{classOf(h.classId).name}</p>
                    </div>
                    <Badge tone={h.done ? "default" : "warning"}>{h.due.replace(/\(.\)/, "")}</Badge>
                  </li>
                ))}
              </ul>
            </Card>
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
          </div>
        </PageSection>
      </PageContainer>
    </AppShell>
  );
}
