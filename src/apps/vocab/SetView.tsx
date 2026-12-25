"use client";
import { useState } from "react";
import clsx from "clsx";
import { ArrowLeftRight, CheckCheck, ChevronDown, RotateCcw, SlidersHorizontal, Star } from "lucide-react";
import { today } from "@core";
import { setStar, type CardState, type Dir, type Mode, type Run, type VocabCard, type VocabSet } from "@features/vocab";
import { examplesOf, modeLabel } from "./engine";
import { Speak } from "./Speak";
import { hasAudio } from "./ListenQuiz";
import { ModeIcon } from "./ModeIcon";
import { Preview } from "./Preview";
import { displayMeaning } from "./senses";

type Scope = "all" | "learning" | "star";
const MODES: Mode[] = ["flash", "choice", "typing", "example", "listen"];
const dLeft = (date: string) => Math.round((Date.parse(date) - Date.parse(today())) / 864e5);
const runDone = (r: Run) => (r.state as { known?: string[] } | null)?.known?.length ?? 0;

/** 세트 화면: 제목과 D-n, 학습 방식, 미리보기 카드, 복습과 외움, 접힌 단어 목록 */
export function SetView({ set, cards, state, stars, open, onStaff, onStart, onResume, onStarred }: {
  set: VocabSet; cards: VocabCard[]; state: CardState[]; stars: string[]; open: Run[]; onStaff?: (kind: "reset" | "pass") => void;
  onStart: (mode: Mode, dir: Dir, ids: string[]) => void; onResume: (r: Run) => void; onStarred: () => void;
}) {
  const [dir, setDir] = useState<Dir>("en");
  const [scope, setScope] = useState<Scope>("all");
  const [opts, setOpts] = useState(false);
  const [list, setList] = useState(false);
  const [starred, setStarred] = useState(() => new Set(stars));
  const st = new Map(state.map((s) => [s.card_id, s]));
  const known = cards.filter((c) => st.get(c.id)?.status === "known").length;
  const debt = cards.filter((c) => (st.get(c.id)?.debt ?? 0) > 0).map((c) => c.id);
  const ids = cards.filter((c) => scope === "all" || (scope === "star" ? starred.has(c.id) : st.get(c.id)?.status !== "known")).map((c) => c.id);
  const byId = new Map(cards.map((c) => [c.id, c]));
  const d = dLeft(set.date);

  const toggle = async (id: string) => {
    const on = !starred.has(id);
    setStarred((s) => { const n = new Set(s); if (on) n.add(id); else n.delete(id); return n; });
    try { await setStar(id, on); onStarred(); } catch { setStarred((s) => { const n = new Set(s); if (on) n.delete(id); else n.add(id); return n; }); }
  };
  const go = (mode: Mode) => {
    const r = open.find((x) => x.mode === mode);
    if (r) return onResume(r);
    const use = mode === "example" ? ids.filter((id) => examplesOf(byId.get(id)!).length) : mode === "listen" ? ids.filter((id) => hasAudio(byId.get(id)!)) : ids;
    if (use.length) onStart(mode, mode === "flash" || mode === "choice" ? dir : "ko", use);
  };

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 py-4">
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-bold text-foreground">{set.days.map((x) => x.title).join(", ")}</h1>
        <span className={clsx("tabular rounded-lg px-2.5 py-1 text-sm font-bold", d >= 0 && d <= 2 ? "bg-brand/10 text-brand" : "bg-surface-200 text-foreground-light")}>
          {d > 0 ? `D-${d}` : d === 0 ? "D-day" : `D+${-d}`}
        </span>
        <button type="button" onClick={() => setOpts(!opts)} aria-label="설정" aria-expanded={opts}
          className={clsx("ml-auto inline-flex size-9 items-center justify-center rounded-lg hover:bg-surface-200", opts ? "text-brand" : "text-foreground-lighter")}>
          <SlidersHorizontal size={17} />
        </button>
      </div>

      {opts && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <div className="inline-flex rounded-lg border border-default bg-surface-100 p-0.5">
            {(["all", "learning", "star"] as Scope[]).map((s) => (
              <button key={s} type="button" onClick={() => setScope(s)}
                className={clsx("inline-flex h-8 items-center gap-1 rounded-md px-3", scope === s ? "bg-brand/10 font-semibold text-brand" : "text-foreground-light")}>
                {s === "all" ? "전체" : s === "learning" ? "남은 것" : <><Star size={13} />{starred.size}</>}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => setDir(dir === "en" ? "ko" : "en")} aria-label="앞면 바꾸기"
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-default bg-surface-100 px-3 text-foreground">
            {dir === "en" ? "영어" : "한국어"}<ArrowLeftRight size={14} className="text-foreground-lighter" />{dir === "en" ? "한국어" : "영어"}
          </button>
          {onStaff && (
            <span className="ml-auto inline-flex gap-2">
              <button type="button" onClick={() => onStaff("reset")}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-default bg-surface-100 px-3 text-foreground-light hover:text-foreground">
                <RotateCcw size={14} />리셋
              </button>
              <button type="button" onClick={() => onStaff("pass")}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-default bg-surface-100 px-3 text-foreground-light hover:text-foreground">
                <CheckCheck size={14} />통과
              </button>
            </span>
          )}
        </div>
      )}

      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {MODES.map((mode) => {
          const r = open.find((x) => x.mode === mode);
          return (
            <button key={mode} type="button" onClick={() => go(mode)}
              className="relative flex h-14 items-center justify-center gap-2 rounded-xl border border-default bg-surface-100 text-[15px] font-bold text-foreground transition-colors hover:border-brand">
              <span className="text-brand"><ModeIcon mode={mode} /></span>{modeLabel[mode]}
              {r && <span className="tabular absolute -top-2 right-2 rounded-full bg-brand px-1.5 text-[11px] font-bold leading-[18px] text-white">{runDone(r)}/{r.cards.length}</span>}
            </button>
          );
        })}
      </div>

      <Preview cards={ids.length ? ids.map((id) => byId.get(id)!) : cards} dir={dir} starred={starred} onStar={(id) => void toggle(id)} />

      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          {debt.length > 0 && (
            <button type="button" onClick={() => onStart("typing", "ko", debt)}
              className="inline-flex h-12 items-center gap-2 rounded-xl bg-brand px-5 font-bold text-white hover:bg-brand-hover">
              <ModeIcon mode="typing" />복습<span className="tabular">{debt.length}</span>
            </button>
          )}
          <span className="tabular ml-auto text-[15px] font-semibold text-foreground-light">외움 <b className="text-lg text-foreground">{known}</b> / {cards.length}</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-surface-300"><div className="h-full bg-success" style={{ width: `${(known / cards.length) * 100}%` }} /></div>
      </div>

      <div className="border-t border-default">
        <button type="button" onClick={() => setList(!list)} aria-expanded={list}
          className="flex h-12 w-full items-center gap-2 text-[15px] font-bold text-foreground">
          단어 목록<span className="tabular font-semibold text-foreground-lighter">{cards.length}</span>
          <ChevronDown size={18} className={clsx("ml-auto text-foreground-lighter transition-transform", list && "rotate-180")} />
        </button>
        {list && (
          <ul className="divide-y divide-border rounded-xl border border-default bg-surface-100">
            {cards.map((c) => (
              <li key={c.id} className="flex items-center gap-3 px-3 py-2">
                <span lang="en" className="w-40 shrink-0 font-semibold text-foreground">{c.word}</span>
                <span className="min-w-0 flex-1 text-sm text-foreground-light">{displayMeaning(c.meaning)}</span>
                <Speak card={c} />
                <button type="button" onClick={() => void toggle(c.id)} aria-label="별표" aria-pressed={starred.has(c.id)}
                  className={clsx("inline-flex size-9 shrink-0 items-center justify-center rounded-full", starred.has(c.id) ? "text-warning" : "text-foreground-muted hover:text-foreground-light")}>
                  <Star size={16} fill={starred.has(c.id) ? "currentColor" : "none"} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
