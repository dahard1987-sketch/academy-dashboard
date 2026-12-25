"use client";
import { useCallback, useState } from "react";
import Link from "next/link";
import { to } from "@core";
import { LoadError } from "@ui";
import { staffProgress, startRun, useInvalidateVocab, useSet, type Dir, type Mode, type Result, type Run } from "@features/vocab";
import { shuffle } from "./engine";
import { fullUnique, rangeIndex } from "./senses";
import { SetView } from "./SetView";
import { Study } from "./Study";
import { Done } from "./Done";

type View = { kind: "set" } | { kind: "study"; run: Run } | { kind: "done"; results: Result[]; run: Run };

/** 단어 학습: 세트 화면 → 풀이 → 완료. 교직원(staff)도 학생처럼 진도가 쌓이고, 리셋과 통과를 쓸 수 있다 */
export function Learn({ test, student, staff }: { test: number; student: string; staff?: boolean }) {
  const q = useSet(test, student);
  const refresh = useInvalidateVocab();
  const [view, setView] = useState<View>({ kind: "set" });
  const [error, setError] = useState<string | null>(null);
  const back = useCallback(() => { void refresh(); setView({ kind: "set" }); }, [refresh]);
  const conflict = useCallback(() => { void refresh(); setView({ kind: "set" }); }, [refresh]);

  if (q.isError) return <LoadError onRetry={() => void q.refetch()} />;
  if (q.isLoading) return <div className="h-40 animate-pulse rounded-xl bg-surface-200" />;
  // 없거나 볼 수 없는 단어시험: 막다른 화면 대신 첫 화면으로 가는 길
  if (!q.data) return (
    <div className="flex flex-col items-center gap-3 py-16 text-foreground-light">
      <span>없는 단어시험</span>
      <Link href={staff ? to.wordbook() : to.studentHome()} className="text-sm font-semibold text-brand hover:underline">{staff ? "단어장" : "홈"}</Link>
    </div>
  );
  const { set, cards, state, stars, open } = q.data;

  const start = async (mode: Mode, dir: Dir, all: string[]) => {
    setError(null);
    // 뜻 보고 영어 문제: 범위 안에서 전체 뜻으로도 답이 하나로 안 정해지는 카드는 뺀다
    const ix = rangeIndex(cards), byId = new Map(cards.map((c) => [c.id, c]));
    const ids = mode === "typing" || (mode === "choice" && dir === "ko") ? all.filter((id) => byId.has(id) && fullUnique(byId.get(id)!, ix)) : all;
    if (!ids.length) return;
    try {
      const cardsOrder = mode === "flash" ? ids : shuffle(ids);
      const run = await startRun(crypto.randomUUID(), test, mode, dir, cardsOrder);
      setView({ kind: "study", run });
    } catch (e) { setError((e as Error).message); }
  };

  if (view.kind === "study") return (
    <Study key={view.run.id} run={view.run} cards={cards} levels={state} user={student} onExit={back} onConflict={conflict}
      onDone={(results) => { void refresh(); setView({ kind: "done", results, run: view.run }); }} />
  );
  if (view.kind === "done") return (
    <Done results={view.results} mode={view.run.mode as Mode} onBack={back}
      onRetry={(ids) => void start(view.run.mode as Mode, view.run.dir as Dir, ids)} />
  );
  return (
    <>
      {error && <p className="mb-2 text-sm text-destructive">{error}</p>}
      <SetView set={set} cards={cards} state={state} stars={stars} open={open} onStaff={staff ? (kind) => { setError(null); void staffProgress(test, kind).then(refresh, (e: Error) => setError(e.message)); } : undefined}
        onStart={(m, d, ids) => void start(m, d, ids)} onResume={(run) => setView({ kind: "study", run })} onStarred={() => undefined} />
    </>
  );
}
