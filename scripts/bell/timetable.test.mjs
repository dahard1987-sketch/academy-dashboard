// 시간표 연계 시험. 사용: node --test scripts/bell/*.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { linkRoom, linkedDevicePlan } from "../../src/features/bell/timetable.ts";
import { devicePlan, validateConfig } from "../../src/features/bell/schedule.ts";

const item = (Id, Start, End, Kind = "Class") => ({ Id, Name: Id, Kind, Start, End, PreMode: "None", PreMinutes: 0, PreSound: "PREVOICE", PreVolume: 50,
  StartSound: "CHIME1", StartVolume: 100, EndEnabled: true, EndSound: "CHIME2", EndVolume: 100 });
const base = () => ({ Version: 6, enabled: true, volume: 100,
  Presets: [{ Id: "mwf", Name: "월수금", Items: [item("a", 960, 1010), item("b", 1020, 1070)] }],
  Week: [null, "mwf", null, "mwf", null, "mwf", null], Overrides: [],
  Settings: { DefaultPreMinutes: 2, DefaultPreSound: "PREVOICE", DefaultPreVolume: 60 },
  rooms: { R1: { name: "Room 1", enabled: true, volume: 100, link: true, idle: "mute" } },
  deviceSettings: { AAAAAAAAAAAA: { name: "x", roomId: "R1" } } });
const slot = (weekday, s, e, room_id = "R1") => ({ weekday, start_time: s, end_time: e, room_id });
const day = (plan, wd) => { const w = plan.split(";")[1].slice(2).split(",").map(Number); return plan.split(";").filter((x) => x.startsWith("S:"))[w[wd]].slice(2); };

test("수업 있는 요일, 그 시각에만 울린다", () => {
  const d = validateConfig(base());
  const { plan } = linkedDevicePlan(d, "AAAAAAAAAAAA", [slot(1, "16:00", "16:50"), slot(3, "17:00:00", "17:50:00"), slot(1, "17:00", "17:50", "R2")]);
  assert.equal(day(plan, 1), "960:100:1,1010:100:2");   // 월: a만
  assert.equal(day(plan, 3), "1020:100:1,1070:100:2");  // 수: b만
  assert.equal(day(plan, 5), "");                       // 금: 수업 없음
  assert.equal(day(plan, 0), "");
});
test("연계를 끄면 기존 계산과 같다", () => {
  const d = base(); d.rooms.R1.link = false;
  assert.deepEqual(linkedDevicePlan(d, "AAAAAAAAAAAA", [slot(1, "16:00", "16:50")]), devicePlan(d, "AAAAAAAAAAAA"));
});
test("수업 없는 시각은 quiet 정책이면 작게 울린다", () => {
  const d = base(); d.rooms.R1.idle = "quiet"; d.rooms.R1.quiet = 8;
  assert.equal(day(linkedDevicePlan(d, "AAAAAAAAAAAA", []).plan, 1), "960:8:1,1010:8:2,1020:8:1,1070:8:2");
});
test("날짜 예외는 어느 요일이든 수업이 있으면 울린다", () => {
  const d = base(); d.Overrides = [{ Id: "o", Name: "보강", From: "2026-12-20", To: "2026-12-20", PresetId: "mwf" }];
  const linked = linkRoom(d, "R1", [slot(2, "16:10", "16:30")]);
  assert.deepEqual(linked.rooms.R1.items, ["a"]);
  validateConfig(linked);
});
test("배정되지 않은 기기는 울리지 않는다", () => {
  const d = base(); d.deviceSettings.AAAAAAAAAAAA.roomId = null;
  assert.equal(linkedDevicePlan(d, "AAAAAAAAAAAA", [slot(1, "16:00", "16:50")]).enabled, false);
});
