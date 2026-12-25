"use client";
import Link from "next/link";
import { mdLabel, to } from "@core";
import { Badge } from "@/components/ui";

export const EVENT_LABEL: Record<string, string> = {
  holiday: "휴강", session: "세션", exam: "시험", event: "행사", no_word_test: "단어시험 없음", staff: "교사 업무",
  meeting: "회의", consultation: "상담", lesson_no: "레슨 회차", weekly_focus: "주간 집중",
};
export function EventBadge({ kind }: { kind: string }) {
  const tone = kind === "holiday" ? "destructive" : kind === "exam" ? "warning" : kind === "event" || kind === "session" ? "brand" : "default";
  return <Badge tone={tone}>{EVENT_LABEL[kind] ?? kind}</Badge>;
}

export function Skeleton({ rows = 3 }: { rows?: number }) {
  return <div className="space-y-2">{Array.from({ length: rows }, (_, i) => <div key={i} className="h-4 animate-pulse rounded bg-surface-300" style={{ width: `${90 - i * 15}%` }} />)}</div>;
}


/** 홈의 일정 목록. 누르면 달력의 그 날짜로 */
export function EventRows({ events, max, loading }: { events: { id: number | string; start_date: string; end_date: string; title: string; kind: string }[]; max: number; loading: boolean }) {
  return (
    <ul className="divide-y">
      {events.slice(0, max).map((e) => (
        <li key={e.id}>
          <Link href={to.calendar(e.start_date)} prefetch={false} className="flex items-center gap-3 px-5 py-2.5 text-sm hover:bg-surface-200">
            <span className="tabular w-32 shrink-0 text-xs text-foreground-light">{mdLabel(e.start_date)}{e.end_date !== e.start_date ? ` ~ ${mdLabel(e.end_date)}` : ""}</span>
            <span className="min-w-0 flex-1 truncate text-foreground">{e.title}</span>
            <EventBadge kind={e.kind} />
          </Link>
        </li>
      ))}
      {!loading && events.length === 0 && <li className="px-5 py-6 text-center text-sm text-foreground-lighter">일정 없음</li>}
    </ul>
  );
}
