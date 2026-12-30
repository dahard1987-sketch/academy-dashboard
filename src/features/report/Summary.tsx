import { useLayoutEffect, useRef, useState } from "react";
import clsx from "clsx";
import { mdLabel } from "@core";
import { samePoints, examOf, logOf, topicsOf, versus, wordMean, wordOutcome, wrongOf, type PaperOut, type Pupil, type Report } from "./model";

const pct = (n: number) => `${Math.round(n * 100)}%`;

function Score({ label, score, max, note }: { label: string; score?: number; max?: number; note: string }) {
  return (
    <div className="sc">
      <span className="lb">{label}</span>
      {score === undefined ? <b className="off">{note}</b> : <><b>{score}</b><i> / {max}</i><p>{note}</p></>}
    </div>
  );
}

function Subject({ paper, s, all, own }: { paper: PaperOut; s: Pupil; all: Pupil[]; own?: boolean }) {
  const exam = examOf(s, paper);
  if (!exam) return null;
  const wrong = wrongOf(paper, exam), same = samePoints(paper.item_list);
  return (
    <section>
      <h3>{paper.subject}</h3>
      {topicsOf(paper, exam, all).map((t) => (
        <div key={t.name} className="tp">
          <span className="nm"><span className={t.weak ? "ink" : undefined}>{t.name /* link-ok */}</span></span>
          <span className="ct">{t.right}/{t.total}</span>
          <span className="br"><i style={{ width: pct(t.rate) }} />{!own && <u style={{ left: pct(t.classRate) }} />}</span>
          <span className="pc">{pct(t.rate)}</span>
        </div>
      ))}
      <p className="wr">{wrong.length ? <><span><b>틀린 문항</b> {wrong.map((w) => `${w.item.no}${same ? "" : `(${w.item.points}점)`}`).join(", ")}</span><b>-{wrong.reduce((a, w) => a + w.lost, 0)}점</b></> : <b>틀린 문항 없음</b>}</p>
    </section>
  );
}

function Words({ r, s }: { r: Report; s: Pupil }) {
  const tests = r.word_tests.filter((t) => r.own || t.avg !== null || s.word.some((w) => w.test_id === t.id));
  if (!tests.length) return null;
  const sent = tests.some((t) => t.sentence_max !== null), pass = tests.some((t) => t.pass !== null);
  const away = (d: string) => s.attendance.days.some((x) => x.date === d && x.status === "absent");
  return (
    <section>
      <h3>단어시험</h3>
      <table className="wt">
        <thead><tr><th>날짜</th><th>범위</th><th className="n">{sent ? "단어" : "점수"}</th>{!r.own && <th className="n">반평균</th>}{sent && <><th className="n">문장</th>{!r.own && <th className="n">반평균</th>}</>}{pass && <th className="n">통과 기준</th>}<th className="rs">결과</th></tr></thead>
        <tbody>{tests.map((t) => {
          const w = s.word.find((x) => x.test_id === t.id), o = wordOutcome(t, w, away(t.date)), took = w?.status === "taken";
          return (
            <tr key={t.id}>
              <td>{mdLabel(t.date)}</td><td>{t.range}</td>
              <td className="n">{took && w.score !== null && <><b>{w.score}</b><i>/{t.max}</i></>}</td>{!r.own && <td className="n sub">{t.avg}</td>}
              {sent && <><td className="n">{took && w.sentence_score !== null && <><b>{w.sentence_score}</b><i>/{t.sentence_max}</i></>}</td>{!r.own && <td className="n sub">{t.sentence_avg}</td>}</>}
              {pass && <td className="n sub">{t.sentence_pass === null ? t.pass : `${t.pass}, ${t.sentence_pass}`}</td>}
              <td className="rs"><span className={o.open ? "ink" : undefined}>{o.text}</span></td>
            </tr>
          );
        })}</tbody>
      </table>
    </section>
  );
}

function Log({ r, s }: { r: Report; s: Pupil }) {
  const log = logOf(r, s);
  if (!log.dates.length) return null;
  return (
    <section>
      <h3>숙제, 출결</h3>
      <table className="lg">
        <thead><tr><th />{log.dates.map((d) => <th key={d}>{mdLabel(d)}</th>)}</tr></thead>
        <tbody>{log.rows.map((x) => <tr key={x.label}><th>{x.label}</th>{x.cells.map((c, i) => <td key={i} className={x.label === "출결" ? (c?.quiet ? "sub" : undefined) : "mk"}>{c?.text}</td>)}</tr>)}</tbody>
      </table>
    </section>
  );
}

/** 구역 사이. 내용이 많으면 줄어든다 */
const Gap = () => <span className="gp" />;

/** 첫 쪽: 성적, 유형, 단어시험, 숙제와 출결 */
export function Summary({ r, s, top }: { r: Report; s: Pupil; top: React.ReactNode }) {
  // 간격을 다 줄여도 넘치면 자르지 않고 다음 장으로 넘긴다
  const page = useRef<HTMLDivElement>(null), [long, setLong] = useState(false);
  useLayoutEffect(() => { const e = page.current; if (e && !long && e.scrollHeight > e.clientHeight + 1) setLong(true); }, [r, s, long]);
  const word = wordMean(r.word_tests, s, "word"), sentence = wordMean(r.word_tests, s, "sentence");
  return (
    <div ref={page} className={clsx("page sum", r.word_tests.length > 9 && "tight", long && "long")}>
      {top}
      <Gap />
      <div className="scs">
        {r.papers.map((p) => { const e = examOf(s, p); return <Score key={p.id} label={p.subject} score={e?.score} max={p.max} note={e ? versus(e.score, p.avg) : p.entered ? "미응시" : "입력 전"} />; })}
        {word && <Score label="단어시험 평균" score={word.score} max={word.max} note={versus(word.score, word.avg)} />}
        {sentence && <Score label="문장시험 평균" score={sentence.score} max={sentence.max} note={versus(sentence.score, sentence.avg)} />}
      </div>
      {s.exams.length > 0 && <><Gap /><div className="sbs">{!r.own && <span className="key"><u />반평균</span>}{r.papers.map((p) => <Subject key={p.id} paper={p} s={s} all={r.students} own={r.own} />)}</div></>}
      <Gap />
      <Words r={r} s={s} />
      <Gap />
      <Log r={r} s={s} />
    </div>
  );
}
