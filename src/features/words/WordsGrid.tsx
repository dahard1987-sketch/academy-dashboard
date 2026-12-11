"use client";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Plus } from "lucide-react";
import { mdLabel, today } from "@core";
import { RETEST_LABEL, passScore, type WordResult, type WordTest } from "@/lib/data";
import { useWords } from "./api";
import { TestPanel } from "./TestPanel";

const BOX = "rounded border border-border-control bg-control text-foreground outline-none focus:border-foreground-muted";
type Student = { id: string; name_ko: string; name_en: string | null };

/** 반의 모든 단어시험을 학생 × 시험 표 한 장에서 입력 */
export function WordsGrid({ classId, students }: { classId: string; students: Student[] }) {
  const w = useWords(classId);
  const [edit, setEdit] = useState<WordTest | "new">();
  const scroller = useRef<HTMLDivElement>(null);
  const tests = w.data?.tests ?? [];
  const t = today();
  useEffect(() => { // 오늘에 가까운 시험이 보이게
    const el = scroller.current; if (!el || !tests.length) return;
    const i = Math.max(0, tests.findIndex((x) => x.date > t) - 1);
    el.scrollLeft = Math.max(0, i * 96 - el.clientWidth / 2);
  }, [tests.length, t]); // eslint-disable-line react-hooks/exhaustive-deps

  if (w.isPending) return <div className="space-y-2 p-6">{[0, 1, 2, 3].map((i) => <div key={i} className="h-6 animate-pulse rounded bg-surface-200" />)}</div>;
  const res = (tid: number, sid: string) => w.data?.results.find((r) => r.test_id === tid && r.student_id === sid);

  return (
    <div ref={scroller} className="overflow-x-auto">
      <table className="border-separate border-spacing-0 text-sm">
        <thead>
          <tr className="text-xs text-foreground-lighter">
            <th className="sticky left-0 z-[2] min-w-[148px] border-b bg-background px-4 text-left font-normal">학생</th>
            {tests.map((x) => (
              <th key={x.id} className={clsx("w-24 min-w-24 border-b border-l px-1.5 py-1.5 text-left align-top font-normal", x.date === t && "bg-brand-200")}>
                <button onClick={() => setEdit(x)} className="block w-full rounded px-1 text-left hover:bg-surface-300">
                  <span className={clsx("tabular block text-xs", x.date === t ? "text-brand-600" : "text-foreground")}>{mdLabel(x.date)}</span>
                  <span className="block truncate text-[11px]" title={x.range ?? ""}>{x.range ?? "—"}</span>
                  <span className="tabular block text-[11px] text-foreground-muted">{x.max_score != null ? `${x.max_score}점 · ${passScore(x)}↑` : "만점 —"}</span>
                </button>
              </th>
            ))}
            <th className="border-b border-l px-2 align-middle">
              <button onClick={() => setEdit("new")} aria-label="시험 추가" className="rounded p-1 hover:bg-surface-300 hover:text-foreground"><Plus size={16} /></button>
            </th>
          </tr>
        </thead>
        <tbody>
          {students.map((s) => (
            <tr key={s.id} className="group">
              <td className="sticky left-0 z-[1] border-b bg-background px-4 py-1.5 text-foreground group-hover:bg-surface-75">
                {s.name_ko}{s.name_en && <span className="ml-1 text-xs text-foreground-lighter">{s.name_en}</span>}
              </td>
              {tests.map((x) => <Cell key={x.id} test={x} r={res(x.id, s.id)} name={s.name_ko} save={(p) => w.saveResult(x.id, s.id, p)} />)}
              <td className="border-b border-l" />
            </tr>
          ))}
          <tr className="text-[11px] text-foreground-lighter">
            <td className="sticky left-0 z-[1] bg-background px-4 py-2">입력 · 재시험</td>
            {tests.map((x) => {
              const rs = (w.data?.results ?? []).filter((r) => r.test_id === x.id && r.score != null);
              const cut = passScore(x);
              return <td key={x.id} className="tabular border-l px-2.5 py-2">{rs.length}/{students.length} · {cut == null ? "—" : rs.filter((r) => (r.score as number) < cut).length}</td>;
            })}
            <td className="border-l" />
          </tr>
        </tbody>
      </table>
      {tests.length === 0 && <p className="px-4 py-8 text-center text-sm text-foreground-lighter">시험 없음</p>}
      <TestPanel test={edit} onClose={() => setEdit(undefined)} w={w} />
    </div>
  );
}

function Cell({ test, r, name, save }: { test: WordTest; r?: WordResult; name: string; save: (p: Partial<WordResult>) => void }) {
  const cut = passScore(test);
  const failed = r?.score != null && cut != null && r.score < cut;
  return (
    <td className={clsx("border-b border-l px-1.5 py-1 align-top", failed && "bg-warning-200/60")}>
      <input aria-label={`${name} ${test.date} 점수`} type="number" inputMode="decimal" key={`${r?.score}`} defaultValue={r?.score ?? ""}
        onBlur={(e) => {
          const v = e.target.value === "" ? null : Number(e.target.value);
          if (v !== (r?.score ?? null)) save({ score: v, ...(v != null && cut != null && v >= cut ? { retest_result: null, retest_score: null } : {}) });
        }}
        onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
        className={clsx(BOX, "h-6 w-full px-1.5 text-right text-xs", failed && "text-warning-600")} />
      {failed && (
        <div className="mt-1 flex gap-1">
          <select aria-label={`${name} 재시험`} value={r?.retest_result ?? ""} className={clsx(BOX, "h-[22px] min-w-0 flex-1 px-0.5 text-[11px]")}
            onChange={(e) => save({ retest_result: (e.target.value || null) as WordResult["retest_result"], retest_score: e.target.value === "pass" ? r?.retest_score ?? null : null })}>
            <option value="">재시험</option>
            {(Object.keys(RETEST_LABEL) as (keyof typeof RETEST_LABEL)[]).map((k) => <option key={k} value={k}>{RETEST_LABEL[k]}</option>)}
          </select>
          {r?.retest_result === "pass" && (
            <input aria-label={`${name} 재시험 점수`} type="number" key={`rt${r.retest_score}`} defaultValue={r.retest_score ?? ""}
              onBlur={(e) => save({ retest_score: e.target.value === "" ? null : Number(e.target.value) })} className={clsx(BOX, "h-[22px] w-9 px-1 text-right text-[11px]")} />
          )}
        </div>
      )}
    </td>
  );
}
