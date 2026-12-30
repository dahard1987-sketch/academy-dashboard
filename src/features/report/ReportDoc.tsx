import { teacherLabel } from "@core";
import { LogoMark } from "@ui";
import { monthOfRange, type Report } from "./model";
import { Summary } from "./Summary";
import { WrongPages } from "./WrongPages";

/** student가 명단에 없으면 아무도 나오지 않는다(다른 학생 것이 섞여 나가지 않게). 학생마다 첫 쪽은 요약, 다음 쪽부터 틀린 문항 */
export function ReportDoc({ r, student }: { r: Report; student?: string }) {
  const c = r.class;
  return (
    <div className="ho rpt">
      {r.students.filter((s) => !student || s.id === student).map((s) => {
        const top = (
          <div className="top">
            <LogoMark className="logo" /><b>{s.name_ko /* link-ok */}</b><span>{[s.name_en, c.name, c.teacher_name && teacherLabel({ name: c.teacher_name, honorific: c.honorific })].filter(Boolean).join(", ")}</span>
            <span className="month">{monthOfRange(r.from, r.to)}</span>
          </div>
        );
        return <div key={s.id} className="one"><Summary r={r} s={s} top={top} /><WrongPages r={r} s={s} top={top} /></div>;
      })}
    </div>
  );
}
