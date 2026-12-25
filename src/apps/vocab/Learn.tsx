"use client";
import { useCallback, useState } from "react";
import { LoadError } from "@ui";
import { startRun, useInvalidateVocab, useSet, type Dir, type Mode, type Result, type Run } from "@features/vocab";
import { shuffle } from "./engine";
import { SetView } from "./SetView";
import { Study } from "./Study";
import { Done } from "./Done";

type View = { kind: "set" } | { kind: "study"; run: Run } | { kind: "done"; results: Result[]; run: Run };

/** 학생 단어 학습: 세트 화면 → 풀이 → 완료 */
export function Learn({ test, student }: { test: number; student: string }) {
  const q = useSet(test, student);
  const refresh = useInvalidateVocab();
  const [view, setView] = useState<View>({ kind: "set" });
  const [error, setError] = useState<string | null>(null);
  const back = useCallback(() => { void refresh(); setView({ kind: "set" }); }, [refresh]);
  const conflict = useCallback(() => { void refresh(); setView({ kind: "set" }); }, [refresh]);

  if (q.isError) return <LoadError onRetry={() => void q.refetch()} />;
  if (!q.data) return q.isLoading ? <div className="h-40 animate-pulse rounded-xl bg-surface-200" /> : null;
  const { set, cards, state, stars, open } = q.data;

  const start = async (mode: Mode, dir: Dir, ids: string[]) => {
    setError(null);
    try {
      const run = await startRun(crypto.randomUUID(), test, mode, dir, mode === "flash" ? ids : shuffle(ids));
      setView({ kind: "study", run });
    } catch (e) { setError((e as Error).message); }
  };

  if (view.kind === "study") return (
    <Study key={view.run.id} run={view.run} cards={cards} user={student} onExit={back} onConflict={conflict}
      onDone={(results) => { void refresh(); setView({ kind: "done", results, run: view.run }); }} />
  );
  if (view.kind === "done") return (
    <Done results={view.results} cards={cards} total={view.run.cards.length} onBack={back}
      onRetry={(ids) => void start(view.run.mode as Mode, view.run.dir as Dir, ids)} />
  );
  return (
    <>
      {error && <p className="mb-2 text-sm text-destructive">{error}</p>}
      <SetView set={set} cards={cards} state={state} stars={stars} open={open}
        onStart={(m, d, ids) => void start(m, d, ids)} onResume={(run) => setView({ kind: "study", run })} onStarred={() => undefined} />
    </>
  );
}
