import { useSyncExternalStore } from "react";

/** 이 기기의 학습 설정: 단어 섞기, 뒤집을 때 자동 발음. 둘 다 기본 켬 */
type Prefs = { shuffle: boolean; sound: boolean };
const KEY = "vocab-prefs", ON: Prefs = { shuffle: true, sound: true };
let now: Prefs | null = null;
const subs = new Set<() => void>();

export function prefs(): Prefs {
  if (!now) { try { now = { ...ON, ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Prefs>) }; } catch { now = ON; } }
  return now;
}
export function setPref(k: keyof Prefs, v: boolean) {
  now = { ...prefs(), [k]: v };
  try { localStorage.setItem(KEY, JSON.stringify(now)); } catch { /* 이번 화면에서만 */ }
  subs.forEach((f) => f());
}
export const usePrefs = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, prefs, () => ON);
