import Link from "next/link";
import clsx from "clsx";
import { AppShell } from "@/components/AppShell";
import { Admonition, Badge, Card, CardHeader, Meter, PageContainer, PageHeader, PageSection, Table, buttonClass } from "@/components/ui";
import { DAYS, classOf, classes, findConflicts, fmt, kpi, months, roomOccupancy, roomOf, rooms, sessions, teacherOf } from "@/lib/mock";

function ChartCard({ title, data, unit, f, good = "up" }: { title: string; data: number[]; unit: string; f: (n: number) => string; good?: "up" | "down" }) {
  const max = Math.max(...data) * 1.08;
  const last = data[data.length - 1];
  const d = last - data[data.length - 2];
  const ok = good === "up" ? d >= 0 : d <= 0;
  return (
    <Card>
      <div className="px-5 pt-4">
        <p className="text-sm text-foreground-light">{title}</p>
        <p className="mt-1 flex items-baseline gap-2">
          <span className="tabular text-2xl text-foreground">{f(last)}</span>
          <span className="text-sm text-foreground-lighter">{unit}</span>
          <span className={clsx("tabular ml-1 text-xs", ok ? "text-success-600" : "text-destructive-600")}>{d >= 0 ? "+" : ""}{f(Math.round(d * 10) / 10)}</span>
        </p>
      </div>
      <div className="px-5 pb-3 pt-4">
        <div className="flex h-28 items-end gap-2 border-b border-border-muted">
          {data.map((v, i) => (
            <div key={i} className="group relative flex h-full flex-1 items-end">
              <div className={clsx("w-full rounded-t-[3px] transition-colors", i === data.length - 1 ? "bg-brand" : "bg-brand/25 group-hover:bg-brand/45")}
                style={{ height: `${(v / max) * 100}%` }} />
              <span className="tabular pointer-events-none absolute -top-6 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded border bg-background-alternative px-1.5 py-0.5 text-[11px] text-foreground shadow-xs group-hover:block">{f(v)}{unit}</span>
            </div>
          ))}
        </div>
        <div className="mt-1.5 flex gap-2">
          {months.map((m) => <span key={m} className="flex-1 text-center text-[11px] text-foreground-muted">{m}</span>)}
        </div>
      </div>
    </Card>
  );
}

export default function DirectorHome() {
  const conflicts = findConflicts(sessions);
  const clash = sessions.filter((s) => conflicts.has(s.id));
  const over = classes.filter((c) => c.studentIds.length > c.capacity);
  const occ = rooms.map((r) => ({ r, avg: Math.round([0, 1, 2, 3, 4].reduce((a, d) => a + roomOccupancy(r.id, d), 0) / 5) }));

  return (
    <AppShell role="director" page="운영 개요">
      <PageHeader title="새빛학원" description="11월 30일"
        actions={<>
          <Link href="/director/rooms" className={buttonClass("default", "tiny")}>강의실 점유</Link>
          <Link href="/director/classes" className={buttonClass("primary", "tiny")}>반 편성</Link>
        </>} />
      <PageContainer>
        <PageSection title="처리할 일">
          {clash.length > 0 && (
            <Admonition type="destructive" title={`강의실 중복 ${clash.length / 2}건`}
              actions={<Link href="/director/rooms" className={buttonClass("default", "tiny")}>강의실 점유</Link>}>
              {DAYS[clash[0].day]}요일 {fmt(clash[0].start)} {roomOf(clash[0].roomId).name} — {clash.map((s) => `${classOf(s.classId).name}(${teacherOf(classOf(s.classId).teacherId).name})`).join(", ")}
            </Admonition>
          )}
          {over.map((c) => (
            <Admonition key={c.id} type="warning" title={`${c.name} 정원 초과 · ${c.studentIds.length}/${c.capacity}명`}
              actions={<Link href="/director/classes" className={buttonClass("default", "tiny")}>반 편성</Link>}>
            </Admonition>
          ))}
          <Admonition type="note" title="겨울방학 집중반 신청 23명" />
        </PageSection>

        <PageSection title="지표">
          <div id="kpi" className="-mt-16 pt-16" />
          <div className="grid gap-4 md:grid-cols-2">
            <ChartCard title="재원생" data={kpi.enrolled} unit="명" f={(n) => String(n)} />
            <ChartCard title="출석률" data={kpi.attendance} unit="%" f={(n) => n.toFixed(1)} />
            <ChartCard title="월 수강료" data={kpi.revenue} unit="만원" f={(n) => n.toLocaleString("ko-KR")} />
            <ChartCard title="퇴원" data={kpi.churn} unit="명" f={(n) => String(n)} good="down" />
          </div>
        </PageSection>

        <PageSection title="강의실 점유율">
          <Card>
            <ul className="divide-y">
              {occ.map(({ r, avg }) => (
                <li key={r.id} className="grid grid-cols-[96px_minmax(0,1fr)_48px] items-center gap-4 px-5 py-3">
                  <span className="text-sm text-foreground">{r.name}<span className="block text-xs text-foreground-lighter">{r.seats}석</span></span>
                  <Meter value={avg} />
                  <span className="tabular text-right text-sm text-foreground-light">{avg}%</span>
                </li>
              ))}
            </ul>
          </Card>
        </PageSection>

        <PageSection title="반별 현황">
          <Card>
            <Table>
              <thead><tr><th>반</th><th>담당</th><th>요일</th><th className="!text-right">인원</th><th className="!text-right">월 수강료</th><th>상태</th></tr></thead>
              <tbody>
                {classes.map((c) => {
                  const r = c.studentIds.length / c.capacity;
                  return (
                    <tr key={c.id}>
                      <td className="whitespace-nowrap text-foreground">{c.name}</td>
                      <td className="text-foreground-light">{teacherOf(c.teacherId).name}</td>
                      <td className="whitespace-nowrap text-foreground-light">{[...new Set(sessions.filter((s) => s.classId === c.id).map((s) => DAYS[s.day]))].join(" · ")}</td>
                      <td className="tabular text-right text-foreground-light">{c.studentIds.length}/{c.capacity}</td>
                      <td className="tabular whitespace-nowrap text-right text-foreground-light">{((c.tuition * c.studentIds.length) / 10000).toLocaleString("ko-KR")}만원</td>
                      <td>{r > 1 ? <Badge tone="destructive">초과</Badge> : r >= 0.9 ? <Badge tone="warning">거의 참</Badge> : r < 0.5 ? <Badge>모집 중</Badge> : <Badge tone="success">정상</Badge>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </Card>
        </PageSection>
      </PageContainer>
    </AppShell>
  );
}
