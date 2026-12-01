"use client";
import clsx from "clsx";
import { useState } from "react";
import { DAYS, NOW, SUBJECT_LABEL, Session, classOf, fmt, roomOf } from "@/lib/mock";
import { subjectTint } from "@/lib/subject";
export { subjectTint };


/* ───────── 오늘 타임라인 (signature: '지금' 선) ───────── */
export function DayTimeline({ list, from = 14, to = 22, nowMin = NOW.minutes }: { list: Session[]; from?: number; to?: number; nowMin?: number }) {
  const span = (to - from) * 60;
  const pct = (m: number) => ((m - from * 60) / span) * 100;
  const hours = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const sorted = [...list].sort((a, b) => a.start - b.start);
  return (
    <div className="scrollbar-none -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <div className="relative min-w-[640px] pb-1 pt-6">
        {/* 눈금 */}
        {hours.map((h) => (
          <div key={h} className="absolute bottom-0 top-0 border-l border-border-muted" style={{ left: `${pct(h * 60)}%` }}>
            <span className="tabular absolute -top-0 left-1 text-[11px] text-foreground-muted">{h}</span>
          </div>
        ))}
        {/* 블록 */}
        <div className="relative h-[68px]">
          {sorted.map((x) => {
            const c = classOf(x.classId);
            const t = subjectTint[c.subject];
            const past = x.end <= nowMin;
            const live = x.start <= nowMin && nowMin < x.end;
            return (
              <div key={x.id}
                className={clsx("absolute top-0 z-[1] flex h-full flex-col justify-center overflow-hidden rounded-md border px-2.5", t.block, past && "opacity-45", live && "ring-2 ring-brand ring-offset-1 ring-offset-surface-100")}
                style={{ left: `${pct(x.start)}%`, width: `calc(${pct(x.end) - pct(x.start)}% - 3px)` }}>
                <p className="truncate text-[13px] font-medium text-foreground">{c.name}</p>
                <p className="tabular truncate text-[12px] text-foreground-light">{fmt(x.start)}–{fmt(x.end)} · {roomOf(x.roomId).name}</p>
              </div>
            );
          })}
        </div>
        {/* 지금 선 */}
        {nowMin > from * 60 && nowMin < to * 60 && (
          <div className="pointer-events-none absolute bottom-0 top-4 w-0" style={{ left: `${pct(nowMin)}%` }} aria-label={`현재 ${fmt(nowMin)}`}>
            <div className="absolute bottom-0 top-2 -ml-px w-[2px] bg-brand" />
            <span className="tabular absolute -top-1 -translate-x-1/2 rounded bg-brand px-1.5 py-0.5 text-[11px] font-bold text-white">{fmt(nowMin)}</span>
          </div>
        )}
      </div>
    </div>
  );
}

