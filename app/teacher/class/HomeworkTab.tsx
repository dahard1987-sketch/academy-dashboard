"use client";
import { useMemo, useState } from "react";
import clsx from "clsx";
import { Badge, Input, Select } from "@/components/ui";
import { Skeleton } from "@/components/common";
import { supabase } from "@/lib/supabase";
import { DAYS_OF, OnehourCheck, ReadingLog, addDays, iso, mdLabel, startOfWeek, today, useQuery, weekdayOf } from "@/lib/data";
import type { TabProps } from "./types";

const PARTS = [["word", "단어"], ["sentence", "문장"], ["speaking", "말하기"]] as const;

export function HomeworkTab(props: TabProps) {
  return (
    <div className="grid gap-0 xl:grid-cols-2 xl:divide-x">
      <OneHour {...props} />
      <Reading {...props} />
    </div>
  );
}

function OneHour({ cls, students }: TabProps) {
  const t = today();
  const dates = useMemo(() => {
    const out: string[] = [];
    for (let i = -28; i <= 0; i++) { const d = addDays(t, i); if (DAYS_OF[cls.days].includes(weekdayOf(d))) out.push(d); }
    return out;
  }, [cls.days, t]);
  const [date, setDate] = useState(dates[dates.length - 1]);
  const month = date.slice(0, 7);
  const monthEnd = iso(new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0));
  const checks = useQuery<OnehourCheck[]>(() => supabase.from("onehour_checks").select("*").eq("class_id", cls.id)
    .gte("date", `${month}-01`).lte("date", monthEnd).returns<OnehourCheck[]>(), [cls.id, month]);

  const get = (sid: string) => (checks.data ?? []).find((c) => c.student_id === sid && c.date === date);
  const rate = (sid: string) => {
    const mine = (checks.data ?? []).filter((c) => c.student_id === sid);
    if (!mine.length) return null;
    const o = mine.reduce((a, c) => a + Number(c.word) + Number(c.sentence) + Number(c.speaking), 0);
    return Math.round((o / (mine.length * 3)) * 100);
  };
  // 누른 칸 하나만 보낸다 — 연달아 눌러도 다른 칸을 덮어쓰지 않게
  const toggle = async (sid: string, part: (typeof PARTS)[number][0]) => {
    const value = !get(sid)?.[part];
    checks.setData((d) => {
      const cur = (d ?? []).find((c) => c.student_id === sid && c.date === date) ?? { class_id: cls.id, date, student_id: sid, word: false, sentence: false, speaking: false };
      return [...(d ?? []).filter((c) => c !== cur), { ...cur, [part]: value }];
    });
    await supabase.from("onehour_checks").upsert({ class_id: cls.id, date, student_id: sid, [part]: value, updated_at: new Date().toISOString() });
  };

  return (
    <section>
      <header className="flex flex-wrap items-center gap-2 border-b px-4 py-2 sm:px-6">
        <h2 className="text-sm text-foreground">원아워</h2>
        <Select aria-label="날짜" value={date} onChange={(e) => setDate(e.target.value)} className="h-[26px] w-40 text-xs">
          {[...dates].reverse().map((d) => <option key={d} value={d}>{mdLabel(d)}{d === t ? " · 오늘" : ""}</option>)}
        </Select>
        {weekdayOf(t) === 5 && <Badge tone="brand">금요일 확인일</Badge>}
      </header>
      {checks.loading ? <div className="p-6"><Skeleton /></div> : (
        <table className="w-full text-sm">
          <thead><tr className="text-left text-xs text-foreground-lighter"><th className="h-9 border-b px-4 font-normal sm:px-6">학생</th>
            {PARTS.map(([, l]) => <th key={l} className="h-9 border-b px-2 text-center font-normal">{l}</th>)}
            <th className="h-9 border-b px-4 text-right font-normal sm:px-6">{Number(month.slice(5))}월 완료율</th></tr></thead>
          <tbody>
            {students.map((s) => {
              const c = get(s.id); const r = rate(s.id);
              return (
                <tr key={s.id} className="hover:bg-surface-75">
                  <td className="border-b px-4 py-2 text-foreground sm:px-6">{s.name_ko}</td>
                  {PARTS.map(([k, l]) => (
                    <td key={k} className="border-b px-2 py-1.5 text-center">
                      <button onClick={() => toggle(s.id, k)} aria-label={`${s.name_ko} ${l}`} aria-pressed={!!c?.[k]}
                        className={clsx("h-7 w-9 rounded-md border text-sm", c?.[k] ? "border-success-500 bg-success/15 text-success-600" : "border-border-strong text-foreground-muted")}>
                        {c?.[k] ? "O" : "X"}
                      </button>
                    </td>
                  ))}
                  <td className="tabular border-b px-4 py-2 text-right text-foreground-light sm:px-6">{r == null ? "-" : `${r}%`}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}

function Reading({ cls, students, me }: TabProps) {
  const t = today();
  const weekStart = startOfWeek(t);
  const logs = useQuery<ReadingLog[]>(() => supabase.from("reading_logs").select("*").in("student_id", students.map((s) => s.id))
    .order("recorded_on").order("created_at").returns<ReadingLog[]>(), [students]);
  const [saving, setSaving] = useState<string>();

  const latest = (sid: string, before?: string) => {
    const l = (logs.data ?? []).filter((x) => x.student_id === sid && (!before || x.recorded_on < before));
    return l[l.length - 1];
  };
  const save = async (sid: string, v: string) => {
    const n = Number(v);
    if (v === "" || Number.isNaN(n) || n < 0 || n === latest(sid)?.books_total) return;
    setSaving(sid);
    await supabase.from("reading_logs").insert({ student_id: sid, books_total: n, recorded_on: t, recorded_by: me.user_id });
    await logs.reload(); setSaving(undefined);
  };

  return (
    <section>
      <header className="flex flex-wrap items-center gap-2 border-b px-4 py-2 sm:px-6">
        <h2 className="text-sm text-foreground">독서</h2>
        <Badge>{cls.reading_platform ?? "플랫폼 없음"}</Badge>
        <span className="text-xs text-foreground-lighter">누적 권수 입력 · 기록은 날짜별로 쌓임</span>
      </header>
      {logs.loading ? <div className="p-6"><Skeleton /></div> : (
        <table className="w-full text-sm">
          <thead><tr className="text-left text-xs text-foreground-lighter">
            <th className="h-9 border-b px-4 font-normal sm:px-6">학생</th><th className="h-9 border-b px-2 text-right font-normal">누적</th>
            <th className="h-9 border-b px-2 text-right font-normal">이번 주</th><th className="h-9 border-b px-2 font-normal">마지막 갱신</th>
            <th className="h-9 border-b px-4 font-normal sm:px-6">새 누적</th></tr></thead>
          <tbody>
            {students.map((s) => {
              const cur = latest(s.id); const prev = latest(s.id, weekStart);
              const delta = cur ? cur.books_total - (prev?.books_total ?? 0) : null;
              const stale = weekdayOf(t) === 5 && cur?.recorded_on !== t;
              return (
                <tr key={s.id} className="hover:bg-surface-75">
                  <td className="border-b px-4 py-2 text-foreground sm:px-6">{s.name_ko}</td>
                  <td className="tabular border-b px-2 py-2 text-right text-foreground">{cur?.books_total ?? "-"}</td>
                  <td className="tabular border-b px-2 py-2 text-right text-foreground-light">{delta == null ? "-" : `+${delta}`}</td>
                  <td className="tabular border-b px-2 py-2 text-xs">{cur ? <span className={stale ? "text-warning-600" : "text-foreground-lighter"}>{mdLabel(cur.recorded_on)}</span> : <span className="text-foreground-muted">없음</span>}</td>
                  <td className="border-b px-4 py-1.5 sm:px-6">
                    <Input aria-label={`${s.name_ko} 누적 권수`} type="number" inputMode="numeric" min={0} disabled={saving === s.id}
                      key={`${s.id}-${cur?.id}`} defaultValue="" placeholder={cur ? String(cur.books_total) : "0"}
                      onBlur={(e) => save(s.id, e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
                      className="h-[26px] w-20 text-right text-xs" />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}
