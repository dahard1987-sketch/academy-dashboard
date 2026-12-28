/** 풀어 둔 소리에서 한 구간을 WAV로. 단어 하나를 반복해도 끊기지 않게 양 끝을 부드럽게 한다 */
export type Clip = { blob: Blob; /** 구간이 시작하는 초 */ from: number; /** 한 번 도는 길이(초) */ cycle: number };

function header(channels: number, hz: number, frames: number) {
  const size = frames * channels * 2, h = new DataView(new ArrayBuffer(44));
  [[0, 0x52494646], [8, 0x57415645], [12, 0x666d7420], [36, 0x64617461]].forEach(([at, v]) => h.setUint32(at, v));
  [[4, 36 + size], [16, 16], [24, hz], [28, hz * channels * 2], [40, size]].forEach(([at, v]) => h.setUint32(at, v, true));
  [[20, 1], [22, channels], [32, channels * 2], [34, 16]].forEach(([at, v]) => h.setUint16(at, v, true));
  return h.buffer;
}

/** to가 없으면 끝까지. loop면 아주 짧은 구간은 여러 번 이어 붙인다. fade는 앞뒤로 부드럽게 할 초 */
export function clip(b: AudioBuffer, from: number, to: number | undefined, fade: { head: number; tail: number }, loop: boolean): Clip {
  const hz = b.sampleRate, n = b.numberOfChannels;
  const a = Math.max(0, Math.round(from * hz)), z = Math.min(b.length, to === undefined ? b.length : Math.round(to * hz));
  const len = Math.max(1, z - a), head = Math.round(fade.head * hz), tail = Math.round(fade.tail * hz);
  const pcm = new Int16Array(len * n);
  for (let c = 0; c < n; c++) {
    const src = b.getChannelData(c);
    for (let i = 0; i < len; i++) {
      let g = 1;
      if (i < head) g = (1 - Math.cos(Math.PI * (i / head) ** 2)) / 2;
      if (len - i <= tail) g *= (1 - Math.cos(Math.PI * ((len - i) / tail))) / 2;
      pcm[i * n + c] = Math.round(Math.max(-1, Math.min(1, src[a + i] ?? 0)) * g * 32767);
    }
  }
  const cycle = len / hz, times = loop ? Math.max(1, Math.ceil(0.65 / cycle)) : 1;
  return { blob: new Blob([header(n, hz, len * times), ...Array.from({ length: times }, () => pcm)], { type: "audio/wav" }), from: a / hz, cycle };
}
