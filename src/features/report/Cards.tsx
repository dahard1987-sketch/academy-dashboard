import { useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronRight, FileText } from "lucide-react";
import { firstLoad, to } from "@core";
import { BackLink, Button, EmptyState, LoadError } from "@ui";
import { monthOfRange } from "./model";
import { useCard, useCardList, type CardRow } from "./publish";
import { ReportDoc } from "./ReportDoc";

const monthName = (d: string) => monthOfRange(d, d);

/** 학생과 학부모 첫 화면의 성적표 줄. 공개된 것이 없으면 아무것도 그리지 않는다 */
export function CardRows({ user, student, frame }: { user: string; student: string; frame: (rows: React.ReactNode) => React.ReactNode }) {
  const q = useCardList(user, student);
  if (q.isError) return frame(<LoadError onRetry={() => void q.refetch()} />);
  if (firstLoad(q) || !q.data?.length) return null;
  return frame(
    <ul className="divide-y">
      {q.data.map((c) => (
        <li key={`${c.class_id}|${c.month}`}>
          <Link href={to.report({ student, class: c.class_id, month: c.month.slice(0, 7) })} className="flex min-h-14 items-center gap-3 px-5 py-3 hover:bg-surface-200">
            <FileText size={18} className="text-foreground-lighter" /><span className="font-medium text-foreground">{monthName(c.month)}</span>
            <span className="text-sm text-foreground-lighter">{c.classes?.name}</span><ChevronRight size={18} className="ml-auto text-foreground-lighter" />
          </Link>
        </li>
      ))}
    </ul>);
}

/** 학생 본인이나 자녀의 성적표 한 장. 화면에도 인쇄에도 고른 한 장만 그린다. 좁은 화면에서는 폭에 맞춰 줄인다 */
export function FamilyReport({ user, student, classId, month, back }: { user: string; student: string; classId: string; month: string; back: string }) {
  const q = useCardList(user);
  const [at, setAt] = useState([student, classId, month].join("|"));
  const box = useRef<HTMLDivElement>(null), [zoom, setZoom] = useState(1);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setZoom(Math.min(1, el.clientWidth / (210 * 96 / 25.4)));
    const o = new ResizeObserver(fit);
    fit(); o.observe(el);
    return () => o.disconnect();
  }, []);
  const cards = firstLoad(q) || q.isError ? [] : q.data ?? [], id = (c: CardRow) => [c.student_id, c.class_id, c.month.slice(0, 7)].join("|");
  // 주소에 적힌 것이 내 것이 아니거나 거두어졌으면 다른 것을 대신 보이지 않는다
  const card = at === "||" ? cards[0] : cards.find((c) => id(c) === at);
  const one = useCard(user, card), r = one.isError || firstLoad(one) ? null : one.data?.body;
  const kids = new Set(cards.map((c) => c.student_id)).size > 1;
  return (
    <div className="ho-root">
      <div className="ho-bar">
        <BackLink href={back}>←</BackLink>
        {cards.length > 0 && (
          <select aria-label="성적표" value={card ? id(card) : ""} onChange={(e) => setAt(e.target.value)}>
            {!card && <option value="" />}
            {cards.map((c) => <option key={id(c)} value={id(c)}>{[kids && c.students?.name_ko, monthName(c.month), c.classes?.name].filter(Boolean).join(" ")}</option>)}
          </select>
        )}
        <span className="sp" />
        <Button className="primary" onClick={() => window.print()} disabled={!r}>인쇄</Button>
      </div>
      {(q.isError || one.isError) && <LoadError onRetry={() => { void q.refetch(); if (card) void one.refetch(); }} />}
      {!q.isError && !firstLoad(q) && !card && <EmptyState title="성적표 없음" />}
      <div ref={box} className="family" style={{ "--fit": zoom } as React.CSSProperties}>{card && r && <ReportDoc key={id(card)} r={r} student={card.student_id} />}</div>
    </div>
  );
}
