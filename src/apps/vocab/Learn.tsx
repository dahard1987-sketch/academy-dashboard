"use client";
import { useCallback, useState } from "react";
import { LoadError } from "@ui";
import { startRun, useInvalidateVocab, useSet, type Dir, type Mode, type Result, type Run } from "@features/vocab";
import { shuffle } from "./engine";
import { fullUnique, rangeIndex } from "./senses";
import { SetView } from "./SetView";
import { Study } from "./Study";
import { Done } from "./Done";

type View = { kind: "set" } | { kind: "study"; run: Run } | { kind: "done"; results: Result[]; run: Run };

/** 학생 단어 학습: 세트 화면 → 풀이 → 완료. student가 null이면 교직원 체험(학생 화면 그대로, 아무것도 저장하지 않음) */
export function Learn({ test, student }: { test: number; student: string | null }) {
  const q = useSet(test, student);
  const refresh = useInvalidateVocab();
  const [view, setView] = useState<View>({ kind: "set" });
  const [error, setError] = useState<string | null>(null);
  const back = useCallback(() => { void refresh(); setView({ kind: "set" }); }, [refresh]);
  const conflict = useCallback(() => { void refresh(); setView({ kind: "set" }); }, [refresh]);

  if (q.isError) return <LoadError onRetry={() => void q.refetch()} />;
  if (!q.data) return q.isLoading ? <div className="h-40 animate-pulse rounded-xl bg-surface-200" /> : null;
  const { set, cards, state, stars, open } = q.data;

  const start = async (mode: Mode, dir: Dir, all: string[]) => {
    setError(null);
    // 뜻 보고 영어 문제: 범위 안에서 전체 뜻으로도 답이 하나로 안 정해지는 카드는 뺀다
    const ix = rangeIndex(cards), byId = new Map(cards.map((c) => [c.id, c]));
    const ids = mode === "typing" || (mode === "choice" && dir === "ko") ? all.filter((id) => byId.has(id) && fullUnique(byId.get(id)!, ix)) : all;
    if (!ids.length) return;
    try {
      const cardsOrder = mode === "flash" ? ids : shuffle(ids);
      const run: Run = student ? await startRun(crypto.randomUUID(), test, mode, dir, cardsOrder)
        : { id: crypto.randomUUID(), test_id: test, student_id: "", mode, dir, cards: cardsOrder, state: {}, version: 0, summary: null, started_at: new Date().toISOString(), finished_at: null };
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
      <SetView set={set} cards={cards} state={state} stars={stars} open={open} trial={!student}
        onStart={(m, d, ids) => void start(m, d, ids)} onResume={(run) => setView({ kind: "study", run })} onStarred={() => undefined} />
    </>
  );
}
