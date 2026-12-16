// 편집 규칙: 고치는 즉시 저장(0.6초 묶음), 끊기면 브라우저에 보관했다가 재시도, 다른 곳에서 먼저 바뀌었으면(409) 덮어쓰지 않고 알린다.
import { useCallback, useEffect, useRef, useState } from "react";
import type { BellConfig } from "./types.ts";
import { validateConfig } from "./schedule.ts";
import { saveConfig } from "./api.ts";

const KEEP = "bell-unsaved";
type Kept = { base: number; saveId: string; config: BellConfig };
export type SaveState = "saved" | "saving" | "offline" | "conflict" | "invalid";

const newId = () => (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`).replace(/-/g, "");

export function useConfigEditor(server: { revision: number; config: BellConfig } | undefined, reload: () => void) {
  const [draft, setDraft] = useState<BellConfig>();
  const [state, setState] = useState<SaveState>("saved");
  const [error, setError] = useState("");
  const base = useRef(0), timer = useRef<ReturnType<typeof setTimeout>>(undefined), pending = useRef<Kept | null>(null), busy = useRef(false);

  const flush = useCallback(async () => {
    const k = pending.current;
    if (!k || busy.current) return;  // 한 번에 하나만 보낸다(리비전 순서 유지)
    setState("saving"); busy.current = true;
    const r = await saveConfig(k.config, k.base, k.saveId).finally(() => (busy.current = false));
    if ("revision" in r) {
      base.current = r.revision;
      if (pending.current !== k && pending.current) { pending.current.base = r.revision; localStorage.setItem(KEEP, JSON.stringify(pending.current)); void flush(); return; }  // 저장 중에 또 고침: 다음 묶음이 이어서
      pending.current = null; localStorage.removeItem(KEEP); setState("saved"); setError("");
    } else if ("conflict" in r) {
      pending.current = null; localStorage.removeItem(KEEP); setState("conflict"); reload();
    } else {
      setState("offline"); setError(r.error);
      timer.current = setTimeout(flush, 10_000);
    }
  }, [reload]);

  // 서버 값이 들어오면 초안을 맞춘다. 보관된 미저장분이 같은 리비전 위에 있으면 이어서 저장한다.
  useEffect(() => {
    if (!server || pending.current) return;
    base.current = server.revision;
    const kept = (() => { try { return JSON.parse(localStorage.getItem(KEEP) ?? "null") as Kept | null; } catch { return null; } })();
    if (kept && kept.base === server.revision) { pending.current = kept; setDraft(kept.config); void flush(); return; }
    if (kept) localStorage.removeItem(KEEP);
    setDraft(server.config);
  }, [server, flush]);

  const cur = useRef<BellConfig>(undefined);
  cur.current = draft;
  /** 고칠 내용을 함수로 받는다. 검사에 걸리면 반영하지 않고 이유를 보여 준다. */
  const update = useCallback((f: (d: BellConfig) => BellConfig | void) => {
    if (!cur.current) return;
    const copy = structuredClone(cur.current), next = f(copy) ?? copy;
    try { validateConfig(next); } catch (e) { setState("invalid"); setError((e as Error).message); return; }
    const k: Kept = { base: pending.current?.base ?? base.current, saveId: newId(), config: next };
    pending.current = k; localStorage.setItem(KEEP, JSON.stringify(k));
    clearTimeout(timer.current); timer.current = setTimeout(flush, 600);
    cur.current = next; setDraft(next); setState("saving"); setError("");
  }, [flush]);

  useEffect(() => () => clearTimeout(timer.current), []);
  return { draft, update, state, error, dismiss: () => { setState("saved"); setError(""); } };
}
