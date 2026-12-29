"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { changed, queryClient, to, useLayer } from "@core";
import { LoadError } from "@ui";
import { NO_PACE, perCard, usePace } from "@features/study";
import { isTrial, nextStep, openPhase, trialForget, vocabKeys, staffProgress, startRun, stepsOf, TAKE, useSet, type Dir, type Mode, type Result, type Run, type PathMode, type StepMode } from "@features/vocab";
import { shuffle } from "./engine";
import { againFor, runFor, targetsFor, weakOf } from "./plan";
import { prefs, syncPrefs, unmute } from "./prefs";
import { fullUnique, rangeIndex } from "@features/vocab";
import { prepare } from "./speech";
import { SetView } from "./SetView";
import type { Takeoff } from "./assemble";
import { Intro } from "./Intro";
import { Study } from "./Study";
import { Done } from "./Done";

/** step이 있으면 학습 길의 단계, 없으면 자유 학습 */
type View = { kind: "set" } | { kind: "intro"; run: Run; step: StepMode; count: number } | { kind: "study"; run: Run; step?: StepMode; from?: Takeoff }
  | { kind: "done"; results: Result[]; whole: boolean; run: Run; step?: StepMode };

type SetData = NonNullable<ReturnType<typeof useSet>["data"]>;
const cardsOf = (d: SetData) => [...d.cards, ...d.verbs.now, ...d.verbs.past];
function stepsFor(d: SetData) {
  const ids = new Set(cardsOf(d).map((c) => c.id));
  const plan = (m: PathMode) => targetsFor(m, d.cards, d.verbs, d.state).length;
  return stepsOf(d.phases, { typing: targetsFor("typing", d.cards, d.verbs, d.state), unknown: plan("flash"), examples: plan("example"), verbs: d.verbs.now.length + Math.min(d.verbs.past.length, TAKE.verbsPast), weak: weakOf(d.cards, d.verbs, d.state).length }, (id) => ids.has(id));
}

/** 단어 학습: 세트 화면 → 단계 시작 → 풀이 → 완료 → 다음 단계. go면 열자마자 다음 단계.
 *  시험 번호가 음수면(trialOf) 직원이 Day 하나를 기록 없이 해 보는 것.
 *  교직원(staff)도 학생처럼 진도가 쌓이고, 리셋과 통과를 쓸 수 있다 */
