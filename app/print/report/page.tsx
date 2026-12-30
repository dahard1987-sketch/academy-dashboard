"use client";
import "../handout/handout.css";
import "./report.css";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { homeOf, to, useProfile } from "@core";
import { BackLink, Button, EmptyState, LoadError } from "@ui";
import { useAllClasses } from "@entities/class";
import { useStudent } from "@entities/student";
import { FamilyReport, Shelf, useMonths, useOpened, usePublish } from "@features/report";

export default function ReportPage() {
  return <Suspense><Gate /></Suspense>;
}

function Gate() {
  const profile = useProfile(), params = useSearchParams();
  const router = useRouter();
  const staff = !!profile && (profile.role === "teacher" || profile.role === "director");
  useEffect(() => {
    if (profile === null) router.replace(to.login());
  }, [profile, router]);
  useEffect(() => { if (profile && !staff) document.title = "성적표"; }, [profile, staff]);
  if (!profile) return <div className="ho-root" />;
  if (staff) return <View />;
  // 학생과 학부모는 공개된 확정본만 읽는 다른 화면. 사람이나 자녀가 바뀌면 처음부터 다시 그린다
  const [student, classId, month] = ["student", "class", "month"].map((k) => params.get(k) ?? "");
  return <FamilyReport key={[profile.user_id, student, classId, month].join("|")} user={profile.user_id} student={student} classId={classId} month={month}
    back={profile.role === "student" ? to.studentHome("record") : homeOf(profile.role)} />;
}

const STEP = 6; // 한 번에 펼치는 반과 달의 수

/** 성적표 고르기: 성적이 있는 반과 달이 모두 나온다. class나 student를 주면 그것만 */
function View() {
  const params = useSearchParams();
  const classId = params.get("class") ?? "", student = params.get("student") ?? "";
  return <Desk key={`${classId}|${student}`} classId={classId} student={student} />;
}

function Desk({ classId, student }: { classId: string; student: string }) {
  const router = useRouter();
  const months = useMonths(student || undefined), classes = useAllClasses().data;
  const name = useStudent(student).data?.student.name_ko;
  const [picked, setPicked] = useState<Set<string>>(new Set()), [many, setMany] = useState(STEP);
  const set = (keys: string[], on: boolean) => setPicked((old) => { const s = new Set(old); keys.forEach((k) => (on ? s.add(k) : s.delete(k))); return s; });
  const list = (months.data ?? []).filter((m) => !classId || m.classId === classId);
  const page = list.slice(0, many), opened = useOpened(page), publish = usePublish();
  const keys = [...picked], open = keys.filter((k) => opened.has(k)), fresh = keys.filter((k) => opened.get(k)?.stale !== false);
  const nameOf = (id: string) => classes?.find((c) => c.id === id)?.name ?? id;
  const shown = [...new Set([...(months.data ?? []).map((m) => m.classId), ...(classId ? [classId] : [])])].map((id) => ({ id, name: nameOf(id) })).sort((a, b) => a.name.localeCompare(b.name));
  useEffect(() => { document.title = [student ? name : classId && nameOf(classId), "성적표"].filter(Boolean).join(" "); });

  return (
    <div className="ho-root">
      <div className="ho-bar">
        <BackLink href={student ? to.student(student) : classId ? to.class(classId) : to.handouts()}>←</BackLink>
        {student ? <b>{name /* link-ok */}</b> : (
          <select aria-label="반" value={classId} onChange={(e) => router.replace(to.report({ class: e.target.value }))}>
            <option value="">모든 반</option>
            {shown.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        )}
        <span className="sp" />
        {publish.isError && <span role="alert" className="msg">저장 안 됨</span>}
        {!!publish.data && <span role="alert" className="msg">공개 안 됨 {publish.data}명</span>}
        {open.length > 0 && <Button onClick={() => publish.mutate({ keys: open, open: false })} disabled={publish.isPending}>공개 취소 {open.length}명</Button>}
        <Button onClick={() => publish.mutate({ keys: fresh, open: true })} disabled={!fresh.length || publish.isPending}>공개{fresh.length > 0 && ` ${fresh.length}명`}</Button>
        <Button className="primary" onClick={() => window.print()} disabled={!picked.size}>인쇄{picked.size > 0 && ` ${picked.size}명`}</Button>
      </div>
      {months.isError && !months.data && <LoadError onRetry={() => void months.refetch()} />}
      {months.data && !list.length && <EmptyState title="성적 없음" />}
      <div className="ho-scroll shelves">
        {page.map((m) => <Shelf key={`${m.classId}|${m.month}`} m={m} student={student || undefined} pick={{ on: picked, set }} opened={opened} />)}
        {list.length > many && <div className="more"><Button onClick={() => setMany(many + STEP)}>더 보기</Button></div>}
      </div>
    </div>
  );
}
