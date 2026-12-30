"use client";
import "../handout/handout.css";
import "./report.css";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { to, useProfile } from "@core";
import { BackLink, Button, EmptyState, LoadError } from "@ui";
import { useAllClasses } from "@entities/class";
import { useStudent } from "@entities/student";
import { Shelf, useMonths } from "@features/report";

export default function ReportPage() {
  return <Suspense><Gate /></Suspense>;
}

function Gate() {
  const profile = useProfile();
  const router = useRouter();
  const staff = !!profile && (profile.role === "teacher" || profile.role === "director");
  useEffect(() => {
    if (profile === null) router.replace(to.login());
    else if (profile && !staff) router.replace("/");
  }, [profile, staff, router]);
  return staff ? <View /> : <div className="ho-root" />;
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
        <Button className="primary" onClick={() => window.print()} disabled={!picked.size}>인쇄{picked.size > 0 && ` ${picked.size}명`}</Button>
      </div>
      {months.isError && !months.data && <LoadError onRetry={() => void months.refetch()} />}
      {months.data && !list.length && <EmptyState title="성적 없음" />}
      <div className="ho-scroll shelves">
        {list.slice(0, many).map((m) => <Shelf key={`${m.classId}|${m.month}`} m={m} student={student || undefined} pick={{ on: picked, set }} />)}
        {list.length > many && <div className="more"><Button onClick={() => setMany(many + STEP)}>더 보기</Button></div>}
      </div>
    </div>
  );
}
