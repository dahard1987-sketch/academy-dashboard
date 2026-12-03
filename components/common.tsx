"use client";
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

