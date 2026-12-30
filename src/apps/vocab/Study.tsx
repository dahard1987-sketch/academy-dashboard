"use client";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { Clock3, X } from "lucide-react";
import { minutesLabel, perCard, useClock, type Pace } from "@features/study";
import type { CardState, Mode, Result, Run, Step, StepMode, VocabCard } from "@features/vocab";
import { addTime, arrange, examplesOf, flashSort, isDone, markMuted, meet, quizAnswer, timeOf } from "./engine";
import { touchDown, type Takeoff } from "./assemble";
import { useRun } from "./useRun";
import { briefOf, modeLabel, rangeIndex, typeable } from "@features/vocab";
import { Flash } from "./Flash";
import { Choice, Judged, Typing } from "./Quiz";
import { ExampleQuiz } from "./ExampleQuiz";
import { HearSwitch, hasAudio, ListenQuiz } from "./ListenQuiz";
import { Fill, PathBar } from "./PathBar";
import { useMuted } from "./prefs";
import { onType, readySfx } from "./sfx";
import { cue } from "./speech";
import { FocusButton } from "@apps/shell";
import { SoundMenu } from "./SoundMenu";
import { Streak } from "./Streak";
import { VerbQuiz } from "./VerbQuiz";

/** 한 회차 풀이. 다 하거나 그만두면 onDone(결과, 끝까지 했는지). steps가 있으면 학습 길의 한 단계(묶음이면 그 묶음의 단계만).
 *  no: 몇 번째 묶음. mix: 사이에 섞은 앞 묶음 단어 */
