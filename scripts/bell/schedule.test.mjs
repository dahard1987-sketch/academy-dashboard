// 종 계산 대조 시험: 로컬 서버 v3.4(server.py) 결과와 같은지. 사용: node --test scripts/bell/
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { devicePlan, validateConfig, crc32 } from "../../src/features/bell/schedule.ts";

const cases = JSON.parse(fs.readFileSync(new URL("./vectors.json", import.meta.url), "utf8"));
const fresh = () => structuredClone(cases.find((c) => c.config.Presets[0].Items.length && c.config.Overrides.length).config);

test("기기별 일정이 server.py와 같다", () => {
  for (const c of cases) { validateConfig(c.config); for (const [id, want] of Object.entries(c.expect)) assert.deepEqual(devicePlan(c.config, id), want); }
});
test("CRC32 기준값", () => assert.equal(crc32("123456789"), "cbf43926"));
test("잘못된 설정은 거절한다", () => {
  const bad = [(d) => (d.volume = 129), (d) => (d.volume = 1.5), (d) => (d.enabled = 1), (d) => d.Week.pop(), (d) => (d.Week[0] = "없음"),
    (d) => (d.Presets[0].Items[0].Start = 1440), (d) => (d.Presets[0].Items[0].StartSound = "PREVOICE"), (d) => (d.Presets[0].Items[0].StartVolume = "80"),
    (d) => d.Presets.push(d.Presets[0]), (d) => (d.Overrides[0].From = "2026-13-01"), (d) => (d.Overrides[0].To = "2020-01-01"), (d) => (d.rooms.r0.volume = -1),
    (d) => (d.rooms.r0.name = " "), (d) => (d.deviceSettings.AAAAAAAAAAAA.roomId = "없음"), (d) => (d.deviceSettings.zzz = { name: "x", roomId: null }),
    (d) => (d.Version = 5), (d) => delete d.Settings];
  for (const f of bad) { const d = fresh(); f(d); assert.throws(() => validateConfig(d), undefined, f.toString()); }
});
