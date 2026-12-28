import { muted, prefs } from "./prefs";
import { speaking } from "./speech";

// 효과음: 파일 없이 그 자리에서 만든다. 누르거나 치는 동작 안에서만 부르므로 휴대폰에서도 막히지 않는다
let ac: AudioContext | null = null;
let hiss: AudioBuffer | null = null;
function open() {
  if (!prefs().fx || muted()) return null;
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
/** 짧은 잡음(스위치가 딸깍하는 소리) */
function click(c: AudioContext, hz: number, at: number, len: number, vol: number) {
  if (!hiss) {
    hiss = c.createBuffer(1, Math.ceil(c.sampleRate * 0.1), c.sampleRate);
    const d = hiss.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + at;
  s.buffer = hiss;
  f.type = "bandpass"; f.frequency.value = hz; f.Q.value = 1.2;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  s.connect(f).connect(g).connect(c.destination);
  s.start(t, Math.random() * 0.04, len);
}

/** 채점음: 맞으면 맑게 올라가는 두 음, 틀리면 낮게 내려가는 두 음. 발음이 나오는 중이면 작게 */
export function ding(ok: boolean) {
  const c = open();
  if (!c) return;
  const v = speaking() ? 0.4 : 1;
  if (ok) { tone(c, 784, 0, 0.14, 0.13 * v, "triangle"); tone(c, 1175, 0.08, 0.26, 0.15 * v, "triangle"); }
  else { tone(c, 247, 0, 0.13, 0.15 * v, "triangle", 220); tone(c, 185, 0.11, 0.2, 0.15 * v, "triangle", 156); }
}

/** 기계식 키보드: 딸깍(눌림), 톡(바닥), 떼는 소리. 칠 때마다 조금씩 다르다. big: 스페이스, 지우기, Enter */
export function clack(big = false) {
  const c = speaking() ? null : open();
  if (!c) return;
  const r = 0.88 + Math.random() * 0.24, low = big ? 0.7 : 1;
  click(c, 3600 * r * low, 0, 0.022, 0.32);
  tone(c, 210 * r * low, 0.004, 0.05, big ? 0.2 : 0.14, "sine", 120 * low);
  click(c, 4600 * r, 0.075 + Math.random() * 0.03, 0.014, 0.1);
}
/** 입력칸에서 글자가 실제로 바뀔 때만(붙여넣기와 자동완성은 빼고). 휴대폰 자판도 input 이벤트는 준다 */
export function onType(e: React.FormEvent) {
  const n = e.nativeEvent as InputEvent;
  if (n.inputType === "insertText" || n.inputType === "insertCompositionText") clack(n.data === " ");
  else if (n.inputType?.startsWith("deleteContent")) clack(true);
}
