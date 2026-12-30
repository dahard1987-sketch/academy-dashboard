"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import clsx from "clsx";
import { to, type Profile, type StudentTab, STATUS_LABEL } from "@core";
import { Trash2 } from "lucide-react";
import { Button, buttonClass, LoadError, Skeleton, Badge, Card, EmptyState, PageContainer, PageSection, Tabs } from "@ui";
import { AttendanceList, TabHabitBar, preferredTab, useTabHabit, CreditList, ReadingList, STUDENT_TABS, StudentSummary, useStudent } from "@entities/student";
import { StudentRemove } from "@features/account";
import { StudentHomework } from "@features/homework";
import { AssignPanel } from "@features/learning";
import { StudentHistory } from "@features/history";
import { NotesBoard } from "@features/notes";
import { StudyTime } from "@features/study";
import { StudentWords } from "@features/words";
import { ClassHistory, ClassLink } from "@entities/class";
import { AppShell, STAFF } from "@apps/shell";
import { useActivities } from "../activities";

export default function StudentRecordPage() {
  return <Suspense><Inner /></Suspense>;
}

function Inner() {
  const id = useSearchParams().get("id") ?? "";
  const name = useStudent(id).data?.student.name_ko;
  return <AppShell roles={STAFF} page={name ?? "학생"}>{(me) => <Workspace key={id} id={id} me={me} />}</AppShell>;
}

function Workspace({ id, me }: { id: string; me: Profile }) {
  const router = useRouter();
  const param = useSearchParams().get("tab");
  const tab = STUDENT_TABS.find((t) => t.value === param)?.value ?? "overview";
  // 탭 없이 연 경우만 습관을 센다. 정해 둔 탭이 있으면 그 탭으로 바로 연다(이때는 세지 않는다)
  const [fresh] = useState(() => !param);
  const [auto] = useState(() => (!param ? preferredTab() : undefined));
  useEffect(() => { if (auto && auto !== "overview") router.replace(to.student(id, auto)); }, [auto, id, router]);
  const [removing, setRemoving] = useState(false);
  const habit = useTabHabit(fresh && !auto);
  const q = useStudent(id);
  if (id && q.isPending) return <div className="p-6"><Skeleton rows={6} /></div>;
  if (q.error && !q.data) return <LoadError onRetry={() => void q.refetch()} />;
  if (!q.data) return <div className="p-6"><EmptyState title="학생 없음" /></div>;
  const { student: s, classes } = q.data;
  return (
    <div className="flex h-full flex-col">
      <div className="border-b px-4 pt-4 sm:px-6">
        <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className="text-xl text-foreground">{s.name_ko}{/* link-ok */}</h1>
          <span className="text-sm text-foreground-lighter">{[s.name_en, s.grade, s.school].filter(Boolean).join(", ")}{/* link-ok */}</span>
          {s.status !== "active" && <Badge tone="warning">{STATUS_LABEL[s.status]}</Badge>}
          {classes.map((c) => <ClassLink key={c.id} c={c} className="text-sm text-brand-600" />)}
          <Link href={to.report({ student: id })} target="_blank" className={clsx(buttonClass("default", "tiny"), "ml-auto self-center")}>성적표</Link>
          {me.role === "director" && <Button variant="text" className="self-center text-foreground-light hover:text-destructive" aria-label="학생 삭제" onClick={() => setRemoving(true)}><Trash2 /></Button>}
          {removing && <StudentRemove student={id} name={s.name_ko} onClose={() => setRemoving(false)} onDone={() => router.replace(to.placement())} />}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Tabs items={STUDENT_TABS} value={tab} onChange={(t) => { if (t === tab) return; habit.pick(t); router.push(to.student(id, t)); }} className="border-b-0" />
          <TabHabitBar habit={habit} label={(t) => STUDENT_TABS.find((x) => x.value === t)?.label ?? t} />
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        {tab === "notes" ? <NotesBoard single students={[s]} me={me.user_id} /> : (
          <PageContainer>{tab === "homework" && <Personal s={s} />}<TabBody tab={tab} id={id} classes={classes} note={s.note} /></PageContainer>
        )}
      </div>
    </div>
  );
}

/** 이 학생에게만 낸 온라인 과제 */
const Personal = ({ s }: { s: { id: string; name_ko: string; name_en: string | null } }) => <PageSection><AssignPanel target={{ students: [s] }} activities={useActivities().all} /></PageSection>;

function TabBody({ tab, id, classes, note }: { tab: StudentTab; id: string; classes: { id: string; name: string }[]; note: string | null }) {
  if (tab === "overview") return (
    <>
      <PageSection><StudentSummary id={id} />{note && <p className="whitespace-pre-line rounded-md border px-4 py-3 text-sm text-foreground">{note}</p>}</PageSection>
      <PageSection title="단어시험"><Card><StudentWords studentId={id} staff limit={5} /></Card></PageSection>
      <PageSection title="숙제"><Card><StudyTime id={id} /><StudentHomework id={id} staff limit={8} /></Card></PageSection>
    </>
  );
  if (tab === "study") return <PageSection><Card><StudyTime id={id} /></Card><StudentHistory id={id} /></PageSection>;
  return (
    <PageSection>
      <Card>
        {tab === "attendance" ? <AttendanceList id={id} staff /> : tab === "homework" ? <StudentHomework id={id} staff classOnly />
          : tab === "words" ? <StudentWords studentId={id} staff /> : tab === "credits" ? <CreditList id={id} staff />
          : tab === "reading" ? <ReadingList id={id} classes={classes} /> : (
            <ClassHistory id={id} />
          )}
      </Card>
    </PageSection>
  );
}
