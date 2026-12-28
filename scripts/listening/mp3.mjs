// mp3를 다시 압축하지 않고 프레임 단위로 자른다(음질 그대로)
const RATE = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], HZ = [44100, 48000, 32000];
export const SAMPLES = 1152;
const DECODER = 529; // 디코더가 앞에 붙이는 빈 소리. 파일에 인코더 지연이 적혀 있으면 브라우저는 둘을 더한 만큼 떼고 시작한다
const LEAD = 12;    // 앞 프레임의 자료를 빌려 쓰는 프레임이 있어 조금 앞에서부터 자른다

/** MPEG1 Layer3 프레임 목록. Xing 정보 프레임은 뺀다 */
export function parse(buf) {
  const frames = [];
  let hz = 0, tagged = false, skip = 0, p = 0;
  if (buf.toString("latin1", 0, 3) === "ID3") p = 10 + ((buf[6] << 21) | (buf[7] << 14) | (buf[8] << 7) | buf[9]);
  while (p + 4 <= buf.length) {
    if (buf[p] !== 0xff || (buf[p + 1] & 0xfe) !== 0xfa) { if (buf.toString("latin1", p, p + 3) === "TAG") break; throw new Error(`mp3 프레임이 아님: ${p}`); }
    const r = RATE[buf[p + 2] >> 4], s = HZ[(buf[p + 2] >> 2) & 3];
    if (!r || !s || (hz && hz !== s)) throw new Error(`mp3 머리글: ${p}`);
    hz = s;
    const len = Math.floor((144000 * r) / s) + ((buf[p + 2] >> 1) & 1);
    if (p + len > buf.length) throw new Error("mp3가 중간에 잘림");
    const head = buf.toString("latin1", p, Math.min(p + 60, p + len));
    if (!frames.length && !tagged && /Xing|Info/.test(head)) {
      // Xing 머리글: 이름, 표시(어떤 칸이 있는지), 그 칸들, 인코더 이름 9자, 21바이트째에 앞뒤 지연
      const x = p + head.search(/Xing|Info/), f = buf.readUInt32BE(x + 4);
      const t = x + 8 + (f & 1 ? 4 : 0) + (f & 2 ? 4 : 0) + (f & 4 ? 100 : 0) + (f & 8 ? 4 : 0);
      if (!/^(LAME|Lavf|Lavc)/.test(buf.toString("latin1", t, t + 4))) throw new Error("인코더 지연 정보가 없음: 시간을 따로 맞춰 봐야 한다");
      tagged = true; skip = ((buf[t + 21] << 4) | (buf[t + 22] >> 4)) + DECODER;
    } else frames.push([p, len]);
    p += len;
  }
  return { buf, frames, hz, skip };
}

/** from초에서 to초까지. start는 잘린 파일의 0초가 원래의 몇 초인지 */
export function cut({ buf, frames, hz, skip }, from, to) {
  const at = (s) => Math.floor((s * hz + skip) / SAMPLES);
  const a = Math.max(0, at(from) - LEAD), b = Math.min(frames.length, at(to) + 2);
  const [p] = frames[a], [q, len] = frames[b - 1];
  return { data: buf.subarray(p, q + len), start: (a * SAMPLES - skip) / hz };
}
