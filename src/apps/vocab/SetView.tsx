"use client";
import { useState } from "react";
import clsx from "clsx";
import { ArrowLeftRight, Keyboard, Layers, ListChecks, Play, Star } from "lucide-react";
import { mdLabel } from "@core";
import { setStar, type CardState, type Dir, type Mode, type Run, type VocabCard, type VocabSet } from "@features/vocab";
import { modeLabel } from "./engine";
import { Speak } from "./Speak";

type Scope = "all" | "learning" | "star";
const MODES: { mode: Mode; icon: typeof Layers }[] = [{ mode: "flash", icon: Layers }, { mode: "choice", icon: ListChecks }, { mode: "typing", icon: Keyboard }];

/** 세트 화면: 진도, 이어 하기, 모드, 단어 목록 */
export function SetView({ set, cards, state, stars, open, onStart, onResume, onStarred }: {
  set: VocabSet; cards: VocabCard[]; state: CardState[]; stars: string[]; open: Run[];
  onStart: (mode: Mode, dir: Dir, ids: string[]) => void; onResume: (r: Run) => void; onStarred: () => void;
}) {
  const [dir, setDir] = useState<Dir>("en");
  const [scope, setScope] = useState<Scope>("all");
  const [starred, setStarred] = useState(() => new Set(stars));
  const st = new Map(state.map((s) => [s.card_id, s]));
  const known = cards.filter((c) => st.get(c.id)?.status === "known").length;
  const learning = cards.filter((c) => st.get(c.id)?.status === "learning").length;
  const ids = cards.filter((c) => scope === "all" || (scope === "star" ? starred.has(c.id) : st.get(c.id)?.status !== "known")).map((c) => c.id);
  const books = [...new Set(set.days.map((d) => d.vocab_books?.title ?? ""))];

  const toggle = async (id: string) => {
    const on = !starred.has(id);
    setStarred((s) => { const n = new Set(s); if (on) n.add(id); else n.delete(id); return n; });
    try { await setStar(id, on); onStarred(); } catch { setStarred((s) => { const n = new Set(s); if (on) n.delete(id); else n.add(id); return n; }); }
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 py-4">
      <div className="flex flex-col gap-1">
        <span className="text-sm text-foreground-light">{mdLabel(set.date)} {books.join(", ")}</span>
        <h1 className="text-2xl font-semibold text-foreground">{set.days.map((d) => d.title).join(", ")}</h1>
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex h-2.5 overflow-hidden rounded-full bg-surface-300">
          <div className="bg-success" style={{ width: `${(known / cards.length) * 100}%` }} />
          <div className="bg-warning" style={{ width: `${(learning / cards.length) * 100}%` }} />
        </div>
        <div className="flex gap-5 text-sm tabular">
          <span className="text-success">알고 있음 {known}</span>
          <span className="text-warning">학습 중 {learning}</span>
          <span className="ml-auto text-foreground-lighter">{cards.length}</span>
        </div>
      </div>
      {open.map((r) => {
        const s = r.state as { known?: string[] } | null;
        return (
          <button key={r.id} type="button" onClick={() => onResume(r)}
            className="flex h-14 items-center gap-3 rounded-xl bg-brand px-5 text-white hover:bg-brand-hover">
            <Play size={18} fill="currentColor" /><span className="font-medium">{modeLabel[r.mode as Mode]}</span>
            <span className="tabular ml-auto text-white/80">{s?.known?.length ?? 0}/{r.cards.length}</span>
          </button>
        );
      })}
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
      <div className="grid grid-cols-3 gap-3">
        {MODES.map(({ mode, icon: Icon }) => (
          <button key={mode} type="button" disabled={!ids.length} onClick={() => onStart(mode, mode === "typing" ? "ko" : dir, ids)}
            className="flex h-24 flex-col items-center justify-center gap-2 rounded-xl border border-default bg-surface-100 text-foreground transition-colors hover:border-brand hover:text-brand disabled:opacity-40">
            <Icon size={22} /><span className="text-sm font-medium">{modeLabel[mode]}</span>
          </button>
        ))}
      </div>
      <ul className="divide-y divide-border rounded-xl border border-default bg-surface-100">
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
    </div>
  );
}
