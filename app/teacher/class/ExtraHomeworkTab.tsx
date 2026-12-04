"use client";
import { useMemo, useState } from "react";
import clsx from "clsx";
import { Plus, Trash2 } from "lucide-react";
import { Badge, Button, Chip, Field, Input, Select } from "@/components/ui";
import { Skeleton } from "@/components/common";
import { supabase } from "@/lib/supabase";
import { CalEvent, DAYS_OF, DAY_LABEL, SLOT_SELECT, Slot, WordTest, addDays, mdLabel, today, useQuery, weekdayOf } from "@/lib/data";
import type { TabProps } from "./types";

export type HwRule = {
  id: number; class_id: string; title: string;
  kind: "weekday" | "course" | "word_test" | "every_lesson" | "dates";
  weekdays: number[] | null; course: string | null; dates: string[] | null;
  start_date: string; end_date: string | null;
};
type HwCheck = { rule_id: number; date: string; student_id: string; done: boolean };

const KIND_LABEL: Record<HwRule["kind"], string> = {
  weekday: "요일마다", course: "과목 수업일마다", word_test: "단어시험일마다", every_lesson: "매 수업마다", dates: "날짜 직접 고르기",
};

/** 규칙이 걸리는 날짜 — 휴일은 뺀다 */
function occurrences(rule: HwRule, from: string, to: string, ctx: { classDays: number[]; slots: Slot[]; tests: WordTest[]; holidays: CalEvent[] }) {
  const lo = rule.start_date > from ? rule.start_date : from;
  const hi = rule.end_date && rule.end_date < to ? rule.end_date : to;
  const holiday = (d: string) => ctx.holidays.some((e) => e.start_date <= d && d <= e.end_date);
  if (rule.kind === "word_test") return ctx.tests.map((t) => t.date).filter((d) => d >= lo && d <= hi);
  if (rule.kind === "dates") return (rule.dates ?? []).filter((d) => d >= lo && d <= hi).sort();
  let days: number[];
  if (rule.kind === "weekday") days = rule.weekdays ?? [];
  else if (rule.kind === "course") {
    const q = (rule.course ?? "").trim().toLowerCase();
    days = [...new Set(ctx.slots.filter((s) => (s.courses?.name ?? "").toLowerCase().includes(q)).map((s) => s.weekday))];
  } else days = ctx.classDays;
  const out: string[] = [];
  for (let d = lo; d <= hi; d = addDays(d, 1)) if (days.includes(weekdayOf(d)) && !holiday(d)) out.push(d);
  return out;
}

const describe = (r: HwRule) =>
  r.kind === "weekday" ? `매주 ${(r.weekdays ?? []).map((w) => DAY_LABEL[w]).join("·")}`
  : r.kind === "course" ? `${r.course} 수업일마다`
  : r.kind === "dates" ? (r.dates ?? []).map(mdLabel).join(", ")
  : KIND_LABEL[r.kind];

