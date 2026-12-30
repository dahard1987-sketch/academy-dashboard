"use client";
import { useEffect, useState } from "react";
import clsx from "clsx";
import { Check, Maximize2, X } from "lucide-react";
import { useLayer } from "@core";
import { Badge, Button, LoadError } from "@ui";
import { useMonth } from "./api";
import { monthOfRange, type Month } from "./model";
import { keyOf, type Open } from "./publish";
import { ReportDoc } from "./ReportDoc";

type Pick = { on: Set<string>; set: (keys: string[], on: boolean) => void };

/** 한 반의 한 달: 학생마다 줄인 성적표. 누르면 고르고, 고른 것만 인쇄된다. 제목을 누르면 그 달 모두 */
export function Shelf({ m, student, pick, opened }: { m: Month; student?: string; pick: Pick; /** 학생과 학부모에게 공개한 것 */ opened: Map<string, Open> }) {
  const q = useMonth(m.classId, m.month), r = q.data;
  const list = r?.students.filter((s) => !student || s.id === student) ?? [], gone = r ? [...opened.values()].filter((o) => keyOf(o.m, "") === keyOf(m, "") && (!student || o.student === student) && !list.some((s) => s.id === o.student)) : []; // 공개한 뒤 명단에서 빠진 학생
  const keys = [...list.map((s) => s.id), ...gone.map((o) => o.student)].map((id) => keyOf(m, id));
  const all = keys.length > 0 && keys.every((k) => pick.on.has(k));
  if (q.isError && !r) return <LoadError onRetry={() => void q.refetch()} />;
  return (
    <section className="shelf">
      <label className="when">
        <input type="checkbox" checked={all} disabled={!keys.length} onChange={() => pick.set(keys, !all)} />
        <Mark on={all} />{r && `${monthOfRange(r.from, r.to)} ${r.class.name}`}
      </label>
      <div className="row">
        {r ? list.map((s) => {
          const k = keyOf(m, s.id), on = pick.on.has(k);
          return <Tile key={k} name={s.name_ko} open={opened.get(k)} on={on} onPick={() => pick.set([k], !on)}><ReportDoc r={r} student={s.id} /></Tile>;
        }).concat(gone.map((o) => { const k = keyOf(m, o.student), on = pick.on.has(k); return <Tile key={k} name={o.name} open={o} on={on} onPick={() => pick.set([k], !on)} gone />; })) : [0, 1, 2].map((i) => <div key={i} className="tile"><div className="cut" /></div>)}
      </div>
    </section>
  );
}

const Mark = ({ on }: { on: boolean }) => <span aria-hidden className={clsx("mark", on && "on")}>{on && <Check size={14} strokeWidth={3.5} />}</span>;

function Tile({ name, open, on, onPick, gone, children }: { name: string; open?: Open; on: boolean; onPick: () => void; /** 보여 줄 자료 없이 거두기만 할 수 있다 */ gone?: boolean; children?: React.ReactNode }) {
  const [big, setBig] = useState(false), close = () => setBig(false);
  useLayer(big, close);
  useEffect(() => {
    if (!big) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [big]);
  return (
    <div className={clsx("tile", on && "on", big && "big", gone && "gone")}>
      <div className="cut">{children}</div>
      {!big && <label className="hit"><input type="checkbox" checked={on} aria-label={name} onChange={onPick} /><Mark on={on} /></label>}
      {!gone && <Button variant="text" className="see" aria-label={big ? "닫기" : `${name} 크게`} onClick={() => setBig(!big)}>{big ? <X /> : <Maximize2 />}</Button>}
      <p className="who">{name}{open && <Badge tone={open.stale ? "warning" : "success"}>{open.stale ? "공개 뒤 바뀜" : "공개됨"}</Badge>}</p>
    </div>
  );
}
