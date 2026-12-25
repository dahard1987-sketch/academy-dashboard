"use client";
import { useState } from "react";
import clsx from "clsx";
import { ArrowLeftRight, ChevronDown, Keyboard, Layers, ListChecks, Play, Star, TextCursorInput } from "lucide-react";
import { mdLabel, today } from "@core";
import { setStar, type CardState, type Dir, type Mode, type Run, type VocabCard, type VocabSet } from "@features/vocab";
import { examplesOf, modeLabel } from "./engine";
import { Speak } from "./Speak";

type Scope = "all" | "learning" | "star";
const MODES: { mode: Mode; icon: typeof Layers }[] = [
  { mode: "flash", icon: Layers }, { mode: "choice", icon: ListChecks }, { mode: "typing", icon: Keyboard }, { mode: "example", icon: TextCursorInput },
];
const dLeft = (date: string) => Math.round((Date.parse(date) - Date.parse(today())) / 864e5);

/** 세트 화면: 시험까지 남은 날, 남은 단어, 이어 하기나 시작, 학습 방식, 접힌 단어 목록 */
export function SetView({ set, cards, state, stars, open, onStart, onResume, onStarred }: {
  set: VocabSet; cards: VocabCard[]; state: CardState[]; stars: string[]; open: Run[];
  onStart: (mode: Mode, dir: Dir, ids: string[]) => void; onResume: (r: Run) => void; onStarred: () => void;
}) {
  const [dir, setDir] = useState<Dir>("en");
  const [scope, setScope] = useState<Scope>("all");
  const [list, setList] = useState(false);
  const [starred, setStarred] = useState(() => new Set(stars));
  const st = new Map(state.map((s) => [s.card_id, s]));
  const known = cards.filter((c) => st.get(c.id)?.status === "known").length;
  const learning = cards.filter((c) => st.get(c.id)?.status === "learning").length;
  const left = cards.filter((c) => st.get(c.id)?.status !== "known").map((c) => c.id);
  const ids = cards.filter((c) => scope === "all" || (scope === "star" ? starred.has(c.id) : st.get(c.id)?.status !== "known")).map((c) => c.id);
  const exIds = ids.filter((id) => examplesOf(cards.find((c) => c.id === id)!).length);
  const books = [...new Set(set.days.map((d) => d.vocab_books?.title ?? ""))];
  const d = dLeft(set.date);
  const resume = open[0];

  const toggle = async (id: string) => {
    const on = !starred.has(id);
    setStarred((s) => { const n = new Set(s); if (on) n.add(id); else n.delete(id); return n; });
    try { await setStar(id, on); onStarred(); } catch { setStarred((s) => { const n = new Set(s); if (on) n.delete(id); else n.add(id); return n; }); }
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 py-4">
      <div className="flex flex-col gap-1">
        <span className="text-sm text-foreground-light">{books.join(", ")}</span>
        <h1 className="text-2xl font-semibold text-foreground">{set.days.map((x) => x.title).join(", ")}</h1>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1 rounded-xl border border-default bg-surface-100 p-4">
          <span className="text-sm text-foreground-light">{mdLabel(set.date)} 시험</span>
          <span className={clsx("tabular text-3xl font-semibold", d >= 0 && d <= 2 ? "text-warning" : "text-foreground")}>
            {d > 0 ? `D-${d}` : d === 0 ? "오늘" : `D+${-d}`}
          </span>
        </div>
        <div className="flex flex-col gap-1 rounded-xl border border-default bg-surface-100 p-4">
          <span className="text-sm text-foreground-light">남은 단어</span>
          <span className="tabular text-3xl font-semibold text-foreground">{left.length}<span className="text-lg font-normal text-foreground-lighter">/{cards.length}</span></span>
          <div className="mt-1 flex h-1.5 overflow-hidden rounded-full bg-surface-300">
            <div className="bg-success" style={{ width: `${(known / cards.length) * 100}%` }} />
            <div className="bg-warning" style={{ width: `${(learning / cards.length) * 100}%` }} />
          </div>
        </div>
      </div>

      {resume ? (
        <button type="button" onClick={() => onResume(resume)} className="flex h-14 items-center gap-3 rounded-xl bg-brand px-5 text-white hover:bg-brand-hover">
          <Play size={18} fill="currentColor" /><span className="font-medium">이어 하기</span><span className="text-white/80">{modeLabel[resume.mode as Mode]}</span>
          <span className="tabular ml-auto text-white/80">{(resume.state as { known?: string[] } | null)?.known?.length ?? 0}/{resume.cards.length}</span>
        </button>
      ) : (
        <button type="button" onClick={() => onStart("flash", dir, left.length ? left : cards.map((c) => c.id))}
          className="flex h-14 items-center gap-3 rounded-xl bg-brand px-5 text-white hover:bg-brand-hover">
          <Play size={18} fill="currentColor" /><span className="font-medium">{left.length ? "시작" : "다시 보기"}</span><span className="text-white/80">{modeLabel.flash}</span>
          <span className="tabular ml-auto text-white/80">{left.length || cards.length}</span>
        </button>
      )}

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-default bg-surface-100 p-0.5 text-sm">
            {(["all", "learning", "star"] as Scope[]).map((s) => (
              <button key={s} type="button" onClick={() => setScope(s)}
                className={clsx("inline-flex h-8 items-center gap-1 rounded-md px-3", scope === s ? "bg-surface-300 font-medium text-foreground" : "text-foreground-light")}>
                {s === "all" ? "전체" : s === "learning" ? "모르는 것" : <><Star size={13} />{starred.size}</>}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => setDir(dir === "en" ? "ko" : "en")} aria-label="앞면 바꾸기"
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-default bg-surface-100 px-3 text-sm text-foreground">
            {dir === "en" ? "영어" : "한국어"}<ArrowLeftRight size={14} className="text-foreground-lighter" />{dir === "en" ? "한국어" : "영어"}
          </button>
          <span className="tabular ml-auto text-sm text-foreground-lighter">{ids.length}</span>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {MODES.map(({ mode, icon: Icon }) => {
            const use = mode === "example" ? exIds : ids;
            return (
              <button key={mode} type="button" disabled={!use.length} onClick={() => onStart(mode, mode === "typing" || mode === "example" ? "ko" : dir, use)}
                className="flex h-24 flex-col items-center justify-center gap-2 rounded-xl border border-default bg-surface-100 text-foreground transition-colors hover:border-brand hover:text-brand disabled:opacity-40">
                <Icon size={22} /><span className="text-sm font-medium">{modeLabel[mode]}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-xl border border-default bg-surface-100">
        <button type="button" onClick={() => setList(!list)} aria-expanded={list}
          className="flex h-12 w-full items-center gap-2 px-4 text-sm font-medium text-foreground">
          단어 목록<span className="tabular text-foreground-lighter">{cards.length}</span>
          <ChevronDown size={16} className={clsx("ml-auto text-foreground-lighter transition-transform", list && "rotate-180")} />
        </button>
        {list && (
          <ul className="divide-y divide-border border-t border-default">
            {cards.map((c) => {
              const s = st.get(c.id);
              return (
                <li key={c.id} className="flex items-center gap-3 px-3 py-2">
                  <button type="button" onClick={() => void toggle(c.id)} aria-label="별표" aria-pressed={starred.has(c.id)}
                    className={clsx("inline-flex size-8 shrink-0 items-center justify-center rounded-md", starred.has(c.id) ? "text-warning" : "text-foreground-muted hover:text-foreground-light")}>
                    <Star size={16} fill={starred.has(c.id) ? "currentColor" : "none"} />
                  </button>
                  <span className={clsx("size-1.5 shrink-0 rounded-full", s?.status === "known" ? "bg-success" : s ? "bg-warning" : "bg-surface-300")} />
                  <span lang="en" className="w-40 shrink-0 font-medium text-foreground">{c.word}</span>
                  <span className="min-w-0 flex-1 text-sm text-foreground-light">{c.meaning}</span>
                  <Speak card={c} />
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
