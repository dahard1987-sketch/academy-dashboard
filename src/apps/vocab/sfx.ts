import { muted, prefs, type KeySound } from "./prefs";
import { speaking } from "./speech";

// 채점음은 그 자리에서 만들고, 자판 소리는 녹음을 쓴다. 누르거나 치는 동작 안에서만 부르므로 휴대폰에서도 막히지 않는다
let ac: AudioContext | null = null;
function open() {
  if (muted()) return null;
  try {
    ac ??= new AudioContext();
    if (ac.state === "suspended") void ac.resume();
    return ac;
  } catch { return null; }
}

/** 음 하나: 바로 커졌다가 서서히 사라진다 */
function tone(c: AudioContext, hz: number, at: number, len: number, vol: number, type: OscillatorType = "sine", to = hz) {
  const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
  o.type = type;
  o.frequency.setValueAtTime(hz, t);
  o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(c.destination);
  o.start(t); o.stop(t + len + 0.02);
}
/** 채점음: 맞으면 맑게 올라가는 두 음, 틀리면 낮게 내려가는 두 음. 발음이 나오는 중이면 작게 */
export function ding(ok: boolean) {
  const c = prefs().fx ? open() : null;
  if (!c) return;
  const v = speaking() ? 0.4 : 1;
  if (ok) { tone(c, 784, 0, 0.14, 0.13 * v, "triangle"); tone(c, 1175, 0.08, 0.26, 0.15 * v, "triangle"); }
  else { tone(c, 247, 0, 0.13, 0.15 * v, "triangle", 220); tone(c, 185, 0.11, 0.2, 0.15 * v, "triangle", 156); }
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
