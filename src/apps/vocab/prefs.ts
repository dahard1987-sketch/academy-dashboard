import { useSyncExternalStore } from "react";
import { loadPrefs, savePrefs, type Dir } from "@features/vocab";

/** 내 학습 설정(계정별): 카드 앞면(한국어, 섞기, 영어. 처음에는 섞기), 단어 섞기, 자동 발음(카드를 넘기고 뒤집을 때, 맞혔을 때), 채점음, 자판 소리(처음에는 갈축). 나머지는 기본 켬 */
/** 자판 소리: public/keys의 녹음(kbsim, MIT) */
export const KEYS = { red: "적축", brown: "갈축", blue: "청축", black: "흑축", topre: "무접점", off: "끔" };
export type KeySound = keyof typeof KEYS;
export type Face = Dir | "mix";
type Prefs = { shuffle: boolean; sound: boolean; fx: boolean; face: Face; keys: KeySound };
const ON: Prefs = { shuffle: true, sound: true, fx: true, face: "mix", keys: "brown" };
const SALT = Math.random();
/** 이 차례에 이 카드의 앞면. 섞기면 카드와 차례마다 무작위인데, 뒤에 비치는 카드와 넘어온 카드가 같도록 값은 정해져 있다 */
export function faceOf(face: Face, id: string, turn: number): Dir {
  if (face !== "mix") return face;
  let h = Math.floor(SALT * 2 ** 32) ^ Math.imul(turn + 1, 0x9e3779b1);
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 0x01000193);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return (h ^ (h >>> 13)) & 1 ? "ko" : "en";
}
/** 계정에 저장하고(`user_prefs`) 이 기기에도 계정마다 따로 둔다: 바로 쓰고, 끊겼을 때도 쓰게. dirty: 아직 서버에 못 보낸 변경 */
type Kept = { prefs: Partial<Prefs>; dirty?: boolean };
const OLD = "vocab-prefs", keyOf = (user: string) => `vocab-prefs:${user}`;
const read = (k: string) => { try { return JSON.parse(localStorage.getItem(k) ?? "null") as unknown; } catch { return null; } };
let now: Prefs = ON, user: string | null = null, dirty = false;
let rev = 0; // 바꿀 때마다 하나씩: 읽는 사이에 바꿨으면 읽은 것을 버린다
let sending: Promise<unknown> = Promise.resolve(); // 저장은 한 번에 하나씩, 누른 순서대로
let timer: ReturnType<typeof setTimeout> | undefined;
const subs = new Set<() => void>();
export const prefs = () => now;

/** front: 앞면이 둘뿐이던 때의 설정. 영어는 기본값이었으므로 직접 고른 한국어만 잇는다 */
function put({ front, ...p }: Partial<Prefs> & { front?: string }) {
  const next = { ...ON, ...p }, face = p.face ?? (front === "ko" ? "ko" : ON.face);
  now = { ...next, face: face === "ko" || face === "en" ? face : "mix", keys: next.keys in KEYS ? next.keys : ON.keys };
  if (user) try { localStorage.setItem(keyOf(user), JSON.stringify({ prefs: now, dirty } satisfies Kept)); } catch { /* 이번 화면에서만 */ }
  subs.forEach((f) => f());
}
function send() {
  clearTimeout(timer);
  timer = setTimeout(async () => {
    const who = user, sent = now;
    if (!who) return;
    try { await (sending = sending.catch(() => undefined).then(() => savePrefs(who, sent))); } catch { return; } // 다음에 열 때 다시 보낸다
    if (user === who && now === sent) { dirty = false; put(now); }
  }, 600);
}
export function setPref<K extends keyof Prefs>(k: K, v: Prefs[K]) {
  dirty = true; rev++;
  put({ ...now, [k]: v });
  send();
}
/** 학습 화면을 열 때: 이 기기에 둔 것을 먼저 쓰고 서버 것으로 맞춘다. 못 보낸 변경이 있으면 그것을 보낸다 */
export async function syncPrefs(who: string) {
  if (user !== who) {
    clearTimeout(timer);
    const kept = read(keyOf(who)) as Kept | null, old = kept ? null : (read(OLD) as Partial<Prefs> | null);
    user = who; dirty = !!kept?.dirty;
    put(kept?.prefs ?? old ?? {});
    if (old) try { localStorage.removeItem(OLD); } catch { /* 다음에 */ } // 계정마다 나누기 전의 설정은 처음 연 계정이 이어받는다
  }
  if (dirty) return send();
  const at = rev;
  const saved = await loadPrefs(who).catch(() => undefined);
  if (user !== who || rev !== at || saved === undefined) return; // 그사이 바꿨거나 못 읽음
  if (saved) put(saved as Partial<Prefs>);
  else if (JSON.stringify(now) !== JSON.stringify(ON)) { dirty = true; send(); }
}
const MUTE_KEY = "vocab-mute-until";
/** "지금은 못 들어"로 1시간 듣기 문제, 자동 발음, 효과음을 쉰다(이 기기만) */
let until = 0;
export const muted = () => { try { return Math.max(until, Number(localStorage.getItem(MUTE_KEY) ?? 0)) > Date.now(); } catch { return until > Date.now(); } };
function mute(t: number) {
  until = t;
  try { if (t) localStorage.setItem(MUTE_KEY, String(t)); else localStorage.removeItem(MUTE_KEY); } catch { /* 이번 화면에서만 */ }
  subs.forEach((f) => f());
}
export const muteHour = () => mute(Date.now() + 36e5);
/** 언제든 되돌린다: 풀이 화면의 소리 꺼짐 단추, 듣기 문제 아래, 카드의 자동 발음 단추, 듣기를 새로 고를 때 */
export const unmute = () => mute(0);
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const useMuted = () => useSyncExternalStore(sub, muted, () => false);
export const usePrefs = () => useSyncExternalStore(sub, prefs, () => ON);
