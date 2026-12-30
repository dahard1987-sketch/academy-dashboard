"use client";
import { useState } from "react";
import clsx from "clsx";
import { ArrowRight, Check, CheckCheck, RotateCcw, SlidersHorizontal, Star } from "lucide-react";
import { today } from "@core";
import { minutesLabel, perCard, type Pace } from "@features/study";
import { DueChip } from "@features/todo";
import { FocusButton } from "@apps/shell";
import { dayNames, isTrial, nextStep, setStar, trialStar, type CardState, type Dir, type Mode, type Run, type Step, type VocabCard, type VocabSet } from "@features/vocab";
import { examplesOf } from "./engine";
import { modeLabel } from "@features/vocab";
import { hasAudio } from "./ListenQuiz";
import { ModeIcon } from "./ModeIcon";
import { MyReset } from "./MyReset";
import { PathSteps } from "./PathBar";
import { againFor, type Verbs } from "./plan";
import { usePrefs } from "./prefs";
import { Preview } from "./Preview";
import { VerbList, WordList } from "./WordList";

type Scope = "all" | "learning" | "star";
const MODES: Mode[] = ["flash", "choice", "typing", "example", "listen"];
const runDone = (r: Run) => (r.state as { known?: string[] } | null)?.known?.length ?? 0;