export function Learn({ test, student, user, staff, go }: { test: number; student: string; /** 로그인 계정(설정 저장) */ user: string; staff?: boolean; go?: boolean }) {
  const q = useSet(test, student);
  const pace = usePace(student).data ?? NO_PACE;
  const [view, setView] = useState<View>({ kind: "set" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const data = q.data;
  const all = useMemo(() => (data ? cardsOf(data) : []), [data]);
  const steps = useMemo(() => (data ? stepsFor(data) : []), [data]);
  useEffect(() => { void prepare(all); }, [all]);

  useEffect(() => { void syncPrefs(user); }, [user]);
  useEffect(() => { if (isTrial(test)) return () => { trialForget(test); queryClient.removeQueries({ queryKey: vocabKeys.set(test, student) }); }; }, [test, student]);

  // 세트에서 시작한 풀이는 뒤로가기로 세트로. 홈에서 곧장 들어온 풀이(go)는 들어온 홈으로
  const [direct, setDirect] = useState(!!go);
  /** 세트로 나가면 하나 는다. 그 전에 보낸 요청의 답이 늦게 와도 화면을 바꾸지 않게 */
  const turn = useRef(0);
  const back = useCallback(() => { turn.current++; void changed.records(); setDirect(false); setView({ kind: "set" }); }, []);
  useLayer(view.kind !== "set" && !direct, back);
  /** 한 번에 하나만 시작한다(두 번 눌러 회차가 둘 생기지 않게) */
  const lock = useRef(false);
  const once = async (job: (show: (v: View) => void) => Promise<void>) => {
    if (lock.current) return;
    const mine = turn.current;
    lock.current = true; setBusy(true); setError(null);
    try { await job((v) => { if (turn.current === mine) setView(v); }); } catch (e) { setError((e as Error).message); setView({ kind: "set" }); }
    lock.current = false; setBusy(false);
  };

  /** 다음 단계 시작(하던 회차가 있으면 이어서). 홈에서 막 돌아와 캐시가 옛것일 수 있어 최신 상태를 읽고 정한다 */
  const startNext = () => once(async (show) => {
    const d = (await q.refetch()).data ?? data;
    const step = d && nextStep(stepsFor(d));
    if (!d || !step) { show({ kind: "set" }); return; }
    if (step.mode === "again") {
      const a = againFor(d.cards, d.verbs, d.state)!;
      show({ kind: "intro", run: runFor(d.open, a, a.cards) ?? await startRun(crypto.randomUUID(), test, a.mode, a.dir, shuffle(a.cards)), step: "again", count: a.weak });
      return;
    }
    const alive = new Set(cardsOf(d).map((c) => c.id));
    const mode = step.mode;
    const plan = targetsFor(mode, d.cards, d.verbs, d.state), old = d.phases.find((p) => p.mode === mode);
    const phase = old && (mode !== "typing" || plan.every((id) => old.targets.includes(id))) ? old : await openPhase(test, mode, step.dir, plan);
    const solved = new Set(phase.solved), left = phase.targets.filter((id) => alive.has(id) && !solved.has(id));
    // 다른 기기에서 방금 끝낸 단계
    if (!left.length) { await changed.records(); show({ kind: "set" }); return; }
    const run = runFor(d.open, { mode, dir: step.dir }, left) ?? await startRun(crypto.randomUUID(), test, mode, step.dir, mode !== "flash" || prefs().shuffle ? shuffle(left) : left);
    show({ kind: "intro", run, step: mode, count: left.length });
  });
  const start = (mode: Mode, dir: Dir, picked: string[]) => once(async (show) => {
    if (!data) return;
    if (mode === "listen") unmute(); // 듣기를 골랐으면 듣겠다는 뜻
    // 뜻 보고 영어 문제: 범위 안에서 전체 뜻으로도 답이 하나로 안 정해지는 카드는 뺀다
    const ix = rangeIndex(data.cards), byId = new Map(data.cards.map((c) => [c.id, c]));
    const ids = mode === "typing" || (mode === "choice" && dir === "ko") ? picked.filter((id) => byId.has(id) && fullUnique(byId.get(id)!, ix)) : picked;
    if (!ids.length) return;
    show({ kind: "study", run: await startRun(crypto.randomUUID(), test, mode, dir, mode !== "flash" || prefs().shuffle ? shuffle(ids) : ids) });
  });
  const next = nextStep(steps), again = data && againFor(data.cards, data.verbs, data.state);
  /** 자유 학습에서 이어 할 회차. 틀린 단어 단계에서 하던 것은 뺀다 */
  const free = (data?.open ?? []).filter((r) => !again || !runFor([r], again, again.cards));
  const auto = useRef(!!go);
  useEffect(() => { if (auto.current && data) { auto.current = false; if (next) void startNext(); } }); // 열자마자 한 번

  const begin = useCallback((from?: Takeoff) => setView((v) => (v.kind === "intro" ? { kind: "study", run: v.run, step: v.step, from } : v)), []);

  if (q.isError && !data) return <LoadError onRetry={() => void q.refetch()} />;
  if (q.isLoading || (go && view.kind === "set" && (auto.current ? !!next : busy))) return <div className="h-40 animate-pulse rounded-3xl bg-surface-200" />;
  // 없거나 볼 수 없는 단어시험: 막다른 화면 대신 첫 화면으로 가는 길
  if (!data) return (
    <div className="flex flex-col items-center gap-3 py-16 text-foreground-light">
      <span>없는 단어시험</span>
      <Link href={staff ? to.wordbook() : to.studentHome()} className="text-sm font-semibold text-brand hover:underline">{staff ? "단어장" : "홈"}</Link>
    </div>
  );

  if (view.kind === "intro") return <Intro steps={steps} mode={view.step} count={view.count} left={view.count * perCard(view.step, pace)} onGo={begin} />;
  if (view.kind === "study") return (
    <Study key={view.run.id} run={view.run} cards={view.run.mode === "irregular" ? all : data.cards} levels={data.state} user={student} pace={pace} step={view.step} from={view.from} steps={view.step && steps} onExit={back} onConflict={back}
      onDone={async (results, whole) => { await changed.records(); setView((v) => (v.kind === "study" && v.run.id === view.run.id ? { kind: "done", results, whole, run: v.run, step: v.step } : v)); }} />
  );
  if (view.kind === "done") return (
    <Done results={view.results} whole={view.whole} mode={view.run.mode as Mode} step={view.step} steps={view.step && steps} pace={pace} busy={busy} error={error}
      student={staff ? undefined : student} current={`vocab:${test}`} onNext={() => void startNext()} onBack={back}
      onRetry={(ids) => void start(view.run.mode as Mode, view.run.dir as Dir, ids)} />
  );
  return (
    <>
      {error && <p className="mb-2 text-sm text-destructive">{error}</p>}
      <SetView set={data.set} cards={data.cards} verbs={data.verbs} state={data.state} stars={data.stars} open={free} steps={steps} pace={pace} busy={busy}
        onStaff={staff ? (kind) => { setError(null); void staffProgress(test, kind, data.cards.map((c) => c.id)).then(() => changed.records(), (e: Error) => setError(e.message)); } : undefined}
        onReset={staff ? undefined : () => setError(null)}
        onStep={() => { setDirect(false); void startNext(); }} onStart={(m, d, ids) => { setDirect(false); void start(m, d, ids); }} onResume={(run) => { setDirect(false); if (run.mode === "listen") unmute(); setView({ kind: "study", run }); }} />
    </>
  );
}
