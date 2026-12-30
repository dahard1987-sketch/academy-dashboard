"use client";
import { Fragment, useLayoutEffect, useRef } from "react";
import { dowLabel, shortDate } from "./model";
import { LogoMark } from "@ui";
import { HwText } from "./brand";
import type { PItem, Plan, PRow } from "./plan";

/** 수업 계획표 (A4 세로 한 장). 줄이 많거나 숙제가 길면 표를 줄여 한 장에 맞추고, 그래도 넘치면 다음 장으로 */
export function PlanDoc({ p }: { p: Plan }) {
  const page = useRef<HTMLDivElement>(null), table = useRef<HTMLTableElement>(null);
  const off = p.rows.filter((r) => r.off).length, n = Math.max(1, p.rows.length - off);
  useLayoutEffect(() => {
    let live = true;
    const fit = () => {
      const t = table.current, box = page.current;
      if (!live || !t || !box) return;
      const room = () => box.getBoundingClientRect().bottom - parseFloat(getComputedStyle(box).paddingBottom) - t.getBoundingClientRect().bottom;
      box.classList.remove("long");
      for (let z = 1; z >= 0.75; z -= 0.03) { t.style.setProperty("zoom", String(z)); if (room() >= 0) return; }
      box.classList.add("long"); // 더 줄이면 못 읽는다. 자르지 않고 다음 장으로 넘긴다
    };
    fit(); void document.fonts.ready.then(fit);
    return () => { live = false; };
  }, [p]);
  return (
    <div className="ho pl">
      <div className="page" ref={page}>
        <header className="ptop">
          {p.middle && <LogoMark className="logo" />}{p.level && <span className={`lv ${p.level}`}>{p.level}</span>}<b>{p.name}</b>
          <span>{[p.days, p.teacher].filter(Boolean).join(" | ")}</span>
          {p.rows.length > 0 && <span className="mo">{shortDate(p.rows[0].date)}-{shortDate(p.rows[p.rows.length - 1].date)}</span>}
        </header>
        <table ref={table} style={{ ["--rh" as string]: `${Math.min(25.5, (262 - off * 8) / n).toFixed(2)}mm` }}>
          <colgroup><col style={{ width: "14mm" }} /><col />{p.hasTests && <col style={{ width: "28mm" }} />}<col style={{ width: "62mm" }} /></colgroup>
          <thead><tr><th>날짜</th><th>수업 교재</th>{p.hasTests && <th className="v">단어시험</th>}<th className="h">숙제 (다음 수업까지)</th></tr></thead>
          <tbody>
            {p.rows.length === 0 && <tr><td colSpan={4} className="empty">수업 없음</td></tr>}
            {p.rows.map((r) => <Row key={r.date} r={r} p={p} />)}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Row({ r, p }: { r: PRow; p: Plan }) {
  const date = <td className="dt"><b>{shortDate(r.date)}</b><span>{dowLabel(r.date)}</span>{r.notes.map((x) => <em key={x}>{x}</em>)}</td>;
  if (r.off) return <tr className={`hol${r.newWeek ? " wk" : ""}`}>{date}<td colSpan={p.hasTests ? 3 : 2}>휴원</td></tr>;
  return (
    <tr className={r.newWeek ? "wk" : ""}>
      {date}
      <td>{r.items.map((i) => <Book key={i.id} i={i} covers={p.hasCovers} />)}</td>
      {p.hasTests && <td className="vt">{r.test && r.test !== "none" ? <>
        {r.test.ranges.map((x, i) => <Fragment key={i}>{x.label && <small>{x.label}</small>}<b>{x.range}</b></Fragment>)}
        {r.test.book && <small>{r.test.book}</small>}
        {r.test.verbs && <><small className="ir">{r.test.verbs.round}</small>{r.test.verbs.range && <small className="ir">{r.test.verbs.range}</small>}</>}
      </> : r.test && <span className="no">없음</span>}</td>}
      <td className="hw"><ul>{r.homework.map((w, i) => <li key={i}><i className="box" /><i className={`dot s${w.subj}`} /><span><HwText text={w.text} />{w.due && <em> {shortDate(w.due)}까지</em>}</span></li>)}</ul></td>
    </tr>
  );
}

function Book({ i, covers }: { i: PItem; covers: boolean }) {
  return (
    <div className="b">
      {covers && (i.cover ? <img src={i.cover} alt="" /> : <span className="ph" />)}
      <div className={`bt s${i.subj}`}>
        {i.title && <span className="bn">{i.title}</span>}
        {i.text && (i.pages || i.text !== i.title) && <span className="br">{i.badge ? <span className="tb">{[i.text, i.pages].filter(Boolean).join(" ")}</span> : <>{i.text}{i.pages && <> <em>{i.pages}</em></>}</>}</span>}
      </div>
    </div>
  );
}