/* ───────── 주간 시간표 ───────── */
export function WeekGrid({
  list, from = 9, to = 22, conflicts, onSelect, selectedId, onEmptyClick,
}: {
  list: Session[]; from?: number; to?: number; conflicts?: Set<string>;
  onSelect?: (s: Session) => void; selectedId?: string; onEmptyClick?: (day: number, minutes: number) => void;
}) {
  const H = 46; // px per hour
  const hours = Array.from({ length: to - from }, (_, i) => from + i);
  const [mobileDay, setMobileDay] = useState(NOW.day);
  return (
    <>
      {/* 데스크톱/태블릿 */}
      <div className="hidden md:block">
        <div className="grid border-b border-border" style={{ gridTemplateColumns: `48px repeat(${DAYS.length}, minmax(0,1fr))` }}>
          <div />
          {DAYS.map((d, i) => (
            <div key={d} className={clsx("py-2 text-center text-[13px] font-medium", i === NOW.day ? "text-brand-600" : "text-foreground-light")}>
              {d}{i === NOW.day && <span className="ml-1 text-[11px] font-bold">오늘</span>}
            </div>
          ))}
        </div>
        <div className="relative grid" style={{ gridTemplateColumns: `48px repeat(${DAYS.length}, minmax(0,1fr))`, height: hours.length * H }}>
          <div className="relative">
            {hours.map((h, i) => (
              <span key={h} className="tabular absolute right-2 -translate-y-1/2 text-[11px] text-foreground-muted" style={{ top: i * H }}>{i === 0 ? "" : `${h}:00`}</span>
            ))}
          </div>
          {DAYS.map((d, di) => (
            <div key={d}
              className={clsx("relative overflow-hidden border-l border-border-muted", di === NOW.day && "bg-brand-200", onEmptyClick && "cursor-copy")}
              onClick={(e) => {
                if (!onEmptyClick || e.target !== e.currentTarget) return;
                const y = e.clientY - e.currentTarget.getBoundingClientRect().top;
                onEmptyClick(di, from * 60 + Math.floor(y / H) * 60);
              }}>
              {hours.map((h, i) => <div key={h} className="pointer-events-none absolute inset-x-0 border-t border-border-muted" style={{ top: i * H }} />)}
              {pack(list.filter((x) => x.day === di && x.end > from * 60 && x.start < to * 60)).map(({ s: x, lane, lanes }) => (
                <Block key={x.id} s={x} top={((Math.max(x.start, from * 60) - from * 60) / 60) * H} height={((Math.min(x.end, to * 60) - Math.max(x.start, from * 60)) / 60) * H}
                  lane={lane} lanes={lanes}
                  conflict={conflicts?.has(x.id)} selected={selectedId === x.id} onClick={onSelect ? () => onSelect(x) : undefined} />
              ))}
              {di === NOW.day && (
                <div className="pointer-events-none absolute inset-x-0 z-10 h-[2px] bg-brand" style={{ top: ((NOW.minutes - from * 60) / 60) * H }}>
                  <span className="absolute -left-1 -top-[3px] h-2 w-2 rounded-full bg-brand" />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* 모바일: 요일 선택 + 리스트 */}
      <div className="md:hidden">
        <div className="scrollbar-none -mx-1 flex gap-1 overflow-x-auto px-1 pb-3">
          {DAYS.map((d, i) => {
            const n = list.filter((x) => x.day === i).length;
            return (
              <button key={d} onClick={() => setMobileDay(i)}
                className={clsx("flex h-14 w-12 shrink-0 flex-col items-center justify-center rounded-md border text-[13px] font-medium",
                  mobileDay === i ? "border-brand bg-brand-300 text-brand-600" : "border-border text-foreground-light")}>
                {d}
                <span className="tabular mt-0.5 text-[11px] font-medium text-foreground-lighter">{n ? `${n}개` : "–"}</span>
              </button>
            );
          })}
        </div>
        <ul className="space-y-2">
          {list.filter((x) => x.day === mobileDay).sort((a, b) => a.start - b.start).map((x) => (
            <li key={x.id}><SessionRow s={x} conflict={conflicts?.has(x.id)} onClick={onSelect ? () => onSelect(x) : undefined} /></li>
          ))}
          {list.filter((x) => x.day === mobileDay).length === 0 && (
            <li className="rounded-md border border-dashed border-border px-4 py-6 text-center text-sm text-foreground-lighter">이 날은 수업이 없습니다.</li>
          )}
        </ul>
      </div>
    </>
  );
}

/** 같은 요일에 시간이 겹치는 수업을 나란히 배치 */
function pack(items: Session[]) {
  const sorted = [...items].sort((a, b) => a.start - b.start || b.end - a.end);
  const out: { s: Session; lane: number; lanes: number }[] = [];
  let group: { s: Session; lane: number }[] = [];
  let groupEnd = -1;
  const flush = () => {
    const n = Math.max(1, ...group.map((g) => g.lane + 1));
    group.forEach((g) => out.push({ ...g, lanes: n }));
    group = [];
  };
  for (const s of sorted) {
    if (s.start >= groupEnd && group.length) flush();
    const laneEnds: number[] = [];
    group.forEach((g) => { laneEnds[g.lane] = Math.max(laneEnds[g.lane] ?? 0, g.s.end); });
    let lane = laneEnds.findIndex((e) => e <= s.start);
    if (lane === -1) lane = laneEnds.length;
    group.push({ s, lane });
    groupEnd = Math.max(groupEnd, s.end);
  }
  if (group.length) flush();
  return out;
}

function Block({ s, top, height, conflict, selected, onClick, lane = 0, lanes = 1 }: { s: Session; top: number; height: number; conflict?: boolean; selected?: boolean; onClick?: () => void; lane?: number; lanes?: number }) {
  const c = classOf(s.classId);
  const t = subjectTint[c.subject];
  const Tag = onClick ? "button" : "div";
  return (
    <Tag onClick={onClick}
      className={clsx(
        "absolute z-[1] overflow-hidden rounded-md border px-1.5 py-1 text-left transition-shadow",
        conflict ? "border-destructive bg-destructive-200" : t.block,
        selected && "ring-2 ring-brand",
        onClick && "hover:shadow-xs",
      )}
      style={{ top: top + 1, height: height - 2, left: `calc(${(lane / lanes) * 100}% + 2px)`, width: `calc(${100 / lanes}% - 4px)` }}>
      <p className="truncate text-[12px] font-medium leading-4 text-foreground">{c.name}</p>
      <p className="tabular truncate text-[11px] leading-4 text-foreground-light">{fmt(s.start)}–{fmt(s.end)}</p>
      <p className={clsx("truncate text-[11px] leading-4", conflict ? "font-medium text-destructive-600" : "text-foreground-lighter")}>{roomOf(s.roomId).name}{conflict && " · 중복"}</p>
    </Tag>
  );
}

export function SessionRow({ s, conflict, onClick, showDay }: { s: Session; conflict?: boolean; onClick?: () => void; showDay?: boolean }) {
  const c = classOf(s.classId);
  const t = subjectTint[c.subject];
  const Tag = onClick ? "button" : "div";
  return (
    <Tag onClick={onClick}
      className={clsx("flex w-full items-center gap-3 rounded-md border bg-surface-100 px-3 py-2 text-left",
        conflict ? "border-destructive" : "border-border", onClick && "hover:bg-surface-200")}>
      <div className="tabular w-[52px] shrink-0 text-[13px] font-medium leading-tight">
        {showDay && <span className="block text-[11px] font-medium text-foreground-lighter">{DAYS[s.day]}요일</span>}
        {fmt(s.start)}
        <span className="block text-[12px] font-normal text-foreground-lighter">{fmt(s.end)}</span>
      </div>
      <span className={clsx("h-2 w-2 shrink-0 rounded-full", t.dot)} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{c.name}</p>
        <p className="truncate text-[12px] text-foreground-lighter">{SUBJECT_LABEL[c.subject]} · {roomOf(s.roomId).name}{conflict && <span className="font-medium text-destructive-600"> · 강의실 중복</span>}</p>
      </div>
    </Tag>
  );
}
