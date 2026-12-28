// 종 설정 편집. 저장 순서와 병합은 configSync.ts, merge.ts
import { useEffect, useSyncExternalStore } from "react";
import { supabase } from "@core";
import { ConfigSync, type Saved, type Snapshot } from "./configSync.ts";
import { fetchConfig, fetchPast, saveConfig } from "./api.ts";

const KEEP = "bell-unsaved:";
const sync = new ConfigSync({
  save: saveConfig, load: fetchConfig, past: fetchPast,
  store: {
    list: (p) => Object.entries(localStorage).filter(([k]) => k.startsWith(KEEP + p)).map(([k, v]) => [k.slice(KEEP.length), v]),
    set: (k, v) => localStorage.setItem(KEEP + k, v), remove: (k) => localStorage.removeItem(KEEP + k),
  },
});
if (typeof window !== "undefined") supabase.auth.onAuthStateChange((e) => { if (e === "SIGNED_OUT") sync.reset(); });

const none: Snapshot = { state: "saved", notice: "" };

/** canEdit이 아니면 받은 설정을 보여 주기만 한다(못 보낸 수정 보관본도 건드리지 않는다) */
export function useConfigEditor(server: Saved | undefined, user: string, canEdit: boolean) {
  const s = useSyncExternalStore(sync.subscribe, sync.snapshot, () => none);
  useEffect(() => { if (server && canEdit) sync.receive(server, user); }, [server, user, canEdit]);
  if (!canEdit) return { ...none, draft: server?.config, update: () => {}, dismiss: () => {} };
  return { ...s, update: sync.update, dismiss: sync.dismiss };
}
