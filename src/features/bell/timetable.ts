// 시간표 연계: 교실에 그 시각 수업이 있을 때만 그 교실 종을 정상 음량으로 울린다.
// 종 시각표(프리셋)는 그대로 두고, 교실별 "배정 수업"(rooms[].items)을 timetable_slots에서 계산한다.
import type { BellConfig, BellItem, BellRoom, DevicePlan } from "./types.ts";
import { devicePlan } from "./schedule.ts";

/** timetable_slots 한 줄. weekday는 DB 기준 1=월 ~ 6=토, 시각은 "HH:MM[:SS]". */
export type Slot = { weekday: number; start_time: string; end_time: string; room_id: string | null };

const min = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
// 시작종(또는 단일종)이 수업 시간 안이거나, 수업 구간이 겹치면 그 교실의 수업으로 본다.
const hits = (i: BellItem, s: Slot) => {
  const a = min(s.start_time), b = min(s.end_time);
  return i.Kind === "Single" ? a <= i.Start && i.Start < b : a < i.End && i.Start < b;
};

/**
 * 교실 하나에 적용할 설정. room.link가 켜진 교실만 바꾼다.
 * 요일마다 프리셋을 복제(`<id>@<요일>`)해 그 요일 시간표로 배정하고, 날짜 예외는 어느 요일이든 수업이 있으면 배정한다.
 * 기기에 가는 표는 같은 내용이면 하나로 합쳐지므로 크기는 거의 늘지 않는다.
 */
export function linkRoom(d: BellConfig, roomId: string, slots: Slot[]): BellConfig {
  const room = d.rooms[roomId];
  if (!room?.link) return d;
  const mine = slots.filter((s) => s.room_id === roomId);
  const on = (wd: number) => mine.filter((s) => s.weekday === wd);  // JS 요일(0=일)과 DB 요일(1=월)이 1~6에서 같다
  const items: string[] = [];
  const Presets = [...d.Presets];
  d.Week.forEach((pid, wd) => {
    const p = d.Presets.find((x) => x.Id === pid);
    if (!p) return;
    const day = on(wd);
    const copy = { ...p, Id: `${p.Id}@${wd}`, Items: p.Items.map((i) => ({ ...i, Id: `${i.Id}@${wd}` })) };
    copy.Items.forEach((i) => day.some((s) => hits(i, s)) && items.push(i.Id));
    Presets.push(copy);
  });
  for (const p of d.Presets) for (const i of p.Items) if (mine.some((s) => hits(i, s))) items.push(i.Id);
  const linked: BellRoom = { ...room, mode: "selected", items };
  return {
    ...d, Presets,
    Week: d.Week.map((pid, wd) => (pid && Presets.some((x) => x.Id === `${pid}@${wd}`) ? `${pid}@${wd}` : null)),
    rooms: { ...d.rooms, [roomId]: linked },
  };
}

/** 기기 하나에 보낼 일정. 교실이 시간표 연계면 연계 결과로 계산한다. */
export function linkedDevicePlan(d: BellConfig, deviceId: string, slots: Slot[]): DevicePlan {
  const roomId = d.deviceSettings[deviceId]?.roomId;
  return devicePlan(roomId ? linkRoom(d, roomId, slots) : d, deviceId);
}
