"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { finishRun, saveRun, type Result, type Run } from "@features/vocab";
import { initState, resultsOf, type RunState } from "./engine";

const SAVE_EVERY = 10;
const keyOf = (user: string, run: string) => `vocab-run:${user}:${run}`;
type Local = { version: number; state: RunState };

const readLocal = (k: string): Local | null => {
  try { return JSON.parse(localStorage.getItem(k) ?? "null") as Local | null; } catch { return null; }
};
const validState = (s: unknown): s is RunState => !!s && Array.isArray((s as RunState).queue) && Array.isArray((s as RunState).known);

/**
 * 회차 진행 상태. 매 답은 localStorage에, 10번마다와 화면을 떠날 때와 끝날 때 서버에 저장.
 * 서버 버전이 로컬보다 앞서면(다른 기기에서 이어 함) 서버 상태를 쓴다.
 */
/** user가 null이면 교직원 체험: 서버와 기기에 아무것도 저장하지 않는다 */
export function useRun(run: Run, user: string | null, alive: Set<string>, onConflict: () => void) {
  const key = user ? keyOf(user, run.id) : null;
  const [state, setState] = useState<RunState>(() => {
    const local = key ? readLocal(key) : null;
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
    if (!key || !dirty.current || closed.current) return;
    const snap = stateRef.current;
    try {
      version.current = await saveRun(run.id, version.current, snap);
      setSaveError(false);
      if (stateRef.current === snap) dirty.current = false;
      localStorage.setItem(key, JSON.stringify({ version: version.current, state: stateRef.current }));
    } catch (e) {
      if ((e as { code?: string }).code === "40001") { onConflict(); return; }
      setSaveError(true);
    }
  }), [run.id, key, onConflict]); // eslint-disable-line react-hooks/exhaustive-deps

  const update = (next: RunState) => {
    stateRef.current = next;
    dirty.current = true;
    setState(next);
    if (!key) return;
    localStorage.setItem(key, JSON.stringify({ version: version.current, state: next }));
    if (next.answered % SAVE_EVERY === 0) void save();
  };

  useEffect(() => {
    const hide = () => { if (document.visibilityState === "hidden") void save(); };
    document.addEventListener("visibilitychange", hide);
    return () => { document.removeEventListener("visibilitychange", hide); void save(); };
  }, [save]);

  /** 끝내기(다 했거나 중간에 그만). 본 카드만 기록 */
  const finish = () => serial(async (): Promise<{ results: Result[] } | null> => {
    const results = resultsOf(stateRef.current, run.cards);
    if (!key) return { results };
    try {
      await finishRun(run.id, version.current, results, { known: results.filter((r) => r.known).length, hard: results.filter((r) => r.hard).length, total: run.cards.length });
      localStorage.removeItem(key);
      dirty.current = false;
      closed.current = true;
      return { results };
    } catch (e) {
      if ((e as { code?: string }).code === "40001") { onConflict(); return null; }
      setSaveError(true);
      return null;
    }
  });

  return { state, update, finish, saveError, retry: save };
}
