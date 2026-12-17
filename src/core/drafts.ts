"use client";
import { useSyncExternalStore } from "react";

/**
 * 아직 서버에 저장되지 않은 입력. 화면을 옮겨도 남고, 실패하면 값을 지우지 않고 error를 단다.
 * key 하나 = 입력 칸 하나. 같은 칸의 저장은 겹치지 않고 차례로 보낸다.
 */
export type Draft<P> = { patch: P; saving: boolean; error?: string };
const store = new Map<string, Draft<object> & { run?: object }>();
const listeners = new Set<() => void>();
let version = 0;

const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
const changed = () => {
  version++;
  if (store.size) window.addEventListener("beforeunload", warn); else window.removeEventListener("beforeunload", warn);
  listeners.forEach((f) => f());
};
const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };

/** patch를 저장한다. 다시 시도할 때는 빈 patch({})를 넘긴다. send는 실패하면 오류 문구를 돌려준다 */
export async function saveDraft<P extends object>(key: string, patch: P, send: (p: P) => Promise<string | undefined>, onSaved: (p: P) => void) {
  const cur = store.get(key);
  const run = cur?.saving && cur.run ? cur.run : {}; // 버려졌다 다시 만든 초안을 옛 저장이 건드리지 않게 하는 표
  store.set(key, { patch: { ...cur?.patch, ...patch }, saving: true, run });
  changed();
  if (cur?.saving) return; // 먼저 보낸 저장이 끝나면 이어서 보낸다
  for (;;) {
    const sent = store.get(key)!.patch as P;
    const error = await send(sent).catch((e: unknown) => String(e));
    const now = store.get(key);
    if (now?.run !== run) return; // 그 사이 버려짐
    if (error) { store.set(key, { patch: now.patch, saving: false, error }); changed(); return; }
    onSaved(sent);
    if (now.patch === sent) { store.delete(key); changed(); return; }
  }
}

/** 보내지 않고 보관만 한다. 저장 버튼이 따로 있는 화면용 (보내는 일은 그 기능의 api.ts가 맡는다) */
export function holdDraft<P extends object>(key: string, patch: P, state?: { saving?: boolean; error?: string }) {
  const cur = store.get(key);
  store.set(key, { patch, saving: state?.saving ?? cur?.saving ?? false, error: state?.error });
  changed();
}

/** 하나만 버린다. sent를 주면 그 뒤로 바뀌지 않았을 때만 버린다 */
export function dropDraft(key: string, sent?: object) {
  if (sent && store.get(key)?.patch !== sent) return;
  if (store.delete(key)) changed();
}

/** 지금 값 (저장 함수처럼 화면 밖에서 읽을 때) */
export const getDraft = <P extends object>(key: string) => store.get(key) as Draft<P> | undefined;
export const draftKeys = (prefix: string) => [...store.keys()].filter((k) => k.startsWith(prefix));

/** prefix로 시작하는 미저장 입력을 버린다 (대상이 삭제됐거나 로그아웃) */
export function dropDrafts(prefix = "") {
  for (const k of [...store.keys()]) if (k.startsWith(prefix)) store.delete(k);
  changed();
}

/** 미저장 입력을 읽는 함수. 바뀌면 다시 그린다 */
export function useDrafts() {
  useSyncExternalStore(subscribe, () => version, () => 0);
  return <P extends object>(key: string) => store.get(key) as Draft<P> | undefined;
}
