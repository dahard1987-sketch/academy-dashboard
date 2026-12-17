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

export function useConfigEditor(server: Saved | undefined, user: string) {
  const s = useSyncExternalStore(sync.subscribe, sync.snapshot, () => none);
  useEffect(() => { if (server) sync.receive(server, user); }, [server, user]);
  return { ...s, update: sync.update, dismiss: sync.dismiss };
}
