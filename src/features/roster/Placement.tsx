"use client";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { termName } from "@core";
import { ClassLink } from "@entities/class";
import { StudentLink } from "@entities/student";
import { Badge, Button, Card, CardHeader, Select } from "@/components/ui";
import type { ClassRow } from "@/lib/data";
import { useRosterActions, type RosterRow } from "./api";

type Props = { term: string; prevTerm: string; classes: ClassRow[]; prevClasses: ClassRow[]; prev: RosterRow[]; cur: RosterRow[]; onMsg: (m: string, ok: boolean) => void };

/** 새 학기 편성: 지난 학기 반별로 아직 안 넣은 학생. 이어가기(이어진 반) 또는 반 고르기 */
export function Placement({ term, prevTerm, classes, prevClasses, prev, cur, onMsg }: Props) {
  const act = useRosterActions();
  const [busy, setBusy] = useState<string>();
  const byId = new Map(classes.map((c) => [c.id, c]));
  // 담임 행은 새 학기 담임 행이 있으면, 아닌 행은 이어진 반에 있거나 새 학기 비담임 행 수가 지난 학기만큼이면 편성된 것으로 본다
  const extra = (rows: RosterRow[], sid: string) => rows.filter((x) => x.student_id === sid && !x.is_homeroom).length;
  const placed = (r: RosterRow) => r.is_homeroom ? cur.some((x) => x.student_id === r.student_id && x.is_homeroom)
    : cur.some((x) => x.student_id === r.student_id && !x.is_homeroom && byId.get(x.class_id)?.prev_class_id === r.class_id)
      || extra(cur, r.student_id) >= extra(prev, r.student_id);
  const left = prev.filter((r) => !placed(r));
  if (!prevClasses.length) return null;

  const put = async (r: RosterRow, to: string) => {
    if (busy) return;
    const k = `${r.class_id}|${r.student_id}`;
    setBusy(k);
    const err = await act.place(to, r.student_id, r.is_homeroom);
    setBusy(undefined);
    onMsg(err ? `${r.students.name_ko}: ${err}` : `${r.students.name_ko} → ${byId.get(to)?.name ?? to}`, !err);
  };

  return (
    <Card>
      <CardHeader title={`${termName(prevTerm)} → ${termName(term)}`} action={<Badge tone={left.length ? "warning" : "success"}>{left.length}</Badge>} />
      <div className="divide-y">
        {prevClasses.map((p) => {
          const rows = left.filter((r) => r.class_id === p.id).sort((a, b) => a.students.name_ko.localeCompare(b.students.name_ko, "ko"));
          if (!rows.length) return null;
          const nexts = classes.filter((c) => c.prev_class_id === p.id);
          return (
            <div key={p.id} className="px-5 py-3">
              <p className="mb-1.5 text-xs text-foreground-lighter"><ClassLink c={p} /></p>
              <ul className="flex flex-col gap-1.5">
                {rows.map((r) => {
                  const k = `${r.class_id}|${r.student_id}`;
                  return (
                    <li key={k} className="flex flex-wrap items-center gap-2">
                      <span className="min-w-0 flex-1 text-sm"><StudentLink s={r.students} />{!r.is_homeroom && <Badge className="ml-2">타 담임반</Badge>}</span>
                      {nexts.length === 1 && (
                        <Button size="tiny" disabled={!!busy} onClick={() => put(r, nexts[0].id)}><ArrowRight />{nexts[0].name}</Button>
                      )}
                      <Select aria-label={`${r.students.name_ko} 반 고르기`} value="" disabled={!!busy} onChange={(e) => e.target.value && put(r, e.target.value)} className="h-[26px] w-44 text-xs">
                        <option value="">반 고르기</option>
                        {nexts.length > 1 && nexts.map((c) => <option key={`n${c.id}`} value={c.id}>→ {c.name}</option>)}
                        {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </Select>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
        {!left.length && <p className="px-5 py-4 text-center text-sm text-foreground-lighter">모두 편성됨</p>}
      </div>
    </Card>
  );
}
