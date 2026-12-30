"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { changed } from "@core";
import { finishRun, isTrial, saveRun, type Result, type Run } from "@features/vocab";
import { initState, prune, recall, resultsOf, timeOf, type RunState, type Weak } from "./engine";

/** 다른 기기가 먼저 저장했거나, 선생님이 리셋해 회차가 없어짐 */
const gone = (e: unknown) => (e as { code?: string }).code === "40001" || (e as Error).message === "not_found";

const SAVE_EVERY = 10;
const keyOf = (user: string, run: string) => `vocab-run:${user}:${run}`;
type Local = { version: number; state: RunState };
/** 이 탭에서 회차마다 하나(마지막 상태와 그 버전). 나갔다가 바로 이어 해도 앞의 저장이 끝난 뒤에, 그 저장이 만든 버전으로 보낸다 */
type Line = { tail: Promise<unknown>; version: number; state?: RunState };
const lines = new Map<string, Line>();

// 저장 공간이 없거나 막혀 있어도 풀이와 서버 저장은 계속한다
const writeLocal = (k: string | null, v: Local) => { if (k) try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 이 기기에는 못 남긴다 */ } };
const readLocal = (k: string | null): Local | null => {
  if (!k) return null;
  try { return JSON.parse(localStorage.getItem(k) ?? "null") as Local | null; } catch { return null; }
};
const validState = (s: unknown): s is RunState => !!s && Array.isArray((s as RunState).queue) && Array.isArray((s as RunState).known);

/**
 * 회차 진행 상태. 매 답은 localStorage에, 10번마다와 화면을 떠날 때와 끝날 때 서버에 저장.
 * 서버 버전이 로컬보다 앞서면(다른 기기에서 이어 함) 서버 상태를 쓴다.
 */
export function useRun(run: Run, user: string, alive: Set<string>, weak: Weak, onConflict: () => void, once?: string[], path?: RunState["path"]) {
  const key = isTrial(run.test_id) ? null : keyOf(user, run.id); // 해 보기는 이 기기에도 남기지 않는다
  // 상태와 버전은 같은 곳(이 기기나 서버)에서 함께 고른다
  const [{ first, line }] = useState(() => {
    const line: Line = lines.get(run.id) ?? { tail: Promise.resolve(), version: -1 };
    const local = readLocal(key), least = Math.max(run.version, local?.version ?? 0);
    const mine = line.state && line.version >= least ? line : local && local.version >= run.version && validState(local.state) ? local : null;
    const was = mine?.state ?? (validState(run.state) ? (run.state as unknown as RunState) : null);
    const first = prune(was ? (run.mode === "flash" ? was : recall(was, weak)) : initState(run.cards, weak, once, path), alive);
    if (path) first.path = path;
    Object.assign(line, { version: mine?.version ?? run.version, state: first });
    lines.set(run.id, line);
    return { line, first };
  });
  const [state, setState] = useState(first);
  const closed = useRef(false);
  /** 서버 요청은 한 번에 하나씩(저장과 완료가 같은 버전으로 겹치지 않게) */
  const serial = <T,>(job: () => Promise<T>) => { const p = line.tail.then(job, job); line.tail = p.catch(() => undefined); return p; };
  const stateRef = useRef(state);
  const dirty = useRef(false);
  const [saveError, setSaveError] = useState(false);

  const save = useCallback(() => serial(async () => {
    if (!dirty.current || closed.current) return;
    const snap = stateRef.current;
    try {
      line.version = await saveRun(run.id, line.version, snap);
      setSaveError(false);
      if (stateRef.current === snap) dirty.current = false;
      writeLocal(key, { version: line.version, state: line.state ?? snap }); // 이 탭의 마지막 상태. 다른 탭이 쓴 것에 이 버전을 붙이지 않는다
    } catch (e) {
      if (gone(e)) { onConflict(); return; }
      setSaveError(true);
    }
  }), [run.id, key, onConflict]); // eslint-disable-line react-hooks/exhaustive-deps

  /** 기록만 남긴다(채점 순간). 화면은 show가 부를 때 바뀐다 */
  const record = (next: RunState) => {
    if (closed.current) return;
    stateRef.current = line.state = next;
    dirty.current = true;
    writeLocal(key, { version: line.version, state: next });
    if (next.answered % SAVE_EVERY === 0) void save();
  };

  const show = () => setState(stateRef.current);

  useEffect(() => {
    const hide = () => { if (document.visibilityState === "hidden") void save(); };
    document.addEventListener("visibilitychange", hide);
    return () => { document.removeEventListener("visibilitychange", hide); if (dirty.current) void save().then(() => changed.records()); };
  }, [save]);

  /** 끝내기(다 했거나 중간에 그만). 본 카드만 기록 */
  const finish = () => serial(async (): Promise<{ results: Result[] } | null> => {
    const results = resultsOf(stateRef.current, run.cards);
    try {
      await finishRun(run.id, line.version, results, { known: results.filter((r) => r.known).length, hard: results.filter((r) => r.hard).length, total: run.cards.length, right: results.filter((r) => r.first || (r.known && !r.hard)).length, tried: results.length, missed: run.cards.filter((id) => stateRef.current.misses[id]), ...timeOf(stateRef.current),
        ...(path && path !== "free" ? { path } : {}), ...(path === "final" ? { solved: results.filter((r) => r.known).map((r) => r.card) } : {}) });
      try { if (key) localStorage.removeItem(key); } catch { /* 남아도 끝난 회차라 쓰이지 않는다 */ }
      lines.delete(run.id);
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