export function ExtraHomeworkTab({ cls, students }: TabProps) {
  const t = today();
  const from = addDays(t, -28), to = addDays(t, 14);
  const rules = useQuery<HwRule[]>(() => supabase.from("class_homework_rules").select("*").eq("class_id", cls.id).order("created_at").returns<HwRule[]>(), [cls.id]);
  const slots = useQuery<Slot[]>(() => supabase.from("timetable_slots").select(SLOT_SELECT).eq("class_id", cls.id).returns<Slot[]>(), [cls.id]);
  const tests = useQuery<WordTest[]>(() => supabase.from("word_tests").select("*").eq("class_id", cls.id).gte("date", from).lte("date", to).returns<WordTest[]>(), [cls.id, from]);
  const holidays = useQuery<CalEvent[]>(() => supabase.from("calendar_events").select("*").eq("kind", "holiday").lte("start_date", to).gte("end_date", from).returns<CalEvent[]>(), [from]);
  const checks = useQuery<HwCheck[]>(() => supabase.from("class_homework_checks").select("rule_id,date,student_id,done")
    .in("rule_id", (rules.data ?? []).map((r) => r.id)).gte("date", from).lte("date", to).returns<HwCheck[]>(), [rules.data, from]);
  const [adding, setAdding] = useState(false);

  const ctx = { classDays: DAYS_OF[cls.days], slots: slots.data ?? [], tests: tests.data ?? [], holidays: holidays.data ?? [] };
  const byDate = useMemo(() => {
    const m = new Map<string, HwRule[]>();
    for (const r of rules.data ?? []) for (const d of occurrences(r, from, to, ctx)) m.set(d, [...(m.get(d) ?? []), r]);
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rules.data, slots.data, tests.data, holidays.data, from, to]);
  const dates = [...byDate.keys()].sort();
  const defaultDate = [...dates].reverse().find((d) => d <= t) ?? dates[0];
  const [picked, setPicked] = useState<string>();
  const date = picked && byDate.has(picked) ? picked : defaultDate;
  const due = date ? byDate.get(date) ?? [] : [];

  const get = (rid: number, sid: string) => (checks.data ?? []).find((c) => c.rule_id === rid && c.student_id === sid && c.date === date);
  const toggle = async (rid: number, sid: string) => {
    if (!date) return;
    const done = !get(rid, sid)?.done;
    checks.setData((d) => [...(d ?? []).filter((c) => !(c.rule_id === rid && c.student_id === sid && c.date === date)), { rule_id: rid, date, student_id: sid, done }]);
    await supabase.from("class_homework_checks").upsert({ rule_id: rid, date, student_id: sid, done, recorded_at: new Date().toISOString() });
  };
  const remove = async (r: HwRule) => {
    if (!confirm(`'${r.title}' 숙제를 지울까요? 체크 기록도 함께 지워집니다.`)) return;
    await supabase.from("class_homework_rules").delete().eq("id", r.id);
    rules.reload();
  };

  if (rules.loading) return <div className="p-6"><Skeleton rows={5} /></div>;
  return (
    <div className="grid gap-0 xl:grid-cols-[360px_minmax(0,1fr)] xl:divide-x">
      <section>
        <header className="flex items-center justify-between border-b px-4 py-2 sm:px-6">
          <h2 className="text-sm text-foreground">반 숙제 규칙</h2>
          <Button onClick={() => setAdding((a) => !a)}><Plus />추가</Button>
        </header>
        {adding && <RuleForm classId={cls.id} slots={slots.data ?? []} onDone={() => { setAdding(false); rules.reload(); }} />}
        <ul className="divide-y">
          {(rules.data ?? []).map((r) => (
            <li key={r.id} className="flex items-start gap-3 px-4 py-3 sm:px-6">
              <div className="min-w-0 flex-1">
                <p className="text-sm text-foreground">{r.title}</p>
                <p className="mt-0.5 text-xs text-foreground-lighter">{describe(r)} · {mdLabel(r.start_date)}부터{r.end_date ? ` ${mdLabel(r.end_date)}까지` : ""}</p>
              </div>
              <button onClick={() => remove(r)} aria-label={`${r.title} 삭제`} className="text-foreground-muted hover:text-destructive-600"><Trash2 size={14} /></button>
            </li>
          ))}
          {(rules.data ?? []).length === 0 && !adding && <li className="px-6 py-8 text-center text-sm text-foreground-lighter">등록된 반 숙제 없음</li>}
        </ul>
      </section>

      <section>
        <header className="flex flex-wrap items-center gap-2 border-b px-4 py-2 sm:px-6">
          <h2 className="text-sm text-foreground">체크</h2>
          {dates.length > 0 && (
            <Select aria-label="날짜" value={date} onChange={(e) => setPicked(e.target.value)} className="h-[26px] w-40 text-xs">
              {[...dates].reverse().map((d) => <option key={d} value={d}>{mdLabel(d)}{d === t ? " · 오늘" : ""}</option>)}
            </Select>
          )}
        </header>
        {!date || due.length === 0 ? <p className="px-6 py-8 text-center text-sm text-foreground-lighter">체크할 반 숙제 없음</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-foreground-lighter">
                <th className="h-9 border-b px-4 font-normal sm:px-6">학생</th>
                {due.map((r) => <th key={r.id} className="h-9 border-b px-2 text-center font-normal">{r.title}</th>)}
              </tr></thead>
              <tbody>
                {students.map((s) => (
                  <tr key={s.id} className="hover:bg-surface-75">
                    <td className="border-b px-4 py-2 text-foreground sm:px-6">{s.name_ko}</td>
                    {due.map((r) => {
                      const c = get(r.id, s.id);
                      return (
                        <td key={r.id} className="border-b px-2 py-1.5 text-center">
                          <button onClick={() => toggle(r.id, s.id)} aria-label={`${s.name_ko} ${r.title}`} aria-pressed={!!c?.done}
                            className={clsx("h-7 w-9 rounded-md border text-sm", c == null ? "border-border-strong text-foreground-muted" : c.done ? "border-success-500 bg-success/15 text-success-600" : "border-destructive-500 bg-destructive/10 text-destructive-600")}>
                            {c == null ? "-" : c.done ? "O" : "X"}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function RuleForm({ classId, slots, onDone }: { classId: string; slots: Slot[]; onDone: () => void }) {
  const courses = [...new Set(slots.map((s) => s.courses?.name).filter(Boolean) as string[])];
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<HwRule["kind"]>("weekday");
  const [weekdays, setWeekdays] = useState<number[]>([2]);
  const [course, setCourse] = useState(courses[0] ?? "");
  const [dates, setDates] = useState<string[]>([]);
  const [dateInput, setDateInput] = useState(today());
  const [start, setStart] = useState(today());
  const [end, setEnd] = useState("");
  const [saving, setSaving] = useState(false);
  const ok = title.trim() && (kind !== "weekday" || weekdays.length) && (kind !== "course" || course.trim()) && (kind !== "dates" || dates.length);

  const save = async () => {
    if (!ok) return;
    setSaving(true);
    await supabase.from("class_homework_rules").insert({
      class_id: classId, title: title.trim(), kind,
      weekdays: kind === "weekday" ? weekdays : null, course: kind === "course" ? course.trim() : null,
      dates: kind === "dates" ? dates : null, start_date: kind === "dates" ? dates[0] : start, end_date: kind === "dates" ? null : end || null,
    });
    setSaving(false);
    onDone();
  };

  return (
    <div className="space-y-3 border-b bg-surface-75 px-4 py-4 sm:px-6">
      <Field label="숙제"><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="예: 리딩 본문 3번 읽기" className="h-[30px] text-sm" /></Field>
      <div>
        <p className="mb-1.5 text-xs text-foreground-light">언제</p>
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(KIND_LABEL) as HwRule["kind"][]).map((k) => <Chip key={k} selected={kind === k} onClick={() => setKind(k)}>{KIND_LABEL[k]}</Chip>)}
        </div>
      </div>
      {kind === "weekday" && (
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5, 6].map((w) => (
            <Chip key={w} selected={weekdays.includes(w)} onClick={() => setWeekdays((x) => (x.includes(w) ? x.filter((y) => y !== w) : [...x, w].sort()))}>{DAY_LABEL[w]}</Chip>
          ))}
        </div>
      )}
      {kind === "course" && (
        <Field label="과목 (시간표의 수업 이름에 들어 있는 말)">
          <Input list="hw-courses" value={course} onChange={(e) => setCourse(e.target.value)} placeholder="예: Reading" className="h-[30px] text-sm" />
          <datalist id="hw-courses">{courses.map((c) => <option key={c} value={c} />)}</datalist>
        </Field>
      )}
      {kind === "dates" && (
        <div className="space-y-2">
          <div className="flex gap-2">
            <Input type="date" value={dateInput} onChange={(e) => setDateInput(e.target.value)} className="h-[30px] text-sm" />
            <Button onClick={() => dateInput && setDates((d) => [...new Set([...d, dateInput])].sort())}>날짜 넣기</Button>
          </div>
          <div className="flex flex-wrap gap-1">
            {dates.map((d) => <button key={d} onClick={() => setDates((x) => x.filter((y) => y !== d))}><Badge>{mdLabel(d)} ×</Badge></button>)}
          </div>
        </div>
      )}
      {kind !== "dates" && (
        <div className="flex gap-2">
          <Field label="시작"><Input type="date" value={start} onChange={(e) => setStart(e.target.value)} className="h-[30px] text-sm" /></Field>
          <Field label="끝 (비우면 계속)"><Input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className="h-[30px] text-sm" /></Field>
        </div>
      )}
      <div className="flex justify-end gap-2">
        <Button variant="primary" disabled={!ok} loading={saving} onClick={save}>저장</Button>
      </div>
    </div>
  );
}
