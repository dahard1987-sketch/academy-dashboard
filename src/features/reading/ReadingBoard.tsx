"use client";
import { useEffect, useRef } from "react";
import { mdLabel, today, useFormDraft, weekdayOf, type InsertResult, type Sent } from "@core";
import { StudentLink } from "@entities/student";
import { LoadError, SaveFailed } from "@ui";
import { Skeleton } from "@/components/common";
import { Badge, Input } from "@/components/ui";
import type { ReadingLog } from "@/lib/data";
import { readingStat, useReadingLogs } from "./api";

type Student = { id: string; name_ko: string };

/** 반 독서. focus면 링크로 들어온 것이라 이 자리로 스크롤한다 */
export function ReadingBoard({ students, platform, me, focus }: { students: Student[]; platform: string | null; me: string; focus?: boolean }) {
  const x = useReadingLogs(students.map((s) => s.id), me);
  const box = useRef<HTMLElement>(null);
  const ready = !x.isPending;
  useEffect(() => { if (focus && ready) box.current?.scrollIntoView({ block: "start" }); }, [focus, ready]);
  return (
    <section ref={box}>
      <header className="flex flex-wrap items-center gap-2 border-b px-4 py-2 sm:px-6">
        <h2 className="text-sm text-foreground">독서</h2>
        <Badge>{platform ?? "플랫폼 없음"}</Badge>
      </header>
      {!students.length ? <p className="px-6 py-8 text-center text-sm text-foreground-lighter">학생 없음</p>
        : x.isPending ? <div className="p-6"><Skeleton /></div> : !x.data ? <LoadError onRetry={() => void x.refetch()} /> : (
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-foreground-lighter">
              <th className="h-9 border-b px-4 font-normal sm:px-6">학생</th><th className="h-9 border-b px-2 text-right font-normal">누적</th>
              <th className="h-9 border-b px-2 text-right font-normal">이번 주</th><th className="h-9 border-b px-2 font-normal">마지막 기록</th>
              <th className="h-9 border-b px-4 font-normal sm:px-6">새 누적</th>
            </tr></thead>
            <tbody>{students.map((s) => <Row key={s.id} s={s} logs={x.data.filter((l) => l.student_id === s.id)} add={x.add} />)}</tbody>
          </table>
        )}
    </section>
  );
}

function Row({ s, logs, add }: { s: Student; logs: ReadingLog[]; add: (id: string, n: number, date: string, sent?: Sent) => Promise<InsertResult> }) {
  const t = today();
  const { last, up } = readingStat(logs, t);
  // date는 입력한 날. 자정을 넘겨 다시 시도해도 바뀌지 않는다
  const d = useFormDraft(`reading|${s.id}`, { value: "", date: "" }, (f, sent) => add(s.id, Number(f.value), f.date, sent));
  const v = d.form.value, n = Number(v);
  const wrong = v !== "" && !(Number.isInteger(n) && n >= 0);
  const blur = () => {
    if (d.saving || wrong) return;
    // 오늘 이미 같은 권수로 기록했거나 비웠으면 저장할 것이 없다. 응답을 못 받은 저장이 있으면 다시 보내 확인한다
    if (!d.error && (v === "" || (last?.books_total === n && last.recorded_on === d.form.date))) return d.held ? d.drop() : undefined;
    if (v !== "") void d.submit();
  };
  return (
    <tr className="hover:bg-surface-75">
      <td className="border-b px-4 py-2 text-foreground sm:px-6"><StudentLink s={s} /></td>
      <td className="tabular border-b px-2 py-2 text-right text-foreground">{last?.books_total ?? "-"}</td>
      <td className="tabular border-b px-2 py-2 text-right text-foreground-light">{up == null ? "-" : up < 0 ? up : `+${up}`}</td>
      <td className="tabular border-b px-2 py-2 text-xs">{!last ? <span className="text-foreground-muted">없음</span>
        : <span className={weekdayOf(t) === 5 && last.recorded_on !== t ? "text-warning-600" : "text-foreground-lighter"}>{mdLabel(last.recorded_on)}</span>}</td>
      <td className="border-b px-4 py-1.5 sm:px-6">
        <span className="block w-20">
          <Input aria-label={`${s.name_ko} 누적 권수`} type="number" inputMode="numeric" min={0} step={1} disabled={d.saving} invalid={wrong || !!d.error} value={v} placeholder={String(last?.books_total ?? 0)}
            onChange={(e) => d.set({ value: e.target.value, date: today() })} onBlur={blur} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} className="h-[26px] text-right text-xs" />
          {d.error && <SaveFailed error={d.error} onRetry={() => { if (v !== "" && !wrong) void d.submit(); }} label={`${s.name_ko} 독서`} />}
        </span>
      </td>
    </tr>
  );
}
