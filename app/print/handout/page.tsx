"use client";
import { to, useProfile, planMonth, today } from "@core";
import { BackLink, LoadError } from "@ui";
import "./handout.css";
import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { OxSheet } from "@features/homework";
import { useLessonMonths } from "@features/lessons";
import { useBaseFor, useBaseRetry } from "@entities/class";
import { buildTracker, monthText, PlanDoc, TrackerDoc, useHandout } from "@features/handout";

export default function HandoutPage() {
  return <Suspense><HandoutGate /></Suspense>;
}

function HandoutGate() {
  const profile = useProfile();
  const router = useRouter();
  const staff = !!profile && (profile.role === "teacher" || profile.role === "director");
  useEffect(() => {
    if (profile === null) router.replace(to.login());
    else if (profile && !staff) router.replace("/");
  }, [profile, staff, router]);
  return staff ? <HandoutView /> : <div className="ho-root" />;
}

const monthOf = (d: string) => d.slice(0, 7);

function HandoutView() {
  const params = useSearchParams();
  const router = useRouter();
  const classId = params.get("class") ?? "";
  const base = useBaseFor(classId);
  const month = params.get("month") ?? planMonth();
  const docParam = params.get("doc");
  const kind = docParam === "tracker" || docParam === "ox" ? docParam : "handout";
  const cls = base?.classes.find((c) => c.id === classId);
  const middle = cls?.program === "middle"; // 중등부 인쇄물에는 로고
  const months = useLessonMonths(classId);
  const doc = useHandout(cls, base?.teachers, month);
  const baseRetry = useBaseRetry();

  useEffect(() => {
    if (cls) document.title = `${cls.name} ${monthText(month)}${kind === "tracker" ? " Tracker" : kind === "ox" ? " 숙제 체크" : ""}`;
  }, [cls, month, kind]);

  const go = (c: string, m: string, k: typeof kind = kind) => router.replace(to.print(c, m, k === "handout" ? undefined : k));

  return (
    <div className="ho-root">
      <div className="ho-bar">
        <BackLink href={cls ? to.class(cls.id) : to.handouts()}>←</BackLink>
        <select aria-label="반" value={classId} onChange={(e) => go(e.target.value, month)}>
          {!cls && <option value="">반 선택</option>}
          {base?.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select aria-label="월" value={month} onChange={(e) => go(classId, e.target.value)}>
          {[...new Set([...(months.data ?? []), monthOf(today()), month])].sort().map((m) => <option key={m} value={m}>{m.slice(0, 4)}년 {monthText(m)}</option>)}
        </select>
        <select aria-label="문서" value={kind} onChange={(e) => go(classId, month, e.target.value === "tracker" || e.target.value === "ox" ? e.target.value : "handout")}>
          <option value="handout">유인물</option>
          <option value="tracker">트래커</option>
          <option value="ox">숙제 OX</option>
        </select>
        <button onClick={doc.reload} disabled={!cls}>다시 생성</button>
        <span className="msg">{doc.busy ? "생성 중…" : doc.error ? `실패: ${doc.error.message}` : `${doc.at.getHours()}:${String(doc.at.getMinutes()).padStart(2, "0")} 생성`}</span>
        <span className="sp" />
        <button className="primary" onClick={() => window.print()} disabled={!doc.data || doc.busy}>PDF 저장</button>
      </div>
      {baseRetry && <LoadError onRetry={baseRetry} />}
      <div className="ho-scroll">
        {kind !== "handout" && <style>{"@page{size:A4 landscape;margin:0}"}</style>}
        {doc.data && (kind === "tracker"
          ? <TrackerDoc h={doc.data.h} t={buildTracker(doc.data.h)} students={doc.data.students} logo={middle} />
          : kind === "ox" ? <OxSheet logo={middle} title={cls?.name ?? ""} month={month} items={doc.data.items} students={doc.data.students} />
          : <PlanDoc p={doc.data.plan} />)}
      </div>
    </div>
  );
}
