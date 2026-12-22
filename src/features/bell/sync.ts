// 기기 통신(POST /functions/v1/bell-sync) 처리. 저장소는 Store로 주입해 Edge Function과 시험이 같은 코드를 쓴다.
// 요청 하나로 상태 보고, 시각, 일정, 명령을 모두 처리한다. 명령 상태 흐름은 로컬 서버 v3.4와 같다.
import type { BellConfig } from "./types.ts";
import type { Slot } from "./timetable.ts";
import { linkedDevicePlan } from "./timetable.ts";

export type DeviceReport = {
  id: string; boot: string; fw?: string; muted?: boolean; playing?: boolean; enabled?: boolean; volume?: number;
  crc?: string; rssi?: number; snd?: string; ack?: { seq: number; state: string };
};
export type SoundRow = { id: string; audio_hash: string | null; audio_size: number | null };
export type FirmwareRow = { version: string; url: string; md5: string; size: number };
export type Command = { seq: number; device_id: string; boot: string; action: string; sound: number; state: string; created_at: number };
export type DeviceRow = { id: string; token_hash: string | null; seen_at: number | null; state: Record<string, unknown> | null };

export interface Store {
  device(id: string): Promise<DeviceRow | null>;
  saveDevice(id: string, state: Record<string, unknown>, seenAt: number): Promise<void>;
  commands(id: string): Promise<Command[]>;  // 진행 중(queued/sent/received/playing)만
  setCommand(seq: number, state: string, detail?: string): Promise<void>;
  config(): Promise<BellConfig | null>;
  slots(): Promise<Slot[]>;
  sounds(): Promise<SoundRow[]>;          // 종 MP3 목록(내용 없이)
  audio(id: string): Promise<string | null>;  // base64 mp3
  firmware(): Promise<FirmwareRow | null>;    // 기기에 알릴 펌웨어(active)
}

export const RECEIVE_LIMIT = 12_000, STATE_EVERY = 60_000;
const ORDER = ["queued", "sent", "received", "playing"];
const FINAL: Record<string, string> = { done: "", failed: "기기가 재생하지 못했습니다", blocked: "기기 버튼으로 차단된 상태입니다", stopped: "" };

