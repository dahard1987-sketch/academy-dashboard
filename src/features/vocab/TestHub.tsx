"use client";
import { useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { useQuery } from "@tanstack/react-query";
import { GraduationCap, Printer } from "lucide-react";
import { addDays, mdLabel, supabase, to, today, useProfile } from "@core";
import { Badge, Chip, EmptyState, Table } from "@/components/ui";
import { LoadError } from "@ui";
import { ClassLink } from "@entities/class";

export type Upcoming = {
  test_id: number; class_id: string; class_name: string; date: string; range: string | null; mine: boolean;
  book_id: number | null; book_title: string | null; day_from: number | null; day_to: number | null; days: number; cards: number;
  students: number; started: number; done: number; known: number; sheets: number;
};
const PAST = 7, AHEAD = 28;
const useUpcoming = () => useQuery({
  queryKey: ["vocab", "upcoming", today()],
  queryFn: async () => {
    const { data, error } = await supabase.rpc("vocab_upcoming" as never, { p_from: addDays(today(), -PAST), p_to: addDays(today(), AHEAD) } as never);
    if (error) throw new Error(error.message);
    return (data ?? []) as Upcoming[];
  },
});
const dd = (n: number) => String(n).padStart(2, "0");
const dayText = (u: Upcoming) => (u.day_from == null ? "" : u.day_from === u.day_to ? `Day ${dd(u.day_from)}` : `Day ${dd(u.day_from)}-${dd(u.day_to!)}`);
const dLeft = (date: string) => Math.round((Date.parse(date) - Date.parse(today())) / 864e5);

/** 단어장 첫 화면: 앞뒤 기간의 반 단어시험. 범위, 학생 학습 진도, 시험지 */
export function TestHub() {
  const q = useUpcoming();
  const profile = useProfile();
  const rows = q.data ?? [];
  const hasMine = rows.some((r) => r.mine);
  const [only, setOnly] = useState<boolean>();
  const mineOnly = (only ?? (profile?.role === "teacher" && hasMine)) && hasMine;
  const shown = rows.filter((r) => !mineOnly || r.mine);
  if (q.isError) return <LoadError onRetry={() => void q.refetch()} />;
  if (!q.data) return <div className="h-40 animate-pulse rounded-xl bg-surface-200" />;
  return (
    <div className="flex flex-col gap-3">
      {hasMine && (
        <div className="flex gap-2">
          <Chip selected={mineOnly} onClick={() => setOnly(true)}>내 반</Chip>
          <Chip selected={!mineOnly} onClick={() => setOnly(false)}>전체</Chip>
        </div>
      )}
      {!shown.length ? <EmptyState title="단어시험 없음" /> : <div className="rounded-md border bg-surface-100">
        <Table>
          <thead>
            <tr><th className="w-36">날짜</th><th>반</th><th>범위</th><th className="w-64">학습</th><th className="w-20 text-right">시험지</th></tr>
          </thead>
          <tbody>
            {shown.map((u) => <Row key={u.test_id} u={u} />)}
          </tbody>
        </Table>
      </div>}
    </div>
  );
}

function Row({ u }: { u: Upcoming }) {
  const d = dLeft(u.date);
  const total = u.cards * u.students;
  return (
    <tr className={clsx(d < 0 && "text-foreground-lighter")}>
      <td className="tabular whitespace-nowrap">
        <Link href={to.class(u.class_id, { tab: "words", test: u.test_id })} prefetch={false} className="hover:underline">{mdLabel(u.date)}</Link>
        {d >= 0 && d <= 7 && <Badge tone={d <= 2 ? "warning" : "default"} className="ml-2">{d === 0 ? "오늘" : `D-${d}`}</Badge>}
      </td>
      <td><ClassLink c={{ id: u.class_id, name: u.class_name }} /></td>
      <td>
        {u.days ? (
          <Link href={to.wordbook({ tab: "cards", book: u.book_id ?? undefined, day: u.day_from ?? undefined })} prefetch={false} className="flex items-baseline gap-2 underline-offset-2 hover:underline">
            <span className="tabular whitespace-nowrap font-medium text-foreground">{dayText(u)}</span>
            <span className="truncate text-xs text-foreground-lighter">{u.book_title}</span>
          </Link>
        ) : (
          <Link href={to.class(u.class_id, { tab: "words", test: u.test_id })} prefetch={false}><Badge tone="warning">범위 없음</Badge></Link>
        )}
      </td>
      <td>
        {total > 0 && (
          <span className="flex items-center gap-3">
            <span className="flex h-1.5 flex-1 overflow-hidden rounded-full bg-surface-300" >
              <span className="bg-success" style={{ width: `${(u.known / total) * 100}%` }} />
            </span>
            <span className="tabular w-10 text-right text-xs font-medium text-foreground">{Math.round((u.known / total) * 100)}%</span>
            <span className="tabular w-14 text-right text-xs text-foreground-lighter">{u.started}/{u.students}명</span>
          </span>
        )}
      </td>
      <td className="whitespace-nowrap text-right">
        {total > 0 && (
          <Link href={to.vocab(u.test_id)} aria-label="학생 화면으로 학습" prefetch={false}
            className="inline-flex h-7 items-center rounded-md px-2 text-foreground-light hover:bg-surface-200 hover:text-foreground">
            <GraduationCap size={14} />
          </Link>
        )}
        <Link href={to.wordSheet(u.test_id)} aria-label="시험지" prefetch={false}
          className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs text-foreground-light hover:bg-surface-200 hover:text-foreground">
          <Printer size={14} />{u.sheets > 0 && <span className="tabular">{u.sheets}</span>}
        </Link>
      </td>
    </tr>
  );
}
