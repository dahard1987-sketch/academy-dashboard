"use client";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Plus } from "lucide-react";
import { mdLabel, today, passScore, type WordResult, type WordTest } from "@core";
import { StudentLink } from "@entities/student";
import { LoadError, SaveFailed } from "@ui";
import { StatusChip, wordState } from "./Status";
import { useClassProgress, ProgressReset, type Progress } from "@features/vocab";
import { useWords } from "./api";
import { TestPanel } from "./TestPanel";

/** 시험 칸 너비(w-30). 처음에 보일 자리 계산에도 쓴다 */
const COL = 120;
type Student = { id: string; name_ko: string; name_en: string | null };

/** 반의 모든 단어시험을 학생 × 시험 표 한 장에서 입력. focusTest는 링크로 들어온 시험 */
export function WordsGrid({ classId, students, focusTest }: { classId: string; students: Student[]; focusTest?: number }) {
  const w = useWords(classId);
  const progress = useClassProgress(classId), vp = progress.data;
  const [edit, setEdit] = useState<WordTest | "new">();
  const scroller = useRef<HTMLDivElement>(null);
  const tests = w.data?.tests ?? [];
  const t = today();
  useEffect(() => { // 링크로 온 시험, 없으면 오늘이나 가장 최근 시험이 보이게
    const el = scroller.current; if (!el || !tests.length) return;
    const f = tests.findIndex((x) => x.id === focusTest);
    const i = f >= 0 ? f : Math.max(0, tests.filter((x) => x.date <= t).length - 1);
    el.scrollLeft = Math.max(0, i * COL - el.clientWidth / 2);
  }, [tests.length, t, focusTest]); // eslint-disable-line react-hooks/exhaustive-deps

  if (w.isPending) return <div className="space-y-2 p-6">{[0, 1, 2, 3].map((i) => <div key={i} className="h-6 animate-pulse rounded bg-surface-200" />)}</div>;
  if (!w.data) return <LoadError onRetry={() => void w.refetch()} />;

  return (
    <div ref={scroller} className="overflow-x-auto pb-40">
      {progress.isError && !vp && <LoadError onRetry={() => void progress.refetch()} />}
      <table className="border-separate border-spacing-0 text-sm">
        <thead>
          <tr className="text-caption text-foreground-lighter">
            <th className="sticky left-0 z-[2] min-w-[148px] border-b bg-background px-4 pb-2 text-left align-bottom font-normal">학생</th>
            {tests.map((x) => (
              <th key={x.id} className={clsx("w-30 min-w-30 max-w-30 border-b px-2 py-1.5 text-left align-top font-normal", x.date === t && "bg-brand-300", x.id === focusTest && "shadow-[inset_0_2px_0_rgb(var(--brand))]")}>
                <button onClick={() => setEdit(x)} className="-mx-1.5 block w-[calc(100%+0.75rem)] rounded-lg px-1.5 py-0.5 text-left hover:bg-surface-300">
                  <span className={clsx("tabular block text-sm font-semibold", x.date === t ? "text-brand-600" : "text-foreground")}>{mdLabel(x.date)}</span>
                  <span className="block truncate text-foreground-light" title={x.range ?? ""}>{x.range ?? "—"}</span>
                  <span className="tabular block">{x.max_score != null ? `${x.max_score}점, ${passScore(x)}↑` : "만점 없음"}</span>
                </button>
              </th>
            ))}
            <th className="border-b px-2 align-middle">
              <button onClick={() => setEdit("new")} aria-label="시험 추가" className="inline-flex size-9 items-center justify-center rounded-lg hover:bg-surface-300 hover:text-foreground"><Plus size={18} /></button>
            </th>
          </tr>
        </thead>
        <tbody>
          {students.map((s) => (
            <tr key={s.id} className="group">
              <td className="sticky left-0 z-[1] border-b bg-background px-4 text-foreground group-hover:bg-surface-200">
                <StudentLink s={s}>{s.name_ko}{s.name_en && <span className="ml-1.5 text-caption text-foreground-lighter">{s.name_en}</span>}</StudentLink>
              </td>
              {tests.map((x) => <Cell key={x.id} test={x} {...w.cell(x.id, s.id)} student={s.id} name={s.name_ko} vocab={vp?.get(`${x.id}:${s.id}`)} save={(p) => w.saveResult(x.id, s.id, p)} />)}
              <td className="border-b" />
            </tr>
          ))}
          <tr className="text-caption text-foreground-light">
            <td className="sticky left-0 z-[1] bg-background px-4 py-2 align-top">입력</td>
            {tests.map((x) => {
              const rs = students.map((s) => w.cell(x.id, s.id).r).filter((r) => r?.score != null);
              const cut = passScore(x), again = cut == null ? 0 : rs.filter((r) => ["retest", "refail", "unable"].includes(wordState(r, cut) ?? "")).length;
              const ps = students.map((s) => vp?.get(`${x.id}:${s.id}`)).filter((p) => !!p), sum = (k: keyof Progress) => ps.reduce((a, p) => a + p[k], 0);
              return <td key={x.id} className="tabular px-2 py-2 align-top"><span className="flex justify-between"><span>{rs.length}/{students.length}</span>{again > 0 && <span className="text-warning-600">재시험 {again}</span>}</span>
                <ProgressReset p={{ total: sum("total"), seen: sum("seen"), known: sum("known") }} people={ps.filter((p) => p.seen > 0).length} test={x.id} name="반 전체" /></td>;
            })}
            <td />
          </tr>
        </tbody>
      </table>
      {tests.length === 0 && <p className="px-4 py-8 text-center text-sm text-foreground-lighter">시험 없음</p>}
      <TestPanel test={edit} onClose={() => setEdit(undefined)} w={w} classId={classId} />
    </div>
  );
}

function Cell({ test, r, error, student, name, vocab, save }: { test: WordTest; r?: WordResult; error?: string; student: string; name: string; vocab?: Progress; save: (p: Partial<WordResult>) => void }) {
  const cut = passScore(test);
  return (
    <td className="border-b px-2 py-1 align-top group-hover:bg-surface-200">
      <div className="flex items-center gap-1">
      <input aria-label={`${name} ${test.date} 정답 수`} type="number" inputMode="decimal" aria-invalid={!!error} key={`${r?.score}`} defaultValue={r?.score ?? ""}
        onBlur={(e) => {
          const v = e.target.value === "" ? null : Number(e.target.value);
          if (v !== (r?.score ?? null)) save({ score: v, ...(v != null && cut != null && v >= cut ? { retest_result: null, retest_score: null } : {}) });
        }}
        onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
        className={clsx("tabular h-8 w-11 shrink-0 rounded-lg border border-transparent bg-surface-200 px-1 text-center text-sm font-semibold text-foreground outline-none transition-colors hover:border-border-stronger focus:border-brand focus:bg-background-alternative group-hover:bg-background-alternative touch:h-11 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none", error && "!border-destructive-500")} />
      <StatusChip r={r} cut={cut} save={save} />
      </div>
      {error && <SaveFailed error={error} onRetry={() => save({})} label={`${name} ${mdLabel(test.date)}`} />}
      <ProgressReset p={vocab} test={test.id} student={student} name={name} />
    </td>
  );
}