export async function sha256(text: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export class HttpError extends Error {
  status: number;
  constructor(status: number, msg: string) { super(msg); this.status = status; }
}

const valid = (r: DeviceReport) => r && typeof r.id === "string" && /^[A-F0-9]{12}$/.test(r.id) && typeof r.boot === "string" && r.boot.length > 0 && r.boot.length <= 32;
const same = (a: Record<string, unknown> | null, b: Record<string, unknown>) => !!a && Object.keys(b).every((k) => k === "rssi" || a[k] === b[k]);

async function auth(token: string | null, id: string, store: Store) {
  if (!token) throw new HttpError(401, "token");
  const dev = await store.device(id);
  // 다른 기기의 토큰, 폐기된 토큰(token_hash null)은 모두 거절
  if (!dev?.token_hash || dev.token_hash !== (await sha256(token))) throw new HttpError(401, "token");
  return dev;
}

const num = (id: string) => (id === "PREVOICE" ? 16 : Number(id.slice(5)));  // 기기 소리 번호(16 = 예비종 음성)

/** 기기가 받아 둘 종 MP3 목록. "번호:해시:크기,..." 와 그 요약 해시(기기가 다 받으면 snd로 돌려준다) */
export async function soundList(rows: SoundRow[]) {
  const list = rows.filter((x) => /^(CHIME\d+|PREVOICE)$/.test(x.id) && x.audio_hash).map((x) => [num(x.id), x.audio_hash, x.audio_size ?? 0] as const)
    .sort((a, b) => a[0] - b[0]).map((x) => x.join(":")).join(",");
  return { sounds: list, snd: (await sha256(list)).slice(0, 8) };
}

/** GET ?id=기기&sound=번호 : 종 MP3 내려받기 */
export async function handleSound(token: string | null, id: string, n: number, store: Store) {
  if (!/^[A-F0-9]{12}$/.test(id) || !(n >= 0 && n <= 16)) throw new HttpError(400, "sound");
  await auth(token, id, store);
  const b64 = await store.audio(n === 16 ? "PREVOICE" : `CHIME${n}`);
  if (!b64) throw new HttpError(404, "sound");
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

/** GET ?id=기기&fw=버전 : 원격 업데이트. 지금 알리는 버전만 받을 수 있다. 내려받을 주소를 돌려준다 */
export async function handleFirmware(token: string | null, id: string, v: string, store: Store) {
  if (!/^[A-F0-9]{12}$/.test(id)) throw new HttpError(400, "fw");
  await auth(token, id, store);
  const fw = await store.firmware();
  if (!fw || fw.version !== v) throw new HttpError(404, "fw");
  return fw;
}

export async function handleSync(token: string | null, r: DeviceReport, store: Store, now = Date.now()) {
  if (!token) throw new HttpError(401, "token");
  if (!valid(r)) throw new HttpError(400, "report");
  const dev = await auth(token, r.id, store);

  const state = { boot: r.boot, fw: r.fw ?? "", muted: !!r.muted, playing: !!r.playing, enabled: !!r.enabled, volume: r.volume ?? 0, crc: r.crc ?? "", rssi: r.rssi ?? 0 };
  // D1/DB 쓰기를 아끼려고 값이 바뀌었거나 60초가 지났을 때만 쓴다
  if (!same(dev.state, state) || !dev.seen_at || now - dev.seen_at >= STATE_EVERY) await store.saveDevice(r.id, state, now);

  let command: { seq: number; action: string; sound: number } | undefined;
  for (const c of await store.commands(r.id)) {
    if (c.boot !== r.boot) { await store.setCommand(c.seq, "stopped", "기기가 다시 켜졌습니다"); continue; }  // 재부팅 전 명령은 버린다
    if (r.ack?.seq === c.seq && r.ack.state in FINAL) { await store.setCommand(c.seq, r.ack.state, FINAL[r.ack.state]); continue; }
    let st = c.state;
    if (r.ack?.seq === c.seq && ORDER.indexOf(r.ack.state) > ORDER.indexOf(st)) await store.setCommand(c.seq, (st = r.ack.state));
    if (ORDER.indexOf(st) < 2 && now - c.created_at > RECEIVE_LIMIT) { await store.setCommand(c.seq, "timeout", "기기가 받지 못했습니다"); continue; }  // 뒤늦게 울리지 않게
    if (ORDER.indexOf(st) < 2) {
      if (st === "queued") await store.setCommand(c.seq, "sent");
      command = { seq: c.seq, action: c.action, sound: c.sound };  // 같은 seq는 기기가 한 번만 실행
    }
  }

  const out: Record<string, unknown> = { now, enabled: false, volume: 0 };
  const cfg = await store.config();
  if (cfg) {
    try {
      const p = linkedDevicePlan(cfg, r.id, await store.slots());
      Object.assign(out, { enabled: p.enabled, volume: p.volume, crc: p.crc });
      if (p.crc !== r.crc) out.plan = p.plan;
    } catch { delete out.enabled; delete out.volume; }  // 계산 실패: 기기는 가진 일정을 그대로 쓴다
  }
  const snd = await soundList(await store.sounds());
  out.snd = snd.snd;
  if (snd.snd !== r.snd) out.sounds = snd.sounds;  // 기기가 아직 다 받지 못했으면 목록을 보낸다
  const fw = await store.firmware();
  if (fw && r.fw && r.fw !== fw.version) out.ota = { v: fw.version, size: fw.size, md5: fw.md5 };  // 4.2부터 스스로 설치
  if (command) out.command = command;
  return out;
}
