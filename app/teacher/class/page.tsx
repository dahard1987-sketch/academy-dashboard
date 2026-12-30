"use client";
import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import clsx from "clsx";
import { Search, Table2 } from "lucide-react";
import { AppShell, ProductMenuGroup, ProductMenuItem, STAFF } from "@apps/shell";
import { PageContainer, Skeleton, EmptyState, Input, Select, Tabs, buttonClass, LoadError } from "@ui";
import { firstLoad, to, ClassRow, Student, planMonth, today, useProfile, type Profile } from "@core";
import { useBaseFor, ClassTermNav, useClassStudents, groupClasses } from "@entities/class";
import { HistoryBoard } from "@features/history";
import { RoomLink } from "@entities/room";
import { TeacherLink } from "@entities/teacher";
import { StudentsTab } from "./StudentsTab";
import { AttendanceTab } from "./AttendanceTab";
import { LessonsTab } from "./LessonsTab";
import { HomeworkTab } from "./HomeworkTab";
import { WordsTab } from "./WordsTab";
import { ExtraHomeworkTab } from "./ExtraHomeworkTab";
import { StudentHomeworkTab } from "./StudentHomeworkTab";
import { ScoresTab } from "./ScoresTab";
import { CreditsTab } from "./CreditsTab";
import { NotesTab } from "./NotesTab";

const TABS = [
  { value: "students", label: "학생" },
  { value: "attendance", label: "출결" },
  { value: "lessons", label: "진도 · 숙제" },
  { value: "extra", label: "반 숙제" },
  { value: "personal", label: "개별 숙제" },
  { value: "homework", label: "원아워 · 독서" },
  { value: "study", label: "온라인 학습" },
  { value: "words", label: "단어시험" },
  { value: "scores", label: "성적" },
  { value: "credits", label: "크레딧" },
  { value: "notes", label: "상담" },
] as const;
type Tab = (typeof TABS)[number]["value"];
/** 다른 반으로 옮겨도 탭은 그대로(반에 묶인 날짜, 시험 같은 값은 버린다) */
const validTab = (t: string | null) => TABS.find((x) => x.value === t)?.value;

export default function ClassPage() {
  return <Suspense><ClassPageInner /></Suspense>;
}

function ClassPageInner() {
  const params = useSearchParams();
  const id = params.get("id");
  const base = useBaseFor(id);
  const cls = base?.classes.find((c) => c.id === id);
  return (
    <AppShell roles={STAFF} page={cls?.name ?? "반"} productMenu={<ClassMenu current={id} />}>
      {(me) => <ClassWorkspace me={me} classId={id} />}
    </AppShell>
  );
}

function ClassMenu({ current }: { current: string | null }) {
  const base = useBaseFor(current);
  const tab = useSearchParams().get("tab") as Tab | null;
  const [q, setQ] = useState("");
  const me = useProfile();
  if (!base) return <div className="p-4"><Skeleton /></div>;
  // 담임 반을 맨 위에 따로 묶고, 나머지는 과정별로
  const tid = me?.teacher_id ?? null;
  const mine = tid ? base.classes.filter((c) => c.homeroom_teacher_id === tid) : [];
  const rest = base.classes.filter((c) => !mine.includes(c));
  const groups = [
    { title: "담임 반", list: mine },
    ...groupClasses(rest),
  ];
  return (
    <>
      <div className="border-b px-3 py-3">
        <div className="relative">
          <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-foreground-muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="반 검색" className="h-[26px] pl-7 text-xs" />
        </div>
      </div>
      {groups.map((g) => {
        const list = g.list.filter((c) => c.name.toLowerCase().includes(q.trim().toLowerCase()));
        return list.length > 0 && (
          <ProductMenuGroup key={g.title} title={g.title}>
            {list.map((c) => (
              <ProductMenuItem key={c.id} href={to.class(c.id, { tab: validTab(tab) })} active={c.id === current}>
                <span className="flex items-center gap-2"><Table2 size={14} strokeWidth={1.5} className="shrink-0 text-foreground-lighter" />{c.name}{/* link-ok */}</span>
              </ProductMenuItem>
            ))}
          </ProductMenuGroup>
        );
      })}
    </>
  );
}

