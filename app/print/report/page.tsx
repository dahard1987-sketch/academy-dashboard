"use client";
import "../handout/handout.css";
import "./report.css";
import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { addDays, isDate, to, today, useProfile } from "@core";
import { BackLink, Button, LoadError } from "@ui";
import { useBaseFor } from "@entities/class";
import { monthOfRange, ReportDoc, useReport } from "@features/report";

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

const lastOf = (month: string) => addDays(`${addDays(`${month}-28`, 7).slice(0, 7)}-01`, -1);

function View() {
  const params = useSearchParams();
  const router = useRouter();
  const classId = params.get("class") ?? "", student = params.get("student") ?? "";
  const f = params.get("from"), t = params.get("to");
  const from = isDate(f) ? f : `${today().slice(0, 7)}-01`, until = isDate(t) ? t : lastOf(from.slice(0, 7));
  const base = useBaseFor(classId);
  const q = useReport(classId, from, until);
  const r = q.data, one = r?.students.find((s) => s.id === student);
  useEffect(() => {
    if (r) document.title = [r.class.name, monthOfRange(from, until), "월간 리포트", one?.name_ko].filter(Boolean).join(" ");
  }, [r, from, until, one]);
  const go = (o: { class?: string; from?: string; to?: string; student?: string }) => router.replace(to.report(o.class ?? classId, { from, to: until, student, ...o }));

  return (
    <div className="ho-root">
      <div className="ho-bar">
        <BackLink href={classId ? to.class(classId) : to.handouts()}>←</BackLink>
        <select aria-label="반" value={classId} onChange={(e) => go({ class: e.target.value, student: "" })}>
          {!classId && <option value="">반 선택</option>}
          {base?.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <input type="date" aria-label="시작일" value={from} onChange={(e) => isDate(e.target.value) && go({ from: e.target.value })} />
        <input type="date" aria-label="종료일" value={until} onChange={(e) => isDate(e.target.value) && go({ to: e.target.value })} />
        <select aria-label="학생" value={student} onChange={(e) => go({ student: e.target.value })}>
          <option value="">전체</option>
          {r?.students.map((s) => <option key={s.id} value={s.id}>{s.name_ko}</option>)}
        </select>
        <span className="sp" />
        <Button className="primary" onClick={() => window.print()} disabled={!r || q.isFetching}>인쇄</Button>
      </div>
      {q.isError && <LoadError onRetry={() => void q.refetch()} />}
      <div className="ho-scroll">{r && <ReportDoc r={r} student={student} />}</div>
    </div>
  );
}