export function Study({ run, cards, levels, user, pace, step: at, from, steps, no, mix, onDone, onExit, onConflict }: {
  run: Run; cards: VocabCard[]; levels: CardState[]; user: string; pace: Pace; step?: StepMode; /** 시작 화면의 픽토그램 */ from?: Takeoff; steps?: Step[]; no?: string; mix?: string[];
  onDone: (r: Result[], whole: boolean) => Promise<void>; onExit: () => void; onConflict: () => void;
}) {
  const byId = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);
  const alive = useMemo(() => new Set(cards.map((c) => c.id)), [cards]);
  const { state, latest, record, show, finish, saveError, retry } = useRun(run, user, alive, Object.fromEntries(levels.filter((s) => s.debt > 0).map((s) => [s.card_id, s.last_at])), onConflict, mix, at ? (at === "again" ? "final" : "part") : "free");
  const ending = useRef(false);
  useEffect(readySfx, []);
  // 끝내기를 누르면 더 풀지 않는다. 실패해도 "저장 다시"만: 응답만 잃었으면 서버에는 이미 끝난 회차다
  const [stopping, setStopping] = useState<"busy" | "failed">();
  const quiet = useMuted();
  // 연속 정답(낱말카드 빼고). 이 화면에만, 저장하지 않는다
  const [streak, setStreak] = useState(0);
  const mode = run.mode as Mode;
  const dir = mode === "choice" ? (run.dir as "en" | "ko") : "ko";
  const total = run.cards.length;
  const done = state.known.length;
  const card = byId.get(state.queue[0]);
  const turn = `${card?.id}-${state.answered}`;
  const clock = useClock(turn);
  const upcoming = byId.get(state.queue[1]);
  useEffect(() => { cue(card); cue(upcoming); }, [card, upcoming]); // 소리가 바로 나오게 다음 문제 것까지 받아 둔다
  const ears = useRef(false); // 이 문제를 듣고 푸는지. 채점한 뒤에는 소리를 켜고 꺼도 바뀌지 않는다
  const [answered, setAnswered] = useState(""); // 채점까지 끝난 문제(아직 화면에 있음)
  const counted = useRef(0); // 이 문제에서 이미 더한 시간
  useEffect(() => { counted.current = 0; }, [turn]);
  /** 지금 문제에 쓴 시간 중 아직 안 더한 만큼을 더한 상태 */
  const timed = (id: string) => { const ms = clock(), add = ms - counted.current; counted.current = ms; return addTime(latest(), id, add); };
  // 익힌 만큼 뜻을 줄인다: 단계 0이나 부채가 있거나 이 회차에서 틀렸으면 전체, 1은 일부, 2부터 하나
  const ix = useMemo(() => rangeIndex(cards), [cards]);
  /** 뜻을 보고 답이 하나로 정해지는 카드. 예문이 빠진 카드를 쓰기로 바꿔 내도 되는지 본다 */
  const spellable = useMemo(() => new Set(typeable(cards).map((c) => c.id)), [cards]);
  const lv = useMemo(() => new Map(levels.map((s) => [s.card_id, s])), [levels]);
  const stepOf = (id: string) => { const s = lv.get(id); return s?.debt || state.misses[id] ? 0 : s?.level ?? 0; };
  const [step] = useMemo(() => [card ? stepOf(card.id) : 0], [turn]); // eslint-disable-line react-hooks/exhaustive-deps -- 채점한 순간 문제 글이 바뀌지 않게
  /** 객관식 보기도 정답 카드와 같은 만큼 줄인다(길이로 정답이 드러나지 않게) */
  const brief = useCallback((c: VocabCard) => briefOf(c, ix, step, run.id + c.id, dir === "ko"), [ix, step, run.id, dir]);

  const typed = mode !== "flash" && mode !== "choice";
  useEffect(() => { if (!typed) return; const d = document.documentElement.dataset; d.typing = ""; return () => { delete d.typing; }; }, [typed]);
  // 픽토그램이 첫 문제로 변한다. 첫 문제 카드는 옆에서 들어오지 않는다
  const root = useRef<HTMLDivElement>(null), [first] = useState(state.answered);
  useLayoutEffect(() => { if (from && root.current) return touchDown(from, root.current, at ?? mode, mode); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const end = async () => {
    if (ending.current) return;
    ending.current = true; setStopping("busy");
    const whole = isDone(latest());
    const r = await finish();
    if (r) await onDone(r.results, whole);
    ending.current = false; setStopping("failed");
  };

  const finished = isDone(state) || !card;
  useEffect(() => { if (finished) void end(); }, [finished]); // eslint-disable-line react-hooks/exhaustive-deps

  if (finished || stopping) {
    return (
      <div className="flex min-h-[50dvh] items-center justify-center">
        {stopping === "failed" ? <button type="button" onClick={() => void end()} className="rounded-2xl bg-brand px-5 py-3 font-bold text-white">저장 다시</button>
          : <span className="size-6 animate-spin rounded-full border-2 border-brand border-t-transparent" />}
      </div>
    );
  }

  if (answered !== turn) ears.current = mode === "listen" && !quiet && hasAudio(card);
  const listen = ears.current;
  /** 채점 순간: 결과를 바로 남긴다. 듣기 회차에서 소리 없이 푼 카드는 단계가 덜 오른다 */
  const judged = (ok: boolean) => {
    setAnswered(turn);
    setStreak((n) => (ok ? n + 1 : 0));
    const s = timed(card.id);
    record(quizAnswer(mode === "listen" && !listen ? markMuted(s, card.id) : s, card.id, ok));
  };
  /** 다음 문제로. 정답을 읽은 시간까지 더한다 */
  const next = () => { record(timed(card.id)); show(); };

  const now = timeOf(state);
  const here = steps?.find((s) => s.mode === at);
  const live = here && steps!.map((s) => (s === here ? at === "again" ? { ...s, total, left: total - done } : { ...s, total: s.total - s.left + total, left: total - done } : s));
  const left = (total - done) * perCard(mode, pace, { ms: now.solvedMs, cards: now.solved })
    + (steps ?? []).filter((s) => s !== here).reduce((a, s) => a + s.left * perCard(s.mode, pace), 0);
  const small = clsx("tabular", typed ? "touch:inline" : "");
  return (
    <div ref={root} data-landing={(from && state.answered === first) || undefined}
      className={clsx("mx-auto flex min-h-[calc(var(--screen,100dvh)-9rem)] w-full max-w-5xl flex-col gap-6 pb-24 pt-2", typed && "touch:min-h-0 touch:gap-3 touch:pb-4 touch:pt-0 touch:has-[[data-continue]]:pb-24")}>
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <button type="button" onClick={onExit} aria-label="세트로" className="-ml-2 inline-flex size-10 items-center justify-center rounded-full text-foreground-light hover:bg-surface-200"><X size={20} /></button>
          {live ? <PathBar steps={live} now={at} className="flex-1" streak={streak} /> : (
            <div className="h-3 flex-1 rounded-full bg-surface-300">
              <Fill at={done / total} tone="bg-brand" streak={streak} />
            </div>
          )}
          <Streak n={streak} />
          <span className={clsx("hidden text-sm font-bold text-foreground-light", small)}>{done}/{total}</span>
          {mode !== "flash" && <SoundMenu />}
          {!steps && <button type="button" onClick={() => void end()} className="inline-flex h-9 shrink-0 items-center rounded-full border border-default bg-surface-100 px-3.5 text-sm font-bold text-foreground hover:bg-surface-200">끝내기</button>}
          <FocusButton className="-mr-2" />
        </div>
        <div className={clsx("flex h-6 items-center gap-3 text-sm font-bold big:text-base", typed && "touch:hidden")}>
          {no && <span className="tabular rounded-full bg-brand/10 px-2 text-brand-600">{no}</span>}
          <span className="text-foreground">{modeLabel[at ?? mode]}</span>
          <span className="tabular text-foreground-light">{done}/{total}</span>
          <span className="tabular ml-auto inline-flex items-center gap-1 text-foreground-light" aria-label="남은 시간"><Clock3 size={15} />{minutesLabel(left)}</span>
        </div>
      </div>
      {saveError && <button type="button" onClick={() => void retry()} className="self-start rounded-md border border-destructive/40 px-2 py-1 text-xs text-destructive">저장 안 됨</button>}
      <Judged value={judged}>
      {/* 쓰는 문제는 손으로 누르는 기기에서 위로 붙인다: 자판이 열리고 닫혀도 카드가 제자리 */}
      <div onInput={onType} className={clsx("flex flex-1 flex-col justify-center", typed && "touch:justify-start")}>
        {mode === "flash" && <Flash card={card} next={byId.get(state.queue[1])} turn={state.answered} onSort={(k) => { record(flashSort(timed(card.id), card.id, k)); show(); }}
          onMix={(on) => { record(arrange(latest(), on, cards.map((c) => c.id))); show(); }} />}
        {mode === "choice" && <Choice key={turn} card={card} pool={cards} dir={dir} onAnswer={next} brief={brief} />}
        {mode === "typing" && <Typing key={turn} card={card} dir={dir} onAnswer={next} brief={brief} />}
        {mode === "example" && (examplesOf(card).length ? <ExampleQuiz key={turn} card={card} onAnswer={next} />
          : spellable.has(card.id) ? <Typing key={turn} card={card} dir="ko" onAnswer={next} brief={brief} />
          : <Choice key={turn} card={card} pool={cards} dir="en" onAnswer={next} brief={brief} />)}
        {mode === "irregular" && <VerbQuiz key={turn} card={card} fresh={!lv.get(card.id)?.level && !state.met?.includes(card.id)} onAnswer={next}
          onMet={() => { record(meet(timed(card.id), card.id)); show(); }} />}
        {mode === "listen" && (listen ? <ListenQuiz key={turn} card={card} onAnswer={next} />
          : <div className="flex flex-col gap-4"><Typing key={`${turn}-q`} card={card} dir="ko" onAnswer={next} brief={brief} />{quiet && hasAudio(card) && <HearSwitch off={answered === turn} />}</div>)}
      </div>
      </Judged>
    </div>
  );
}
