"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { changed, queryClient, to, useLayer } from "@core";
import { LoadError } from "@ui";
import { NO_PACE, perCard, usePace } from "@features/study";
import { isPart, isTrial, mixFor, openPhase, trialForget, typeable, vocabKeys, staffProgress, startRun, useSet, weave, type Course, type Dir, type Mode, type Result, type Run, type StepMode } from "@features/vocab";
import { shuffle } from "./engine";
import { cardsOf, courseFor, nowOf, type SetData } from "./course";
import { againFor, kindOf, pathRun, runFor, stateMap, targetsFor } from "./plan";
import { prefs, syncPrefs, unmute } from "./prefs";
import { fullUnique, rangeIndex } from "@features/vocab";
import { prepare } from "./speech";
import { SetView } from "./SetView";
import type { Takeoff } from "./assemble";
import { Intro } from "./Intro";
import { Study } from "./Study";
import { Done } from "./Done";

/** step이 있으면 학습 길의 단계, 없으면 자유 학습. no: 몇 번째 묶음, mix: 그 회차에 섞은 앞 묶음 단어 */
type Turn = { run: Run; step?: StepMode; no?: number; mix?: string[] };
type View = { kind: "set" } | ({ kind: "intro"; step: StepMode; count: number } & Turn) | ({ kind: "study"; from?: Takeoff } & Turn)
  | ({ kind: "done"; results: Result[]; whole: boolean } & Turn);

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
  const course = useMemo(() => data && courseFor(data), [data]);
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

  /** 다음 단계 시작(하던 회차가 있으면 이어서). 홈에서 막 돌아와 캐시가 옛것일 수 있어 최신 상태를 읽고 정한다. after: 방금 끝낸 묶음의 회차. 그 묶음이 끝났으면 묶음 전체의 결과를 먼저 */
  const startNext = (after?: Turn) => once(async (show) => {
    // 못 읽었으면 멈춘다: 옛 자료로 고르면 방금 끝낸 단계를 또 낸다
    const got = await q.refetch();
    if (got.isError) throw got.error;
    let d = got.data, c = d && courseFor(d), now = c && nowOf(c, pace);
    if (after && now?.no !== after.no) {
      const part = c?.parts[after.no! - 1], first = (id: string) => !d!.confused.has(id);
      show({ ...after, kind: "done", whole: true, results: (part?.ids ?? []).map((card) => ({ card, known: true, hard: !first(card), first: first(card) })) });
      return;
    }
    if (!d || !c || !now) { show({ kind: "set" }); return; }
    const step = now.mode, dir = now.steps.find((s) => s.mode === step)!.dir;
    if (step === "again") {
      const a = againFor(d.cards, d.verbs, d.state, d.confused)!;
      show({ kind: "intro", run: pathRun(d.open, "final", a, a.cards, new Set(cardsOf(d).map((x) => x.id))) ?? await startRun(crypto.randomUUID(), test, a.mode, a.dir, shuffle(a.cards)), step, count: a.weak });
      return;
    }
    // 묶음은 세 단계를 앞에서부터 하나씩 모두 연다(뒤 단계만 열리면 앞 단계는 건너뛴 것으로 본다). 쓰기는 빠진 카드가 있으면 다시
    const phases = [...d.phases], fresh = (mode: StepMode) => {
      const row = phases.find((p) => p.mode === mode);
      return !row || (mode === "typing" && !targetsFor("typing", d!.cards, d!.verbs, d!.state).every((id) => row.targets.includes(id)));
    };
    for (const s of c.steps) if (s.mode !== "again" && (now.no ? isPart(s.mode) : s.mode === step) && fresh(s.mode)) {
      const row = await openPhase(test, s.mode, s.dir, targetsFor(s.mode, d.cards, d.verbs, d.state)), at = phases.findIndex((p) => p.mode === s.mode);
      if (at < 0) phases.push(row); else phases[at] = row;
    }
    d = { ...d, phases }; c = courseFor(d); now = nowOf(c, pace);
    // 다른 기기에서 방금 끝낸 단계
    if (now?.mode !== step) { await changed.records(); show({ kind: "set" }); return; }
    const begin = (left: string[], mix: string[] = []) => startRun(crypto.randomUUID(), test, step, dir, weave(step !== "flash" || prefs().shuffle ? shuffle(left) : left, mix));
    const alive = new Set(cardsOf(d).map((x) => x.id)), row = phases.find((p) => p.mode === step)!, all = row.targets.filter((id) => alive.has(id) && !row.solved.includes(id));
    if (!now.no || !isPart(step)) { show({ kind: "intro", run: pathRun(d.open, "part", { mode: step, dir }, all, alive) ?? await begin(all), step, count: all.length }); return; }
    const part = c.parts[c.at], left = part.left[step], old = all.length > left.length ? runFor(d.open.filter((r) => !kindOf(r) && !!(r.state as { known?: string[] } | null)?.known), { mode: step, dir }, all) : undefined;
    if (old) { show({ kind: "intro", run: old, step, count: all.length }); return; } // 끊기 전에 하던 큰 회차
    const mix = mixFor(c, step, d.confused, new Set(typeable(d.cards).map((x) => x.id)), stateMap(d.state));
    const run = pathRun(d.open, "part", { mode: step, dir }, left, new Set(c.parts.slice(0, c.at + 1).flatMap((p) => p.ids))) ?? await begin(left, mix);
    show({ kind: "intro", run, step, count: run.cards.length, no: now.no, mix: run.cards.filter((id) => !part.ids.includes(id)) });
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
  const next = course ? nowOf(course, pace) : undefined;
  /** 자유 학습에서 이어 할 회차. 학습 길에서 하던 것은 뺀다 */
  const free = (data?.open ?? []).filter((r) => kindOf(r) === "free" || (!kindOf(r) && !onPath(data!, course!, r)));
  /** 묶음의 한 단계를 끝까지 했으면 그 묶음의 다음 단계로, 묶음이 끝났으면 묶음 결과로. mine: 풀 때의 turn(그사이 나갔으면 화면을 바꾸지 않는다) */
  const finished = async (v: Turn, results: Result[], whole: boolean, mine: number) => {
    await changed.records();
    if (turn.current !== mine) return;
    if (v.no && whole) await startNext(v); else setView({ kind: "done", results, whole, ...v });
  };
  const mine = turn.current;
  const auto = useRef(!!go);
  useEffect(() => { if (auto.current && data) { auto.current = false; if (next) void startNext(); } }); // 열자마자 한 번

  const begin = useCallback((from?: Takeoff) => setView((v) => (v.kind === "intro" ? { kind: "study", run: v.run, step: v.step, no: v.no, mix: v.mix, from } : v)), []);

  if (q.isError && !data) return <LoadError onRetry={() => void q.refetch()} />;
  if (q.isLoading || (go && view.kind === "set" && (auto.current ? !!next : busy))) return <div className="h-40 animate-pulse rounded-3xl bg-surface-200" />;
  // 없거나 볼 수 없는 단어시험: 막다른 화면 대신 첫 화면으로 가는 길
  if (!data || !course) return (
    <div className="flex flex-col items-center gap-3 py-16 text-foreground-light">
      <span>없는 단어시험</span>
      <Link href={staff ? to.wordbook() : to.studentHome()} className="text-sm font-semibold text-brand hover:underline">{staff ? "단어장" : "홈"}</Link>
    </div>
  );

  if (view.kind === "intro") return <Intro key={view.run.id} course={course} no={view.no} mode={view.step} count={view.count} left={view.count * perCard(view.step, pace)} onGo={begin} />;
  if (view.kind === "study") return (
    <Study key={view.run.id} run={view.run} cards={view.run.mode === "irregular" ? all : data.cards} levels={data.state} user={student} pace={pace} step={view.step} from={view.from} no={view.no ? `${view.no}/${course.parts.length}` : undefined} mix={view.mix} steps={view.step && ((view.no && course.parts[view.no - 1]?.steps) || course.steps)} onExit={back} onConflict={back}
      onDone={(results, whole) => finished({ run: view.run, step: view.step, no: view.no, mix: view.mix }, results, whole, mine)} />
  );
  if (view.kind === "done") return (
    <Done results={view.results} whole={view.whole} mode={view.run.mode as Mode} step={view.step} part={view.no} course={view.step && course} now={next} busy={busy} error={error}
      student={staff ? undefined : student} current={`vocab:${test}`} onNext={() => void startNext()} onBack={back}
      onRetry={(ids) => void start(view.run.mode as Mode, view.run.dir as Dir, ids)} />
  );
  return (
    <>
      {error && <p className="mb-2 text-sm text-destructive">{error}</p>}
      <SetView set={data.set} cards={data.cards} verbs={data.verbs} state={data.state} stars={data.stars} open={free} course={course} now={next} busy={busy}
        onStaff={staff ? (kind) => { setError(null); void staffProgress(test, kind, data.cards.map((c) => c.id)).then(() => changed.records(), (e: Error) => setError(e.message)); } : undefined}
        onReset={staff ? undefined : () => setError(null)}
        onStep={() => { setDirect(false); void startNext(); }} onStart={(m, d, ids) => { setDirect(false); void start(m, d, ids); }} onResume={(run) => { setDirect(false); if (run.mode === "listen") unmute(); setView({ kind: "study", run }); }} />
    </>
  );
}

/** 표시가 저장되기 전의 회차도 학습 길에서 하던 것이면 알아본다 */
function onPath(d: SetData, c: Course, r: Run) {
  const a = againFor(d.cards, d.verbs, d.state, d.confused);
  if (a && runFor([r], a, a.cards)) return true;
  const p = c.parts[c.at], s = p?.steps.find((x) => x.left);
  return !!s && isPart(s.mode) && !!pathRun([r], "part", { mode: s.mode, dir: s.dir }, p.left[s.mode], new Set(c.parts.slice(0, c.at + 1).flatMap((x) => x.ids)));
}
