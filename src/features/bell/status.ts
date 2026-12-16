// 상태 줄 계산: 다음 종, 종이 울리지 않는 이유.
import type { BellConfig } from "./types.ts";
import type { Slot } from "./timetable.ts";
import { linkedDevicePlan } from "./timetable.ts";
import { online, type Device, type Room } from "./api.ts";

export const SOUNDS = [...Array.from({ length: 16 }, (_, i) => `CHIME${i}`), "PREVOICE"] as const;
let names: Record<string, string> = {};
/** 소리 이름(bell_sounds). 화면이 불러온 뒤 setSoundNames로 채운다 */
export const setSoundNames = (m: Record<string, string>) => { names = m; };
export const soundName = (id: string) => names[id] ?? (id === "PREVOICE" ? "안내 음성" : id === "CHIME0" ? "소녀의 기도" : `종 ${id.slice(5)}`);
export const hm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
export const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

const dayNum = (d: Date) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);

/** 기기용 문자열에서 그날 울릴 [분, 음량] 목록 */
export function dayBells(plan: string, date: Date): [number, number][] {
  const parts = plan.split(";"), week = parts[1].slice(2).split(",").map(Number), tables = parts.filter((p) => p.startsWith("S:")).map((p) => p.slice(2));
  const n = dayNum(date), ov = parts[2].slice(2).split(",").filter(Boolean).map((o) => o.split(":").map(Number)).find(([a, b]) => a <= n && n <= b);
  const t = tables[ov ? ov[2] : week[date.getDay()]] ?? "";
  return t ? t.split(",").map((x) => { const [m, v] = x.split(":").map(Number); return [m, v]; }) : [];
}

/** 연결된 기기 기준 다음 종. 7일 안에 없으면 null */
export function nextBell(d: BellConfig, slots: Slot[], devices: Device[], now: Date) {
  if (!d.enabled) return null;
  const plans = devices.filter((x) => x.active).map((x) => linkedDevicePlan(d, x.id, slots)).filter((p) => p.enabled && p.volume > 0);
  for (let k = 0; k < 8; k++) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + k), cur = k ? -1 : now.getHours() * 60 + now.getMinutes();
    const mins = plans.flatMap((p) => dayBells(p.plan, day)).filter(([m, v]) => m > cur && v > 0).map(([m]) => m);
    if (mins.length) { const m = Math.min(...mins); return { day, minute: m, at: new Date(day.getTime() + m * 60000) }; }
  }
  return null;
}

export type Warning = { text: string; tab?: "rooms" | "presets" };
export function warnings(d: BellConfig, devices: Device[], rooms: Room[], now: number): Warning[] {
  const out: Warning[] = [], on = devices.filter((x) => online(x, now));
  const roomOf = (id: string) => { const r = d.deviceSettings[id]?.roomId; return r ? d.rooms[r] : undefined; };
  const name = (id: string) => d.deviceSettings[id]?.name || id;
  if (!d.enabled) out.push({ text: "자동 타종이 꺼져 있어 예약된 종이 울리지 않습니다" });
  if (d.volume === 0) out.push({ text: "전체 음량이 0입니다" });
  if (!d.Presets.length || d.Week.every((x) => !x)) out.push({ text: "요일에 지정된 종 시각표가 없습니다", tab: "presets" });
  if (!devices.some((x) => x.active)) out.push({ text: "등록된 기기가 없습니다", tab: "rooms" });
  else if (!on.length) out.push({ text: "연결된 기기가 없습니다. 켜져 있는 기기는 마지막으로 받은 일정대로 울립니다", tab: "rooms" });
  const free = devices.filter((x) => x.active && !roomOf(x.id));
  if (free.length) out.push({ text: `교실에 배정되지 않은 기기 ${free.length}대는 자동으로 울리지 않습니다`, tab: "rooms" });
  const muted = on.filter((x) => x.state?.muted);
  if (muted.length) out.push({ text: `${muted.map((x) => name(x.id)).join(", ")}: 기기 버튼으로 차단됨. 버튼을 짧게 눌러 해제` });
  const off = [...new Set(devices.filter((x) => x.active && roomOf(x.id) && !roomOf(x.id)!.enabled).map((x) => d.deviceSettings[x.id].roomId!))];
  if (off.length) out.push({ text: `${off.map((r) => rooms.find((x) => x.id === r)?.name ?? r).join(", ")}: 교실 자동 타종 꺼짐`, tab: "rooms" });
  return out;
}
