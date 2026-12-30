import { Fragment } from "react";
import { Handout, READING_GOAL, dowLabel, monthText, roomLabel, shortDate } from "./model";
import type { Tracker } from "./tracker";
import { LogoMark } from "@ui";
import { BookrMascot, ReadingMark } from "./brand";

export type TStudent = { id: string; name_en: string | null; name_ko: string };

const Name = ({ s }: { s: TStudent }) => <><b>{s.name_en || s.name_ko}</b>{s.name_en && <small>{s.name_ko}</small>}</>;

/** 반 트래커 (A4 가로): 숙제 확인 칸 + 독서 막대 */
export function TrackerDoc({ h, t, students, logo }: { h: Handout; t: Tracker; students: TStudent[]; logo?: boolean }) {
  return (
    <div className="ho tk">
      <div className="page">
        <div className="top">{logo && <LogoMark className="logo" />}<b>{h.className}</b>{h.room && <span>{roomLabel(h.room)}</span>}<span className="month">{monthText(h.month)}</span></div>
        <div className="warn"><b>선생님이 확인한 칸만 색칠해요. 마음대로 색칠하면 혼나요!</b><span>Only color a box after your teacher checks it.</span></div>
        <div className="sec">숙제</div>
        {t.cols.length === 0 ? <div className="empty">이번 달 마감 숙제 없음</div> : (
          <table>
            <colgroup><col className="cn" />{t.cols.map((_, i) => <col key={i} />)}</colgroup>
            <thead>
              <tr><th className="corner" />{t.groups.map((g) => (
                <th key={g.due} className={`dg${g.span === 1 ? " one" : ""}`} colSpan={g.span}>{shortDate(g.due)}<small>({dowLabel(g.due)})</small></th>
              ))}</tr>
              <tr><th className="corner" />{t.cols.map((c, i) => (
                <th key={i} className={`sj s${c.subj}${c.groupStart ? " gs" : ""}`}><b>{c.label}</b>{c.unit && <span>{c.unit}</span>}</th>
              ))}</tr>
            </thead>
            <tbody>
              {students.map((s) => (
                <tr key={s.id}><th className="nm"><Name s={s} /></th>{t.cols.map((c, i) => <td key={i} className={`c${c.groupStart ? " gs" : ""}`} />)}</tr>
              ))}
            </tbody>
          </table>
        )}
        {h.reading && <>
          <div className="sec"><ReadingMark platform={h.reading} /><span className="goaltxt">{READING_GOAL}권</span></div>
          {students.map((s) => (
            <div key={s.id} className="br">
              <div className="nm"><Name s={s} /></div>
              <div className="bar">{Array.from({ length: READING_GOAL }, (_, i) => (
                <Fragment key={i}><span className={`seg${(i + 1) % 5 === 0 ? " m5" : ""}`}><i>{i + 1}</i></span></Fragment>
              ))}</div>
              {h.reading === "Bookr" && <BookrMascot />}
            </div>
          ))}
        </>}
      </div>
    </div>
  );
}
