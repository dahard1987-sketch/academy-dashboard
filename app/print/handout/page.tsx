"use client";
import "./handout.css";
import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { useProfile } from "@/lib/session";
import { CalEvent, LessonItem, WordTest, today, useBase, useQuery } from "@/lib/data";
import { HSlot, Handout, HLesson, buildHandout, dowLabel, monthRange, roomLabel, shortDate } from "@/lib/handout";

export default function HandoutPage() {
  return <Suspense><HandoutGate /></Suspense>;
}

function HandoutGate() {
  const profile = useProfile();
  const router = useRouter();
  const staff = !!profile && (profile.role === "teacher" || profile.role === "director");
  useEffect(() => {
    if (profile === null) router.replace("/login");
    else if (profile && !staff) router.replace("/");
  }, [profile, staff, router]);
  return staff ? <HandoutView /> : <div className="ho-root" />;
}

const monthOf = (d: string) => d.slice(0, 7);
const monthText = (m: string) => `${Number(m.slice(5))}월`;

function HandoutView() {
  const params = useSearchParams();
  const router = useRouter();
  const base = useBase();
  const classId = params.get("class") ?? "";
  const month = params.get("month") ?? monthOf(today());
  const cls = base?.classes.find((c) => c.id === classId);
  const [stamp, setStamp] = useState(() => new Date());

  const months = useQuery<string[]>(async () => {
    const { data, error } = await supabase.from("lesson_items").select("date").eq("class_id", classId);
    const set = new Set((data ?? []).map((r) => monthOf(r.date as string)));
    set.add(monthOf(today()));
    return { data: [...set].sort(), error };
  }, [classId]);

  const doc = useQuery<Handout>(async () => {
    const b = base;
    const c = b?.classes.find((x) => x.id === classId);
    if (!b || !c) return { data: null, error: null };
    const { from, to } = monthRange(month);
    const [sl, it, wt, ev] = await Promise.all([
      supabase.from("timetable_slots").select("weekday,start_time,end_time,teacher_id,room_id,courses(name)").eq("class_id", c.id),
      supabase.from("lesson_items").select("*").eq("class_id", c.id).gte("date", from).lte("date", to).order("date").order("id").returns<LessonItem[]>(),
      supabase.from("word_tests").select("*").eq("class_id", c.id).gte("date", from).lte("date", to).order("date").returns<WordTest[]>(),
      supabase.from("calendar_events").select("*").eq("audience", "all").lte("start_date", to).gte("end_date", from).returns<CalEvent[]>(),
    ]);
    const err = sl.error ?? it.error ?? wt.error ?? ev.error;
    if (err) return { data: null, error: err };
    const slots: HSlot[] = (sl.data ?? []).map((s) => {
      const r = s as unknown as { weekday: number; start_time: string; end_time: string; teacher_id: string | null; room_id: string | null; courses: { name: string } | null };
      return { weekday: r.weekday, start: r.start_time.slice(0, 5), end: r.end_time.slice(0, 5), course: r.courses?.name ?? "", teacher_id: r.teacher_id, room_id: r.room_id };
    });
    setStamp(new Date());
    return { data: buildHandout({ cls: c, month, slots, items: it.data ?? [], tests: wt.data ?? [], events: ev.data ?? [], teachers: b.teachers }), error: null };
  }, [base, classId, month]);

  useEffect(() => {
    if (cls) document.title = `${cls.name} ${monthText(month)}`;
  }, [cls, month]);

  const go = (c: string, m: string) => router.replace(`/print/handout?class=${encodeURIComponent(c)}&month=${m}`);

  return (
    <div className="ho-root">
      <div className="ho-bar">
        <Link href={cls ? `/teacher/class?id=${cls.id}` : "/teacher/handouts"}>←</Link>
        <select aria-label="반" value={classId} onChange={(e) => go(e.target.value, month)}>
          {!cls && <option value="">반 선택</option>}
          {base?.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select aria-label="월" value={month} onChange={(e) => go(classId, e.target.value)}>
          {[...new Set([...(months.data ?? []), month])].sort().map((m) => <option key={m} value={m}>{m.slice(0, 4)}년 {monthText(m)}</option>)}
        </select>
        <button onClick={doc.reload} disabled={!cls}>다시 생성</button>
        <span className="msg">{doc.loading ? "생성 중…" : doc.error ? `실패: ${doc.error}` : `${stamp.getHours()}:${String(stamp.getMinutes()).padStart(2, "0")} 생성`}</span>
        <span className="sp" />
        <button className="primary" onClick={() => window.print()} disabled={!doc.data}>PDF 저장</button>
      </div>
      <div className="ho-scroll">
        {doc.data && <HandoutDoc h={doc.data} />}
      </div>
    </div>
  );
}

const subjCls = (s: string) => `s${s}`;
const tCls = (i: number) => (i < 0 ? "" : `tc${Math.min(i, 5)}`);

function DateCell({ date, notes }: { date: string; notes?: string[] }) {
  return (
    <div className="d">{shortDate(date)}<small>({dowLabel(date)})</small>
      {notes?.map((n) => <em key={n}>{n}</em>)}
    </div>
  );
}

function Lesson({ l, showRoom }: { l: HLesson; showRoom: boolean }) {
  return (
    <div className={`cls ${subjCls(l.subj)} ${tCls(l.teacherIdx)}`}>
      <div className="h">
        {l.label && <span className="s">{l.label}</span>}
        <span className={`n${l.id < 0 ? " dim" : ""}`}>{l.text}</span>
        {showRoom && l.room && <span className="rm">{roomLabel(l.room)}</span>}
        {l.teacher && <span className="t">{l.teacher}</span>}
      </div>
      {l.homework && (
        <div className="hw"><span className="tag">숙제</span>{l.due && <b>-{shortDate(l.due)}({dowLabel(l.due)})</b>}<span>{l.homework}</span></div>
      )}
    </div>
  );
}

function HandoutDoc({ h }: { h: Handout }) {
  const hasTests = h.rows.some((r) => r.kind === "day" && r.test && r.test !== "none");
  const span = h.cols.length + 1 + (hasTests ? 1 : 0);
  const head = useMemo(() => (sub: string) => (
    <div className="top"><b>{h.className}</b>{h.room && <span>{roomLabel(h.room)}</span>}<span className="month">{monthText(h.month)}{sub}</span></div>
  ), [h]);

  return (
    <div className="ho">
      <div className="page">
        {head("")}
        <dl className="key">
          <dt>선생님</dt>
          <dd>{h.teachers.map((t, i) => <span key={t.name} className={`who ${tCls(i)}`}><i />{t.name}{t.homeroom ? " (담임)" : ""}</span>)}</dd>
          {h.books.length > 0 && <><dt>교재</dt><dd>{h.books.map((b) => <span key={b.name} className={`bk2 ${subjCls(b.subj)}`}><i />{b.label && `${b.label} `}{b.name}</span>)}</dd></>}
          {h.reading && <><dt>독서</dt><dd>{h.reading}</dd></>}
        </dl>
        <table className={`main${h.cols.length >= 3 ? " narrow" : ""}`}>
          <colgroup><col className="c-date" />{hasTests && <col className="c-test" />}{h.cols.map((_, i) => <col key={i} />)}</colgroup>
          <thead><tr>
            <th>날짜</th>{hasTests && <th className="c">단어시험</th>}
            {h.cols.map((c) => <th key={c.title}>{c.title}{c.time && <small>{c.time}</small>}{c.room && <span className="rm">{roomLabel(c.room)}</span>}</th>)}
          </tr></thead>
          <tbody>
            {h.rows.length === 0 && <tr><td colSpan={span} className="empty">수업 없음</td></tr>}
            {h.rows.map((r) => r.kind === "off" ? (
              <tr key={r.date} className={`off${r.newWeek ? " wk" : ""}`}>
                <td className="dd"><DateCell date={r.date} /></td><td colSpan={span - 1}>{r.title}</td>
              </tr>
            ) : (
              <tr key={r.date} className={r.newWeek ? "wk" : ""}>
                <td><DateCell date={r.date} notes={r.notes} /></td>
                {hasTests && <td className="test">{r.test && r.test !== "none" ? <span className="v">{r.test.label && <small>{r.test.label}</small>}{r.test.range}</span> : <span className="none">없음</span>}</td>}
                {r.cells.map((cell, i) => <td key={i}>{cell.map((l) => <Lesson key={l.id} l={l} showRoom={h.roomsInCells && !h.cols[i]?.room} />)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="page">
        {head(" 숙제")}
        <table className="list">
          <colgroup><col style={{ width: "20mm" }} /><col style={{ width: h.homework.some((w) => w.label.length > 4) ? "34mm" : "19mm" }} /><col style={{ width: "24mm" }} /><col /><col style={{ width: "12mm" }} /></colgroup>
          <thead><tr><th>마감</th><th>과목</th><th>선생님</th><th>숙제</th><th className="c">완료</th></tr></thead>
          <tbody>
            {h.homework.length === 0 && <tr><td colSpan={5} className="empty">숙제 없음</td></tr>}
            {h.homework.map((w, i) => {
              const first = i === 0 || h.homework[i - 1].due !== w.due;
              return (
                <tr key={i} className={first ? "g1" : ""}>
                  <td>{first && <DateCell date={w.due} />}</td>
                  <td><div className={`ck ${subjCls(w.subj)}`}><span className="s">{w.label}</span></div></td>
                  <td>{w.teacher && <span className={`t ${tCls(w.teacherIdx)}`}>{w.teacher}</span>}</td>
                  <td className="w">{w.text}<span className="from">{shortDate(w.from)}({dowLabel(w.from)}) 수업</span></td>
                  <td className="bx"><i /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