/** 세트 화면: 학습 길과 시작 버튼, 미리보기 카드, 자유 학습(전체 범위), 외움 수, 접힌 목록 */
export function SetView({ set, cards, verbs, state, stars, open, steps, pace, busy, onStaff, onReset, onStep, onStart, onResume }: {
  set: VocabSet; cards: VocabCard[]; verbs: Verbs; state: CardState[]; stars: string[]; open: Run[]; steps: Step[]; pace: Pace; busy: boolean;
  onStaff?: (kind: "reset" | "pass") => void; /** 학생만: 초기화한 뒤 */ onReset?: () => void; onStep: () => void;
  onStart: (mode: Mode, dir: Dir, ids: string[]) => void; onResume: (r: Run) => void;
}) {
  const { face } = usePrefs();
  const [scope, setScope] = useState<Scope>("all");
  const [opts, setOpts] = useState(false);
  const [starred, setStarred] = useState(() => new Set(stars));
  const st = new Map(state.map((s) => [s.card_id, s]));
  const known = cards.filter((c) => st.get(c.id)?.status === "known").length;
  const review = againFor(cards, { now: [], past: [] }, state); // 뜻이 겹쳐 쓰기로 못 내는 카드는 예문이나 객관식으로
  const ids = cards.filter((c) => scope === "all" || (scope === "star" ? starred.has(c.id) : st.get(c.id)?.status !== "known")).map((c) => c.id);
  const byId = new Map(cards.map((c) => [c.id, c]));
  const next = nextStep(steps);
  const left = steps.reduce((a, s) => a + s.left * perCard(s.mode, pace), 0);
  const verbIds = [...verbs.now, ...verbs.past].map((c) => c.id);

  const toggle = async (id: string) => {
    const on = !starred.has(id);
    const flip = (add: boolean) => setStarred((s) => { const n = new Set(s); if (add) n.add(id); else n.delete(id); return n; });
    flip(on);
    if (isTrial(set.id)) return trialStar(set.id, id, on);
    try { await setStar(id, on); } catch { flip(!on); }
  };
  const go = (mode: Mode) => {
    const r = open.find((x) => x.mode === mode);
    if (r) return onResume(r);
    const use = mode === "irregular" ? verbIds : mode === "example" ? ids.filter((id) => examplesOf(byId.get(id)!).length) : mode === "listen" ? ids.filter((id) => hasAudio(byId.get(id)!)) : ids;
    if (use.length) onStart(mode, mode === "flash" ? "en" : mode === "choice" ? (face === "ko" ? "ko" : "en") : "ko", use);
  };
  const modes = MODES.filter((m) => (m === "example" ? cards.some((c) => examplesOf(c).length) : m === "listen" ? cards.some(hasAudio) : true));
  const tool = "inline-flex h-9 items-center gap-1.5 rounded-lg border border-default bg-surface-100 px-3 text-foreground-light hover:text-foreground";

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 py-2 lg:max-w-none">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:items-start lg:gap-8">
      <div className="flex min-w-0 flex-col gap-6">
      <section className="flex flex-col gap-6 rounded-3xl border border-default bg-surface-100 p-5 shadow-sm sm:p-7">
        <div className="flex items-center gap-3">
          {set.date >= today() && <DueChip due={set.date} />}
          <h1 className="min-w-0 truncate text-2xl font-extrabold text-foreground lg:text-3xl">{dayNames(set.days)}</h1>
          <FocusButton className="-mr-2 ml-auto" />
        </div>
        {steps.length > 0 && <PathSteps steps={steps} now={next?.mode} onPick={onStep} />}
        {next ? (
          <button type="button" onClick={onStep} disabled={busy}
            className="inline-flex h-16 items-center gap-3 rounded-2xl bg-brand px-5 text-white transition hover:bg-brand-hover active:scale-[0.98] disabled:opacity-60 motion-reduce:transform-none">
            <ModeIcon mode={next.mode} size={24} /><span className="flex-1 text-left text-lg font-bold lg:text-xl">{modeLabel[next.mode]}</span>
            <span className="tabular text-sm opacity-85">{minutesLabel(left)}</span><ArrowRight size={20} />
          </button>
        ) : steps.length > 0 && (
          <span className="inline-flex h-16 items-center justify-center gap-2 rounded-2xl bg-success/10 text-lg font-bold text-success-600"><Check size={22} strokeWidth={3} />완료</span>
        )}
      </section>

      <Preview cards={ids.length ? ids.map((id) => byId.get(id)!) : cards} starred={starred} onStar={(id) => void toggle(id)} />
      </div>

      <div className="flex min-w-0 flex-col gap-6">
      <section className="flex flex-col gap-3">
        <div className="flex items-center">
          <h2 className="text-lg font-bold text-foreground">자유 학습</h2>
          <button type="button" onClick={() => setOpts(!opts)} aria-label="설정" aria-expanded={opts}
            className={clsx("ml-auto inline-flex size-9 items-center justify-center rounded-lg hover:bg-surface-200", opts ? "text-brand" : "text-foreground-lighter")}><SlidersHorizontal size={17} /></button>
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
            {onStaff && (
              <span className="ml-auto inline-flex gap-2">
                <button type="button" onClick={() => onStaff("reset")} className={tool}><RotateCcw size={14} />리셋</button>
                <button type="button" onClick={() => onStaff("pass")} className={tool}><CheckCheck size={14} />통과</button>
              </span>
            )}
          </div>
        )}
        <div className="grid grid-cols-3 gap-2.5">
          {(verbIds.length ? [...modes, "irregular" as const] : modes).map((mode) => {
            const r = open.find((x) => x.mode === mode);
            return (
              <button key={mode} type="button" onClick={() => go(mode)} disabled={busy}
                className="relative flex h-[4.75rem] flex-col items-center justify-center gap-1.5 rounded-2xl border border-default bg-surface-100 text-sm font-bold lg:h-28 lg:gap-2.5 lg:text-lg text-foreground transition duration-150 hover:border-brand active:scale-95 motion-reduce:transform-none">
                <span className="text-brand-600"><ModeIcon mode={mode} size={22} /></span>{modeLabel[mode]}
                {r && <span className="tabular absolute -top-2 right-2 rounded-full bg-brand px-1.5 text-[11px] font-bold leading-[18px] text-white">{runDone(r)}/{r.cards.length}</span>}
              </button>
            );
          })}
        </div>
      </section>

      <section className="flex flex-col gap-3 rounded-2xl border border-default bg-surface-100 px-5 py-4">
        <div className="flex min-h-10 items-center gap-3">
          <span className="tabular text-[15px] font-semibold text-foreground-light">외움 <b className="text-lg text-foreground">{known}</b> / {cards.length}</span>
          {review && (
            <button type="button" onClick={() => onStart(review.mode, review.dir, review.cards)} disabled={busy}
              className="ml-auto inline-flex h-10 items-center gap-2 rounded-xl bg-brand/10 px-4 text-sm font-bold text-brand-600 hover:bg-brand/20">
              <ModeIcon mode={review.mode} />복습<span className="tabular">{review.weak}</span>
            </button>
          )}
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-surface-300"><div className="h-full rounded-full bg-success" style={{ width: `${(known / Math.max(1, cards.length)) * 100}%` }} /></div>
        {onReset && (state.length > 0 || steps.some((s) => s.opened)) && <MyReset test={set.id} onDone={onReset} />}
      </section>
      </div>
      </div>

      {verbs.now.length > 0 && <VerbList cards={verbs.now} />}
      <WordList cards={cards} starred={starred} onStar={(id) => void toggle(id)} />
    </div>
  );
}
