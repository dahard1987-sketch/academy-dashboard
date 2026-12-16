// 기기 통신(POST /functions/v1/bell-sync) 처리. 저장소는 Store로 주입해 Edge Function과 시험이 같은 코드를 쓴다.
// 요청 하나로 상태 보고, 시각, 일정, 명령을 모두 처리한다. 명령 상태 흐름은 로컬 서버 v3.4와 같다.
import type { BellConfig } from "./types.ts";
import type { Slot } from "./timetable.ts";
import { linkedDevicePlan } from "./timetable.ts";

export type DeviceReport = {
  id: string; boot: string; fw?: string; muted?: boolean; playing?: boolean; enabled?: boolean; volume?: number;
  crc?: string; rssi?: number; ack?: { seq: number; state: string };
};
export type Command = { seq: number; device_id: string; boot: string; action: string; sound: number; state: string; created_at: number };
export type DeviceRow = { id: string; token_hash: string | null; seen_at: number | null; state: Record<string, unknown> | null };

export interface Store {
  device(id: string): Promise<DeviceRow | null>;
  saveDevice(id: string, state: Record<string, unknown>, seenAt: number): Promise<void>;
  commands(id: string): Promise<Command[]>;  // 진행 중(queued/sent/received/playing)만
  setCommand(seq: number, state: string, detail?: string): Promise<void>;
  config(): Promise<BellConfig | null>;
  slots(): Promise<Slot[]>;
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

export async function handleSync(token: string | null, r: DeviceReport, store: Store, now = Date.now()) {
  if (!token) throw new HttpError(401, "token");
  if (!valid(r)) throw new HttpError(400, "report");
  const dev = await store.device(r.id);
  // 다른 기기의 토큰, 폐기된 토큰(token_hash null)은 모두 거절
  if (!dev?.token_hash || dev.token_hash !== (await sha256(token))) throw new HttpError(401, "token");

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
  if (command) out.command = command;
  return out;
}
