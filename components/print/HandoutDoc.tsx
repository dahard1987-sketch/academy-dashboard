import { Handout, HLesson, READING_GOAL, dowLabel, roomLabel, shortDate } from "@/lib/handout";
import { HwText, ReadingMark } from "./brand";

const subjCls = (s: string) => `s${s}`;
export const tCls = (i: number) => (i < 0 ? "" : `tc${Math.min(i, 5)}`);
export const monthText = (m: string) => `${Number(m.slice(5))}월`;

export function DateCell({ date, notes }: { date: string; notes?: string[] }) {
  return (
    <div className="d">{shortDate(date)}<small>({dowLabel(date)})</small>
      {notes?.map((n) => <em key={n}>{n}</em>)}
    </div>
  );
}

export function DocTop({ h, sub = "" }: { h: Pick<Handout, "className" | "room" | "month">; sub?: string }) {
  return <div className="top"><b>{h.className}</b>{h.room && <span>{roomLabel(h.room)}</span>}<span className="month">{monthText(h.month)}{sub}</span></div>;
}

function Lesson({ l, showRoom }: { l: HLesson; showRoom: boolean }) {
  return (
    <div className={`cls ${subjCls(l.subj)} ${tCls(l.teacherIdx)}`}>
      <div className="h">
        {l.label && <span className="s">{l.label}</span>}
        <span className={`n${l.id < 0 ? " dim" : ""}`}><PageText text={l.text} />{l.sub && <> <span className="p">{l.sub}</span></>}</span>
        {showRoom && l.room && <span className="rm">{roomLabel(l.room)}</span>}
        {l.teacher && <span className="t">{l.teacher}</span>}
      </div>
      {l.homework && (
        <div className="hw"><span className="tag">숙제</span>{l.due && <b>-{shortDate(l.due)}({dowLabel(l.due)})</b>}<span><HwText text={l.homework} /></span></div>
      )}
    </div>
  );
}

/** 제목 안의 쪽수(pp. 26-29, 62-66(일부만))도 보조 쪽수와 같은 회색으로 */
const PAGE_TOKEN = /(\bpp?\.\s*\d+(?:\s*-\s*\d+)?(?:\s*,\s*(?:pp?\.\s*)?\d+(?:\s*-\s*\d+)?)*(?:\s*\([^)]*\))?)/;
function PageText({ text }: { text: string }) {
  const parts = text.split(PAGE_TOKEN);
  // 쪽수만 있는 진도(예: "pp. 6-11")는 그것이 곧 위치이므로 흐리게 하지 않는다
  if (parts.length === 3 && !parts[0].trim() && !parts[2].trim()) return <>{text}</>;
  return <>{parts.map((p, i) => (i % 2 ? <span key={i} className="p">{p}</span> : p))}</>;
}

export function HandoutDoc({ h }: { h: Handout }) {
  const hasTests = h.rows.some((r) => r.test && r.test !== "none");
  const span = h.cols.length + 1 + (hasTests ? 1 : 0);
  const daily = [
    h.reading && `2권 이상 읽기 (이번 달 목표 ${READING_GOAL}권)`,
    h.hasTests && "다음 단어시험 공부",
  ].filter(Boolean).join(", ");

  return (
    <div className="ho">
      <div className="page">
        <DocTop h={h} />
        <dl className="key">
          <dt>선생님</dt>
          <dd>{h.teachers.map((t, i) => <span key={t.name} className={`who ${tCls(i)}`}><i />{t.name}{t.homeroom ? " (담임)" : ""}</span>)}</dd>
          {daily && <><dt>매일 숙제</dt><dd className="daily">{h.reading && <ReadingMark platform={h.reading} />}{daily}</dd></>}
          {h.books.length > 0 && <><dt>교재</dt><dd>{h.books.map((b) => <span key={b.name} className={`bk2 ${subjCls(b.subj)}`}><i />{b.label && `${b.label} `}{b.name}</span>)}</dd></>}
        </dl>
        {/* 한 장에 들어가도록 행 높이를 수업 수에 맞춘다 (표 영역 약 890px) */}
        <table className={`main${h.cols.length >= 3 ? " narrow" : ""}`} style={{ ["--rh" as string]: `${Math.min(64.5, Math.floor(800 / Math.max(1, h.rows.length)) - 10)}px` }}>
          <colgroup><col className="c-date" />{hasTests && <col className="c-test" />}{h.cols.map((_, i) => <col key={i} />)}</colgroup>
          <thead><tr>
            <th>날짜</th>{hasTests && <th className="c">단어시험</th>}
            {h.cols.map((c) => <th key={c.title}>{c.title}{c.room && <span className="rm">{roomLabel(c.room)}</span>}</th>)}
          </tr></thead>
          <tbody>
            {h.rows.length === 0 && <tr><td colSpan={span} className="empty">수업 없음</td></tr>}
            {h.rows.map((r) => (
              <tr key={r.date} className={r.newWeek ? "wk" : ""}>
                <td><DateCell date={r.date} notes={r.notes} /></td>
                {hasTests && <td className="test">{r.test && r.test !== "none" ? <span className={`v${r.test.parts.length > 1 ? " multi" : ""}`}>{r.test.parts.length > 1
                  ? r.test.parts.map((pt, i) => <span key={i} className="tp"><b>{pt.label && <i>{pt.label.replace(/\s*Voca$/, "")}</i>}{pt.range}</b></span>)
                  : r.test.parts.map((pt, i) => <span key={i} className={`tp${pt.range.length > 9 ? " sm" : ""}`}>{pt.label && <small>{pt.label}</small>}<b>{pt.range}</b></span>)}</span> : <span className="none">없음</span>}</td>}
                {r.cells.map((cell, i) => <td key={i}>{cell.map((l) => <Lesson key={l.id} l={l} showRoom={h.roomsInCells && !h.cols[i]?.room} />)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="page">
        <DocTop h={h} sub=" 숙제" />
        <table className="list" style={{ ["--lh" as string]: `${Math.min(10.4, Math.floor(2050 / Math.max(1, h.homework.length)) / 10)}mm` }}>
          <colgroup><col style={{ width: "20mm" }} /><col style={{ width: h.homework.some((w) => w.label.length > 4) ? "34mm" : "19mm" }} /><col style={{ width: "27mm" }} /><col /><col style={{ width: "12mm" }} /></colgroup>
          <thead><tr><th>마감</th><th>과목</th><th>선생님</th><th>숙제</th><th className="c">완료</th></tr></thead>
          <tbody>
            {h.homework.length === 0 && <tr><td colSpan={5} className="empty">숙제 없음</td></tr>}
            {h.homework.map((w, i) => {
              const first = i === 0 || h.homework[i - 1].due !== w.due;
              return (
                <tr key={i} className={first ? "g1" : ""}>
                  <td>{first && <DateCell date={w.due} />}</td>
                  <td><div className={`ck ${subjCls(w.subj)}`}><span className="s">{w.label}</span></div></td>
                  <td>{w.teacher && <span className={`t ${tCls(w.teacherIdx)}`}>{w.teacher}</span>}</td>
                  <td className="w"><HwText text={w.text} /><span className="from">{shortDate(w.from)}({dowLabel(w.from)}) 수업</span></td>
                  <td className="bx"><i /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
