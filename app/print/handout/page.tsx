"use client";
import { to } from "@core";
import "./handout.css";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { OxSheet } from "@features/homework";
import { listLessonDates, listLessonsInRange } from "@features/lessons";
import { listHandoutSlots } from "@features/timetable";
import { listWordTestsInRange } from "@features/words";
import { listHandoutEvents, listHandoutEnrollments } from "@features/dashboard";
import { useProfile } from "@/lib/session";
import { LessonItem, addDays, today, useBaseFor, useQuery } from "@/lib/data";
import { HSlot, Handout, buildHandout, buildTracker, monthRange } from "@/lib/handout";
import { HandoutDoc, monthText } from "@/components/print/HandoutDoc";
import { TStudent, TrackerDoc } from "@/components/print/TrackerDoc";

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
  const month = params.get("month") ?? monthOf(today());
  const docParam = params.get("doc");
  const kind = docParam === "tracker" || docParam === "ox" ? docParam : "handout";
  const cls = base?.classes.find((c) => c.id === classId);
  const [stamp, setStamp] = useState(() => new Date());

  const months = useQuery<string[]>(async () => {
    const { data, error } = await listLessonDates(classId);
    const set = new Set((data ?? []).map((r) => monthOf(r.date as string)));
    set.add(monthOf(today()));
    return { data: [...set].sort(), error };
  }, [classId]);

  const doc = useQuery<{ h: Handout; students: TStudent[]; items: LessonItem[] }>(async () => {
    const b = base;
    const c = b?.classes.find((x) => x.id === classId);
    if (!b || !c) return { data: null, error: null };
    const { from, to } = monthRange(month);
    const [sl, it, wt, ev, en, prev] = await Promise.all([
      listHandoutSlots(c.id),
      listLessonsInRange(c.id, from, to),
      listWordTestsInRange(c.id, from, to),
      listHandoutEvents(from, addDays(to, 21)),
      listHandoutEnrollments(c.id),
      listLessonsInRange(c.id, addDays(from, -35), addDays(from, -1)),
    ]);
    const err = sl.error ?? it.error ?? wt.error ?? ev.error ?? en.error ?? prev.error;
    if (err) return { data: null, error: err };
    const slots: HSlot[] = (sl.data ?? []).map((s) => {
      const r = s as unknown as { weekday: number; start_time: string; end_time: string; teacher_id: string | null; room_id: string | null; courses: { name: string; textbook: string | null } | null };
      return { weekday: r.weekday, start: r.start_time.slice(0, 5), end: r.end_time.slice(0, 5), course: r.courses?.name ?? "", textbook: r.courses?.textbook ?? null, teacher_id: r.teacher_id, room_id: r.room_id };
    });
    setStamp(new Date());
    // 트래커 명단: 재원·신규·반 이동 학생 (퇴원 예정·휴원 제외)
    const students = (en.data ?? [])
      .map((r) => (r as unknown as { students: TStudent & { status: string } | null }).students)
      .filter((x): x is TStudent & { status: string } => !!x && !["leaving", "on_leave"].includes(x.status))
      .sort((a, b) => (a.name_en ?? a.name_ko).localeCompare(b.name_en ?? b.name_ko));
    const h = buildHandout({ cls: c, month, slots, items: it.data ?? [], tests: wt.data ?? [], events: ev.data ?? [], teachers: b.teachers, carry: prev.data ?? [] });
    return { data: { h, students, items: it.data ?? [] }, error: null };
  }, [base, classId, month]);

  useEffect(() => {
    if (cls) document.title = `${cls.name} ${monthText(month)}${kind === "tracker" ? " Tracker" : kind === "ox" ? " 숙제 체크" : ""}`;
  }, [cls, month, kind]);

  const go = (c: string, m: string, k: typeof kind = kind) => router.replace(to.print(c, m, k === "handout" ? undefined : k));

  return (
    <div className="ho-root">
      <div className="ho-bar">
        <Link href={cls ? to.class(cls.id) : to.handouts()}>←</Link>
        <select aria-label="반" value={classId} onChange={(e) => go(e.target.value, month)}>
          {!cls && <option value="">반 선택</option>}
          {base?.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select aria-label="월" value={month} onChange={(e) => go(classId, e.target.value)}>
          {[...new Set([...(months.data ?? []), month])].sort().map((m) => <option key={m} value={m}>{m.slice(0, 4)}년 {monthText(m)}</option>)}
        </select>
        <select aria-label="문서" value={kind} onChange={(e) => go(classId, month, e.target.value === "tracker" || e.target.value === "ox" ? e.target.value : "handout")}>
          <option value="handout">유인물</option>
          <option value="tracker">트래커</option>
          <option value="ox">숙제 OX</option>
        </select>
        <button onClick={doc.reload} disabled={!cls}>다시 생성</button>
        <span className="msg">{doc.loading ? "생성 중…" : doc.error ? `실패: ${doc.error}` : `${stamp.getHours()}:${String(stamp.getMinutes()).padStart(2, "0")} 생성`}</span>
        <span className="sp" />
        <button className="primary" onClick={() => window.print()} disabled={!doc.data}>PDF 저장</button>
      </div>
      <div className="ho-scroll">
        {kind !== "handout" && <style>{"@page{size:A4 landscape;margin:0}"}</style>}
        {doc.data && (kind === "tracker"
          ? <TrackerDoc h={doc.data.h} t={buildTracker(doc.data.h)} students={doc.data.students} />
          : kind === "ox" ? <OxSheet title={cls?.name ?? ""} month={month} items={doc.data.items} students={doc.data.students} />
          : <HandoutDoc h={doc.data.h} />)}
      </div>
    </div>
  );
}
