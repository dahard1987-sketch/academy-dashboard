import { useLayoutEffect, useRef, useState } from "react";
import { circled, examOf, wrongOf, type Pupil, type Report, type Wrong } from "./model";
import { Rich } from "./Rich";

/** ref는 같은 문장이 이미 실린 문항 번호. 지문을 두 번 싣지 않는다 */
type Block = { key: string; subject: string; head?: string; wrong?: Wrong; ref?: number };

function blocksOf(r: Report, s: Pupil): Block[] {
  return r.papers.flatMap((p) => {
    const exam = examOf(s, p), wrong = exam ? wrongOf(p, exam) : [];
    if (!wrong.length) return [];
    const seen: { no: number; text: string }[] = [];
    return [{ key: `${p.id}`, subject: p.subject, head: p.subject }, ...wrong.map((w) => {
      const seg = w.item.content?.passage, ref = seg && seen.find((x) => seg.every((t) => x.text.includes(t)))?.no;
      if (seg && !ref) seen.push({ no: w.item.no, text: seg.join(" ") });
      return { key: `${p.id}-${w.item.no}`, subject: p.subject, wrong: w, ref };
    })];
  });
}

/** 단마다 들어갈 블록 번호. 과목 이름만 단 끝에 남지 않게 다음 문항까지 본다. head는 쪽 첫머리에 과목 이름을 다시 적을 자리 */
function fill(box: number[], heads: boolean[], max: number, head: number): number[][] {
  const out: number[][] = [[]];
  let used = 0;
  box.forEach((h, i) => {
    if (!used && out.length % 2 && !heads[i]) used = head;
    if (out[out.length - 1].length && used + h + (heads[i] ? box[i + 1] ?? 0 : 0) > max) { out.push([]); used = out.length % 2 && !heads[i] ? head : 0; }
    out[out.length - 1].push(i); used += h;
  });
  return out;
}

const num = (no: number) => String(no).padStart(2, "0");

function Item({ w: { item, response, partial }, passageAt }: { w: Wrong; passageAt?: number }) {
  const c = item.content, choice = item.kind === "choice", show = (v: string) => (choice ? circled(v) : <Rich text={v.replace(/\s+(?=\([2-9]\))/g, "\n")} />);
  return (
    <div className="it">
      <p className="hd"><b>{num(item.no)}</b><span>{item.topic?.split("|").pop()?.trim()}</span><em>{item.points}점</em></p>
      {c?.passage && (passageAt ? <p className="ps">{num(passageAt)}번 지문</p>
        : <div className="ps">{c.passage.map((t, i) => <span key={i}>{i > 0 && " (...) "}<Rich text={t} /></span>)}{c.notes?.map((n) => <small key={n}>{n}</small>)}</div>)}
      {c && <p className="st"><Rich text={c.stem} /></p>}
      {c?.box && <div className="bx">{c.box.map((t, i) => <p key={i}><Rich text={t} /></p>)}</div>}
      {c?.lines?.map((t, i) => <p key={i} className="ln"><Rich text={t} /></p>)}
      {c?.opts && <ol style={{ gridTemplateColumns: `repeat(${c.cols ?? 1}, 1fr)` }}>{c.opts.map((o, i) => <li key={i}><i>{"①②③④⑤"[i]}</i><span><Rich text={o} /></span></li>)}</ol>}
      <dl className={choice ? "one" : undefined}><dt>학생 답</dt><dd>{response?.trim() ? show(response) : "무응답"}{partial && " (부분 점수)"}</dd>{item.answer && <><dt>정답</dt><dd className="ok">{show(item.answer)}</dd></>}</dl>
    </div>
  );
}

const draw = (b: Block) => (b.head ? <h3 key={b.key}>{b.head}</h3> : <Item key={b.key} w={b.wrong!} passageAt={b.ref} />);

/** 틀린 문항을 번호순으로 왼쪽 단부터 채운다. 높이를 재서 문항이 단과 쪽 사이에서 잘리지 않게 한다 */
export function WrongPages({ r, s, top }: { r: Report; s: Pupil; top: React.ReactNode }) {
  const blocks = blocksOf(r, s);
  const ref = useRef<HTMLDivElement>(null), room = useRef<HTMLDivElement>(null);
  const [cols, setCols] = useState<number[][]>([]);
  const sig = blocks.map((b) => b.key).join();
  useLayoutEffect(() => {
    let live = true;
    const fit = () => {
      if (!live || !ref.current || !room.current) return;
      // 줄여 보이는 중에도(목록) 인쇄할 때와 같은 크기로 잰다
      const max = room.current.clientHeight, scale = room.current.getBoundingClientRect().height / max || 1;
      const box = [...ref.current.children].map((e) => e.getBoundingClientRect().height / scale);
      const heads = blocks.map((b) => !!b.head), head = box[0];
      const out = fill(box, heads, max, head), last = out.length - (out.length % 2 ? 1 : 2), from = out[last][0];
      // 마지막 쪽은 두 단의 길이를 맞춘다
      const rest = box.slice(from), restHeads = heads.slice(from);
      let h = Math.max(...rest.map((x, i) => x + (restHeads[i] ? rest[i + 1] ?? 0 : 0)));
      while (h < max && fill(rest, restHeads, h, head).length > 2) h += 8;
      out.splice(last, 2, ...fill(rest, restHeads, Math.min(h, max), head).map((c) => c.map((i) => i + from)));
      setCols(out);
    };
    fit();
    void document.fonts.ready.then(fit);
    return () => { live = false; };
  // 문항이 바뀔 때만 다시 잰다
  }, [sig]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!blocks.length) return null;
  const pages = cols.flatMap((_, i) => (i % 2 ? [] : [cols.slice(i, i + 2)]));
  return (
    <>
      <div className="page wrg gauge" aria-hidden>{top}<div className="cols" ref={room}><div><div ref={ref}>{blocks.map(draw)}</div></div><div /></div></div>
      {pages.map((p, i) => <div key={i} className="page wrg">{top}<div className="cols">{[0, 1].map((c) => <div key={c}>{c === 0 && blocks[p[0][0]]?.wrong && <h3>{blocks[p[0][0]].subject}</h3>}{p[c]?.map((n) => blocks[n] && draw(blocks[n]))}</div>)}</div></div>)}
    </>
  );
}
