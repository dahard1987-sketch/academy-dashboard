"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { finishRun, saveRun, type Result, type Run } from "@features/vocab";
import { initState, resultsOf, timeOf, type RunState } from "./engine";

/** 다른 기기가 먼저 저장했거나, 선생님이 리셋해 회차가 없어짐 */
const gone = (e: unknown) => (e as { code?: string }).code === "40001" || (e as Error).message === "not_found";

const SAVE_EVERY = 10;
const keyOf = (user: string, run: string) => `vocab-run:${user}:${run}`;
type Local = { version: number; state: RunState };

// 저장 공간이 없거나 막혀 있어도 풀이와 서버 저장은 계속한다
const writeLocal = (k: string, v: Local) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 이 기기에는 못 남긴다 */ } };
const readLocal = (k: string): Local | null => {
  try { return JSON.parse(localStorage.getItem(k) ?? "null") as Local | null; } catch { return null; }
};
const validState = (s: unknown): s is RunState => !!s && Array.isArray((s as RunState).queue) && Array.isArray((s as RunState).known);

/**
 * 회차 진행 상태. 매 답은 localStorage에, 10번마다와 화면을 떠날 때와 끝날 때 서버에 저장.
 * 서버 버전이 로컬보다 앞서면(다른 기기에서 이어 함) 서버 상태를 쓴다.
 */
export function useRun(run: Run, user: string, alive: Set<string>, onConflict: () => void) {
  const key = keyOf(user, run.id);
  const [state, setState] = useState<RunState>(() => {
    const local = readLocal(key);
    const s = local && local.version >= run.version && validState(local.state) ? local.state
      : validState(run.state) ? (run.state as unknown as RunState) : initState(run.cards);
    // 범위에서 빠지거나 숨긴 카드는 건너뛴다
    return { ...s, queue: s.queue.filter((id) => alive.has(id)), later: s.later.filter((id) => alive.has(id)) };
  });
  const chain = useRef<Promise<unknown>>(Promise.resolve());
  const closed = useRef(false);
  /** 서버 요청은 한 번에 하나씩(저장과 완료가 같은 버전으로 겹치지 않게) */
  const serial = <T,>(job: () => Promise<T>) => { const p = chain.current.then(job, job); chain.current = p.catch(() => undefined); return p; };
  const version = useRef(run.version);
  const stateRef = useRef(state);
  const dirty = useRef(false);
  const [saveError, setSaveError] = useState(false);

  const save = useCallback(() => serial(async () => {
    if (!dirty.current || closed.current) return;
    const snap = stateRef.current;
    try {
      version.current = await saveRun(run.id, version.current, snap);
      setSaveError(false);
      if (stateRef.current === snap) dirty.current = false;
      writeLocal(key, { version: version.current, state: stateRef.current });
    } catch (e) {
      if (gone(e)) { onConflict(); return; }
      setSaveError(true);
    }
  }), [run.id, key, onConflict]); // eslint-disable-line react-hooks/exhaustive-deps

  /** 기록만 남긴다(채점 순간). 화면은 show가 부를 때 바뀐다 */
  const record = (next: RunState) => {
    if (closed.current) return;
    stateRef.current = next;
    dirty.current = true;
    writeLocal(key, { version: version.current, state: next });
    if (next.answered % SAVE_EVERY === 0) void save();
  };

  const show = () => setState(stateRef.current);

  useEffect(() => {
    const hide = () => { if (document.visibilityState === "hidden") void save(); };
    document.addEventListener("visibilitychange", hide);
    return () => { document.removeEventListener("visibilitychange", hide); void save(); };
  }, [save]);

  /** 끝내기(다 했거나 중간에 그만). 본 카드만 기록 */
  const finish = () => serial(async (): Promise<{ results: Result[] } | null> => {
    const results = resultsOf(stateRef.current, run.cards);
    try {
      await finishRun(run.id, version.current, results, { known: results.filter((r) => r.known).length, hard: results.filter((r) => r.hard).length, total: run.cards.length, ...timeOf(stateRef.current) });
      try { localStorage.removeItem(key); } catch { /* 남아도 끝난 회차라 쓰이지 않는다 */ }
      dirty.current = false;
      closed.current = true;
      return { results };
    } catch (e) {
      if (gone(e)) { onConflict(); return null; }
      setSaveError(true);
      return null;
    }
  });

  return { state, latest: () => stateRef.current, record, show, finish, saveError, retry: save };
}
