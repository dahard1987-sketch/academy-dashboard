import clsx from "clsx";
import { StudentLink } from "@entities/student";
import type { Answers, Exam } from "./api";
import { isFinal, scoreOf, type Score } from "./grade";
import { Average, type Pupil } from "./ScoreGrid";

/** 점수. 입력 전이 남으면 입력한 수, 부분 점수를 안 정했으면 △와 함께 흐리게 */
export function Total({ s }: { s: Score }) {
  if (!s.entered) return <span className="text-foreground-muted">-</span>;
  if (s.left) return <span className="tabular text-xs text-foreground-lighter">{s.entered}/{s.entered + s.left}</span>;
  return <span className={clsx("tabular font-semibold", s.open.length ? "text-foreground-lighter" : "text-foreground")}>{s.score}{s.open.length > 0 && <span className="ml-1 text-xs text-warning-600">△{s.open.length}</span>}</span>;
}

/** 틀린 문항 번호. 부분 점수 문항은 △를 붙인다 */
export function Wrong({ s }: { s: Score }) {
  const all = [...s.wrong.map((n) => ({ n, part: false })), ...s.partial.map((n) => ({ n, part: true }))].sort((a, b) => a.n - b.n);
  return <span className="tabular text-foreground-light">{all.map((x, i) => <span key={x.n}>{i > 0 && ", "}{x.n}{x.part && <span className="text-warning-600">△</span>}</span>)}</span>;
}

/** 학생별 과목 점수와 틀린 문항 */
export function Result({ exam, pupils, answers }: { exam: Exam; pupils: Pupil[]; answers: Answers }) {
  const of = (sid: string) => exam.papers.map((p) => scoreOf(p.items, (no) => answers.cell(p.id, no, sid).a));
  const rows = pupils.map((s) => ({ s, scores: of(s.id) }));
  const th = "h-9 border-b bg-surface-75 px-4 text-left text-xs font-normal text-foreground-lighter";
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] border-separate border-spacing-0 text-sm">
        <thead><tr><th className={th}>학생</th>{exam.papers.map((p) => [<th key={p.id} className={clsx(th, "w-24 !text-right")}>{p.subject}</th>, <th key={`${p.id}w`} className={th}>틀린 문항</th>])}</tr></thead>
        <tbody>
          {rows.map(({ s, scores }) => (
            <tr key={s.id}>
              <td className="whitespace-nowrap border-b px-4 py-2.5 text-foreground"><StudentLink s={s}>{s.name_ko}{s.name_en && <span className="ml-1 text-xs text-foreground-lighter">{s.name_en}</span>}</StudentLink></td>
              {scores.map((x, i) => [<td key={i} className="border-b px-4 py-2.5 text-right"><Total s={x} /></td>, <td key={`${i}w`} className="border-b px-4 py-2.5"><Wrong s={x} /></td>])}
            </tr>
          ))}
          <tr className="tabular text-xs text-foreground-lighter"><td />{exam.papers.map((p, i) => [<td key={p.id} className="px-4 py-2.5 text-right">{rows.some((r) => isFinal(r.scores[i])) && <Average list={rows.map((r) => r.scores[i])} />}</td>, <td key={`${p.id}w`} />])}</tr>
        </tbody>
      </table>
    </div>
  );
}
