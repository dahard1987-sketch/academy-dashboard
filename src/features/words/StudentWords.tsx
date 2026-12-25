"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { currentTermId, mdLabel, to } from "@core";
import { LoadError } from "@ui";
import { Skeleton } from "@/components/common";
import { Badge, Table } from "@/components/ui";
import { passScore } from "@/lib/data";
import { fetchStudentWords } from "./api";
import { LABEL, wordState, type WordState } from "./Status";

const BADGE: Record<Exclude<WordState, null>, "success" | "warning" | "destructive" | "default"> = {
  pass: "success", repass: "success", retest: "warning", refail: "destructive", unable: "destructive", leniency: "default", ticket: "default",
};

/** 학생 한 명의 단어시험. staff면 날짜를 눌러 반의 그 시험으로 간다 */
export function StudentWords({ studentId, staff, since, limit }: { studentId: string; staff?: boolean; since?: string; limit?: number }) {
  const q = useQuery({ queryKey: ["student", studentId, "words", currentTermId()], queryFn: () => fetchStudentWords(studentId) });
  if (q.isPending) return <div className="p-5"><Skeleton /></div>;
  if (!q.data) return <LoadError onRetry={() => void q.refetch()} />;
  const rows = q.data.filter((x) => !since || x.test.date >= since).slice(0, limit);
  if (!rows.length) return <p className="px-5 py-6 text-center text-sm text-foreground-lighter">시험 없음</p>;
  return (
    <Table className="max-sm:[&_td]:!px-2.5 max-sm:[&_th]:!px-2.5">
      <thead><tr><th>날짜</th><th>범위</th><th className="!text-right">점수</th><th>결과</th></tr></thead>
      <tbody>
        {rows.map(({ test, r }) => {
          const st = wordState(r, passScore(test));
          return (
            <tr key={test.id}>
              <td className="tabular whitespace-nowrap text-foreground-light">
                {staff ? <Link prefetch={false} href={to.class(test.class_id, { tab: "words", test: test.id })} className="text-foreground underline-offset-2 hover:underline">{mdLabel(test.date)}</Link> : mdLabel(test.date)}
              </td>
              <td className="max-w-[260px] truncate text-foreground-light">{test.range}</td>
              <td className="tabular whitespace-nowrap text-right text-foreground">{r?.score ?? "-"}{test.max_score != null && r?.score != null ? ` / ${test.max_score}` : ""}</td>
              {/* 봐줌은 선생님끼리 쓰는 구분이라 학생과 학부모에게는 통과로 보인다 */}
              <td>{!st ? <span className="text-xs text-foreground-muted">-</span> : !staff && st === "leniency" ? <Badge tone="success">{LABEL.pass}</Badge>
                : <Badge tone={BADGE[st]}>{LABEL[st]}{r?.retest_score != null && st === "repass" ? ` ${r.retest_score}` : ""}</Badge>}</td>
            </tr>
          );
        })}
      </tbody>
    </Table>
  );
}
