import { useSyncExternalStore } from "react";

/** 이 기기의 학습 설정: 카드 앞면(처음에는 영어), 단어 섞기, 자동 발음(카드를 넘기고 뒤집을 때, 맞혔을 때), 채점음, 자판 소리(처음에는 갈축). 나머지는 기본 켬 */
/** 자판 소리: public/keys의 녹음(kbsim, MIT) */
export const KEYS = { red: "적축", brown: "갈축", blue: "청축", black: "흑축", topre: "무접점", off: "끔" };
export type KeySound = keyof typeof KEYS;
type Prefs = { shuffle: boolean; sound: boolean; fx: boolean; front: "en" | "ko"; keys: KeySound };
const KEY = "vocab-prefs", ON: Prefs = { shuffle: true, sound: true, fx: true, front: "en", keys: "brown" };
let now: Prefs | null = null;
const subs = new Set<() => void>();

export function prefs(): Prefs {
  if (!now) { try { now = { ...ON, ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Prefs>) }; } catch { now = ON; } }
  return now;
}
export function setPref<K extends keyof Prefs>(k: K, v: Prefs[K]) {
  now = { ...prefs(), [k]: v };
  try { localStorage.setItem(KEY, JSON.stringify(now)); } catch { /* 이번 화면에서만 */ }
  subs.forEach((f) => f());
}
const MUTE_KEY = "vocab-mute-until";
/** "지금은 못 들어요"로 1시간 듣기 문제, 자동 발음, 효과음을 쉰다(이 기기만) */
export const muted = () => { try { return Number(localStorage.getItem(MUTE_KEY) ?? 0) > Date.now(); } catch { return false; } };
export const muteHour = () => { try { localStorage.setItem(MUTE_KEY, String(Date.now() + 36e5)); } catch { /* 저장 못 해도 이번 회차는 쉰다 */ } };
export const usePrefs = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, prefs, () => ON);
