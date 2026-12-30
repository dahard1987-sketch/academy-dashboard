import { muted, prefs, type KeySound } from "./prefs";
import { speaking } from "./speech";

// 채점음(public/sfx, Kenney, CC0)과 자판 소리(public/keys)는 녹음이다. 누르거나 치는 동작 안에서만 부르므로 휴대폰에서도 막히지 않는다
let ac: AudioContext | null = null;
function open() {
  if (muted()) return null;
  try {
    ac ??= new AudioContext();
    if (ac.state === "suspended") void ac.resume();
    return ac;
  } catch { return null; }
}

const grades = new Map<boolean, Promise<AudioBuffer>>();
function grade(c: AudioContext, ok: boolean) {
  const had = grades.get(ok);
  if (had) return had;
  const one = fetch(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/sfx/${ok ? "right" : "wrong"}.wav`).then((r) => { if (!r.ok) throw new Error("sfx"); return r.arrayBuffer(); }).then((b) => c.decodeAudioData(b));
  grades.set(ok, one);
  one.catch(() => grades.delete(ok)); // 못 받으면 다음에 다시
  return one;
}
/** 첫 채점부터 바로 나게 미리 받는다 */
export function readySfx() { const c = prefs().fx ? open() : null; if (c) for (const ok of [true, false]) grade(c, ok).catch(() => undefined); }
/** 채점음. 발음이 나오는 중이면 조금 작게 */
export function ding(ok: boolean) {
  const c = prefs().fx ? open() : null;
  if (!c) return;
  const vol = (ok ? 0.4 : 0.55) * (speaking() ? 0.7 : 1);
  const at = performance.now();
  void grade(c, ok).then((b) => { if (performance.now() - at > 250) return; /* 늦게 받은 소리가 다음 문제에서 나지 않게 */ const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; g.gain.value = vol; s.connect(g).connect(c.destination); s.start(); }, () => undefined);
}

const sets = new Map<KeySound, Promise<AudioBuffer[]>>();
/** 고른 축의 녹음: 누르는 소리 5개와 떼는 소리 1개. 못 받으면 다음에 다시 */
function load(c: AudioContext, k: KeySound) {
  const had = sets.get(k);
  if (had) return had;
  const all = Promise.all(["0", "1", "2", "3", "4", "up"].map((n) => fetch(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/keys/${k}/${n}.mp3`).then((r) => r.arrayBuffer()).then((b) => c.decodeAudioData(b))));
  sets.set(k, all);
  all.catch(() => sets.delete(k));
  return all;
}
function hit(c: AudioContext, b: AudioBuffer, at: number, vol: number) {
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = b;
  s.playbackRate.value = 1.02 + Math.random() * 0.08;
  f.type = "highpass"; f.frequency.value = 320; // 책상이 울리는 낮은 소리를 덜어 가볍게
  g.gain.value = vol;
  s.connect(f).connect(g).connect(c.destination);
  s.start(c.currentTime + at);
}
/** 자판 한 번: 누르고 떼는 소리. 칠 때마다 조금씩 다르다 */
export function clack() {
  const k = prefs().keys, c = k === "off" || speaking() ? null : open();
  if (!c) return;
  void load(c, k).then((b) => { hit(c, b[Math.floor(Math.random() * 5)], 0, 0.45); hit(c, b[5], 0.07 + Math.random() * 0.03, 0.22); }, () => undefined);
}
/** 입력칸에서 글자가 실제로 바뀔 때만(붙여넣기와 자동완성은 빼고). 휴대폰 자판도 input 이벤트는 준다 */
export function onType(e: React.FormEvent) {
  const n = e.nativeEvent as InputEvent;
  if (n.inputType === "insertText" || n.inputType === "insertCompositionText") clack();
  else if (n.inputType?.startsWith("deleteContent")) clack();
}
