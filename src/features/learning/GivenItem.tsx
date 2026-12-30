"use client";
import { useState } from "react";
import { ChevronDown, ChevronRight, Eye, Trash2 } from "lucide-react";
import Link from "next/link";
import { mdLabel, to, today } from "@core";
import { Badge } from "@ui";
import { ClassLink, useAllClasses } from "@entities/class";
import { StudentLink, useStudentIndex } from "@entities/student";
import { bestOf, passOf, progressOf, type Given } from "./api";

/** 낸 과제 한 줄. who면 받은 반이나 학생을, 아니면 제목만. 반 과제는 펼치면 학생별 점수 */
export function GivenItem({ a, label, who, onRemove }: { a: Given; label?: string; who?: boolean; onRemove: (a: Given) => void }) {
  const [open, setOpen] = useState(false);
  const p = progressOf(a), shut = a.due_on < today();
  return (
    <li className="text-sm">
      <div className="flex items-center gap-2 px-4 py-2.5">
        {a.class_id ? (
          <button type="button" aria-label="학생별" aria-expanded={open} onClick={() => setOpen(!open)} className="text-foreground-lighter">
            {open ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
          </button>
        ) : <span className="w-[15px] shrink-0" />}
        {(who || a.student_id) && <span className="w-28 shrink-0 truncate text-foreground"><Who a={a} /></span>}
        <span className="min-w-0 flex-1 truncate text-foreground">{(!who || a.title !== label) && a.title}{!who && label && a.title !== label && <span className="ml-2 text-xs text-foreground-lighter">{label}</span>}</span>
        <span className="tabular shrink-0 text-xs text-foreground-light">{mdLabel(a.opens_on)} – {mdLabel(a.due_on)}</span>
        {a.student_id ? <Best a={a} /> : <Badge tone={p.passed === p.total && p.total ? "success" : shut ? "warning" : "default"}>{p.passed}/{p.total}</Badge>}
        {!who && <Link prefetch={false} href={to.learn({ activity: a.activity, ...(a.app === "grammar" && { config: JSON.stringify(a.config) }), ...(a.app === "listening" && { app: a.app, v: a.content_version, pass: passOf(a) }) })} aria-label="미리보기" className="text-foreground-lighter hover:text-foreground"><Eye size={15} /></Link>}
        <button type="button" aria-label="삭제" onClick={() => onRemove(a)} className="text-foreground-lighter hover:text-destructive-600"><Trash2 size={15} /></button>
      </div>
      {open && <Scores a={a} />}
    </li>
  );
}

/** 받은 반이나 학생 이름 */
export function Who({ a, className }: { a: Given; className?: string }) {
  const classes = useAllClasses().data, students = useStudentIndex().data;
  if (a.class_id) return <ClassLink c={classes?.find((c) => c.id === a.class_id) ?? { id: a.class_id, name: a.class_id }} tab="extra" className={className} />;
  const s = students?.find((x) => x.id === a.student_id);
  return s ? <StudentLink s={s} className={className} /> : null;
}

const Best = ({ a }: { a: Given }) => {
  const best = bestOf(a.learning_recipients[0]?.learning_attempts ?? []);
  return best ? <Badge tone={best.score >= passOf(a) ? "success" : "warning"}>{best.score}/{best.max_score}</Badge> : <Badge tone={a.due_on < today() ? "warning" : "default"}>-</Badge>;
};

function Scores({ a }: { a: Given }) {
  const students = useStudentIndex().data;
  return (
    <ul className="grid gap-1 bg-surface-75 px-10 py-2 sm:grid-cols-2">
      {a.learning_recipients.map((r) => {
        const s = students?.find((x) => x.id === r.student_id), best = bestOf(r.learning_attempts);
        return (
          <li key={r.student_id} className={r.revoked_at ? "flex items-center gap-2 opacity-50" : "flex items-center gap-2"}>
            <span className="min-w-0 flex-1 truncate">{s ? <StudentLink s={s} /> : r.student_id}</span>
            {best ? <Badge tone={best.score >= passOf(a) ? "success" : "warning"}>{best.score}/{best.max_score}</Badge> : <Badge>-</Badge>}
            <span className="tabular w-8 text-right text-xs text-foreground-lighter">{r.learning_attempts.length || ""}</span>
          </li>
        );
      })}
    </ul>
  );
}
