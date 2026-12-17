"use client";
import { mdLabel } from "@core";
import { StudentLink } from "@entities/student";
import { LoadError, SaveFailed } from "@ui";
import { Skeleton } from "@/components/common";
import { Field, Input, SidePanel } from "@/components/ui";
import { useScores, type Assessment } from "./api";

const num = (v: string) => (v === "" ? null : Number(v));
const enter = (e: React.KeyboardEvent<HTMLInputElement>) => { if (e.key === "Enter") e.currentTarget.blur(); };

export function AssessmentPanel({ a, students, onClose }: { a: Assessment; students: { id: string; name_ko: string; name_en: string | null }[]; onClose: () => void }) {
  const x = useScores(a);
  return (
    <SidePanel open onClose={onClose} title={a.title} description={mdLabel(a.date)}>
      <Field label="만점"><Input key={String(x.max.value)} type="number" inputMode="decimal" defaultValue={x.max.value ?? ""} invalid={!!x.max.error} onKeyDown={enter}
        onBlur={(e) => { const v = num(e.target.value); if (v !== x.max.value) x.saveMax({ max_score: v }); }} /></Field>
      {x.max.error && <SaveFailed error={x.max.error} onRetry={() => x.saveMax({})} label="만점" />}
      {x.isPending ? <div className="mt-5"><Skeleton /></div> : !x.data ? <LoadError onRetry={() => void x.refetch()} /> : (
        <ul className="mt-5 divide-y rounded-md border">
          {students.map((s) => {
            const c = x.score(s.id);
            return (
              <li key={s.id} className="flex items-center gap-3 px-3 py-2">
                <span className="min-w-0 flex-1 truncate text-sm text-foreground"><StudentLink s={s} /></span>
                <span className="w-24">
                  <Input key={String(c.value)} aria-label={`${s.name_ko} 점수`} type="number" inputMode="decimal" className="h-[26px] text-right text-xs" invalid={!!c.error} defaultValue={c.value ?? ""}
                    onKeyDown={enter} onBlur={(e) => { const v = num(e.target.value); if (v !== c.value) x.saveScore(s.id, { score: v }); }} />
                  {c.error && <SaveFailed error={c.error} onRetry={() => x.saveScore(s.id, {})} label={`${s.name_ko} 점수`} />}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </SidePanel>
  );
}