function ClassWorkspace({ me, classId }: { me: Profile; classId: string | null }) {
  const base = useBaseFor(classId);
  const router = useRouter();
  const params = useSearchParams();
  const tab = (params.get("tab") as Tab) || "students";
  const cls = base?.classes.find((c) => c.id === classId);
  const students = useClassStudents(classId ?? "");

  const homeroom = useMemo(() => base?.classes.filter((c) => c.homeroom_teacher_id === me.teacher_id) ?? [], [base, me.teacher_id]);
  if (!base) return <div className="p-6"><Skeleton rows={6} /></div>;
  if (!cls) {
    // 반을 고르지 않고 들어왔을 때만 기본 반으로. 없는 반 주소는 그대로 알린다
    const first = homeroom[0] ?? base.classes[0];
    if (!classId && first) { router.replace(to.class(first.id, { tab: validTab(tab) })); return null; }
    return <div className="p-6"><EmptyState title={classId ? "없는 반" : "반 없음"} /></div>;
  }
  const go = (t: Tab) => router.push(to.class(cls.id, { tab: t }));
  const teacher = base.teachers.find((t) => t.id === cls.homeroom_teacher_id);

  return (
    <div className="flex h-full flex-col">
      <div className="border-b px-4 pt-4 sm:px-6">
        <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className="text-xl text-foreground">{cls.name}{/* link-ok */}</h1>
          <span className="text-sm text-foreground-lighter">
            {cls.program === "middle" ? "중등" : "초등"} · {cls.days} · 담임 {teacher ? <TeacherLink t={teacher} /> : "-"}{cls.room_id && <> · <RoomLink r={{ id: cls.room_id, name: cls.room_id }} /></>}{cls.reading_platform ? ` · 독서 ${cls.reading_platform}` : ""}
          </span>
          <ClassTermNav cls={cls} />
          <Link href={to.print(cls.id, planMonth())} target="_blank" className={clsx(buttonClass("default", "tiny"), "ml-auto")}>유인물 생성</Link>
          <Link href={to.report({ class: cls.id })} target="_blank" className={buttonClass("default", "tiny")}>성적표</Link>
          <div className="lg:hidden">
            <Select aria-label="반 선택" value={cls.id} onChange={(e) => router.push(to.class(e.target.value, { tab }))} className="h-[26px] w-48 text-xs">
              {[...homeroom, ...base.classes.filter((c) => !homeroom.includes(c))].map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </div>
        </div>
        <Tabs items={TABS.map((t) => ({ ...t }))} value={tab} onChange={go} className="border-b-0" />
      </div>
      <div className={clsx("min-h-0 flex-1 overflow-auto")}>
        {firstLoad(students) ? <div className="p-6"><Skeleton rows={6} /></div> : students.isError || !students.data ? <LoadError onRetry={() => void students.refetch()} /> : (
          <ClassTab tab={tab} cls={cls} students={students.data} me={me} />
        )}
      </div>
    </div>
  );
}

function ClassTab({ tab, cls, students, me }: { tab: Tab; cls: ClassRow; students: Student[]; me: Profile }) {
  const props = { cls, students, me };
  switch (tab) {
    case "attendance": return <AttendanceTab {...props} />;
    case "lessons": return <LessonsTab {...props} />;
    case "extra": return <ExtraHomeworkTab {...props} />;
    case "personal": return <StudentHomeworkTab {...props} />;
    case "homework": return <HomeworkTab {...props} />;
    case "study": return <PageContainer className="py-6"><HistoryBoard students={students} /></PageContainer>;
    case "words": return <WordsTab {...props} />;
    case "scores": return <ScoresTab {...props} />;
    case "credits": return <CreditsTab {...props} />;
    case "notes": return <NotesTab {...props} />;
    default: return <StudentsTab {...props} />;
  }
}

