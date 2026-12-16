// 올린 MP3를 기기용으로 줄인다: 모노 22.05kHz 32kbps, 최고 음량 -1.5dB로 맞춤. 기기 저장 공간이 1.5MB라서.
export const RATE = 22050, KBPS = 32;
export const CAPACITY = 1_400_000;  // 기기 저장 공간(LittleFS 1.5MB)에서 여유를 뺀 값

const toB64 = (bytes: Uint8Array) => {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
export const b64Size = (b64: string) => Math.floor((b64.length * 3) / 4) - (b64.endsWith("==") ? 2 : b64.endsWith("=") ? 1 : 0);

export async function compressMp3(file: File, voice = false): Promise<string> {
  const raw = await file.arrayBuffer();
  const ac = new AudioContext();
  const src = await ac.decodeAudioData(raw.slice(0));
  void ac.close();
  // 이미 기기용이면 그대로 쓴다(다시 인코딩하면 음질만 떨어짐)
  if (src.sampleRate === RATE && src.numberOfChannels === 1 && raw.byteLength / src.duration <= (KBPS * 1000) / 8 * 1.1)
    return toB64(new Uint8Array(raw));
  const off = new OfflineAudioContext(1, Math.ceil(src.duration * RATE), RATE);
  const node = off.createBufferSource();
  const hp = off.createBiquadFilter();  // 작은 스피커가 못 내는 낮은 대역은 뺀다(찢어짐 방지). 음성은 200Hz
  hp.type = "highpass"; hp.frequency.value = voice ? 200 : 100;
  node.buffer = src;
  node.connect(hp).connect(off.destination);
  node.start();
  const pcm = (await off.startRendering()).getChannelData(0);
  let peak = 0;
  for (const v of pcm) peak = Math.max(peak, Math.abs(v));
  const gain = peak > 0 ? 0.84 / peak : 1;
  const ints = new Int16Array(pcm.length);
  for (let i = 0; i < pcm.length; i++) ints[i] = Math.max(-32768, Math.min(32767, pcm[i] * gain * 32767));
  const { Mp3Encoder } = await import("@breezystack/lamejs");
  const enc = new Mp3Encoder(1, RATE, KBPS), parts: Uint8Array[] = [];
  for (let i = 0; i < ints.length; i += 1152 * 20) parts.push(enc.encodeBuffer(ints.subarray(i, i + 1152 * 20)));
  parts.push(enc.flush());
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return toB64(out);
}
