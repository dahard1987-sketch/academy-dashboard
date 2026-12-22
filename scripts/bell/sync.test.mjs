// 기기 통신 시험(메모리 저장소). 사용: npm run test:bell
import test from "node:test";
import assert from "node:assert/strict";
import { handleFirmware, handleSound, handleSync, sha256, RECEIVE_LIMIT } from "../../src/features/bell/sync.ts";

const ID = "80CEE2B1E87C", OTHER = "AAAAAAAAAAAA";
const cfg = { Version: 6, enabled: true, volume: 100, Week: [null, "p", null, null, null, null, null], Overrides: [],
  Presets: [{ Id: "p", Name: "p", Items: [{ Id: "a", Name: "a", Kind: "Single", Start: 600, End: 600, PreMode: "None", PreMinutes: 0, PreSound: "PREVOICE",
    PreVolume: 0, StartSound: "CHIME0", StartVolume: 50, EndEnabled: false, EndSound: "CHIME0", EndVolume: 0 }] }],
  Settings: { DefaultPreMinutes: 2, DefaultPreSound: "PREVOICE", DefaultPreVolume: 60 },
  rooms: { R1: { name: "R1", enabled: true, volume: 80, link: true } }, deviceSettings: { [ID]: { name: "302", roomId: "R1" } } };

async function mem() {
  const s = { devices: new Map(), cmds: [], writes: 0, cfg: structuredClone(cfg), slotRows: [{ weekday: 1, start_time: "09:00", end_time: "11:00", room_id: "R1" }] };
  s.devices.set(ID, { id: ID, token_hash: await sha256("tok"), seen_at: null, state: null });
  s.devices.set(OTHER, { id: OTHER, token_hash: await sha256("tok2"), seen_at: null, state: null });
  s.api = {
    device: async (id) => s.devices.get(id) ?? null,
    saveDevice: async (id, state, seen) => { s.writes++; Object.assign(s.devices.get(id), { state, seen_at: seen }); },
    commands: async (id) => s.cmds.filter((c) => c.device_id === id && ["queued", "sent", "received", "playing"].includes(c.state)).map((c) => ({ ...c })),
    setCommand: async (seq, state, detail) => Object.assign(s.cmds.find((c) => c.seq === seq), { state }, detail !== undefined && { detail }),
    config: async () => s.cfg, slots: async () => s.slotRows,
    sounds: async () => s.sounds.map(({ id, audio_hash, audio_size }) => ({ id, audio_hash, audio_size })),
    audio: async (id) => s.sounds.find((x) => x.id === id)?.audio ?? null,
    firmware: async () => s.firmware ?? null,
  };
  s.sounds = [{ id: "CHIME3", audio_hash: "aaaa1111", audio_size: 3, audio: btoa("abc") }, { id: "CHIME0", audio_hash: null, audio_size: null, audio: null },
    { id: "PREVOICE", audio_hash: "bbbb2222", audio_size: 3, audio: btoa("xyz") }];
  s.cmd = (seq, at, boot = "b1") => s.cmds.push({ seq, device_id: ID, boot, action: "play", sound: 3, state: "queued", created_at: at, detail: "" });
  return s;
}
const rep = (o = {}) => ({ id: ID, boot: "b1", fw: "4.0.0", crc: "", volume: 80, enabled: true, ...o });

test("토큰 없음, 다른 기기 토큰, 폐기된 토큰은 거절", async () => {
  const s = await mem();
  await assert.rejects(handleSync(null, rep(), s.api), { status: 401 });
  await assert.rejects(handleSync("tok2", rep(), s.api), { status: 401 });
  await assert.rejects(handleSync("tok", rep({ id: "nope" }), s.api), { status: 400 });
  s.devices.get(ID).token_hash = null;
  await assert.rejects(handleSync("tok", rep(), s.api), { status: 401 });
});
test("일정은 crc가 다를 때만 보낸다", async () => {
  const s = await mem();
  const a = await handleSync("tok", rep(), s.api, 1000);
  assert.ok(a.plan.startsWith("P1;") && a.enabled && a.volume === 80);
  const b = await handleSync("tok", rep({ crc: a.crc }), s.api, 2000);
  assert.equal(b.plan, undefined); assert.equal(b.crc, a.crc);
});
test("상태는 바뀌었거나 60초가 지났을 때만 쓴다", async () => {
  const s = await mem();
  await handleSync("tok", rep(), s.api, 1000); await handleSync("tok", rep({ rssi: -50 }), s.api, 5000);
  assert.equal(s.writes, 1);
  await handleSync("tok", rep({ muted: true }), s.api, 6000); await handleSync("tok", rep({ muted: true }), s.api, 70000);
  assert.equal(s.writes, 3);
});
test("같은 명령은 응답이 유실돼도 같은 seq로만 다시 간다, 끝나면 안 간다", async () => {
  const s = await mem(); s.cmd(7, 1000);
  const a = await handleSync("tok", rep(), s.api, 2000), b = await handleSync("tok", rep(), s.api, 3000);
  assert.deepEqual(a.command, { seq: 7, action: "play", sound: 3 }); assert.deepEqual(b.command, a.command);
  const c = await handleSync("tok", rep({ ack: { seq: 7, state: "playing" } }), s.api, 4000);
  assert.equal(c.command, undefined); assert.equal(s.cmds[0].state, "playing");
  await handleSync("tok", rep({ ack: { seq: 7, state: "done" } }), s.api, 30000);
  assert.equal(s.cmds[0].state, "done");
});
test("12초 안에 못 받으면 timeout, 재부팅 전 명령은 버린다", async () => {
  const s = await mem(); s.cmd(1, 0); s.cmd(2, 0, "old");
  const r = await handleSync("tok", rep(), s.api, RECEIVE_LIMIT + 1);
  assert.equal(r.command, undefined);
  assert.deepEqual(s.cmds.map((c) => c.state), ["timeout", "stopped"]);
});
test("미배정 기기는 울리지 않는다, 설정 계산이 실패하면 기존 일정 유지", async () => {
  const s = await mem(); s.cfg.deviceSettings[ID].roomId = null;
  assert.equal((await handleSync("tok", rep(), s.api)).enabled, false);
  s.cfg = { broken: true };
  const r = await handleSync("tok", rep(), s.api);
  assert.ok(!("enabled" in r) && !("plan" in r) && typeof r.now === "number");
});

test("종 MP3: 목록은 기기가 다 받을 때까지만 보내고, 토큰이 맞아야 내려받는다", async () => {
  const s = await mem();
  const a = await handleSync("tok", rep(), s.api, 1000);
  assert.equal(a.sounds, "3:aaaa1111:3,16:bbbb2222:3");
  const b = await handleSync("tok", rep({ snd: a.snd }), s.api, 2000);
  assert.equal(b.sounds, undefined);
  assert.equal(new TextDecoder().decode(await handleSound("tok", ID, 3, s.api)), "abc");
  await assert.rejects(handleSound("tok2", ID, 3, s.api), { status: 401 });
  await assert.rejects(handleSound("tok", ID, 0, s.api), { status: 404 });
  assert.equal(new TextDecoder().decode(await handleSound("tok", ID, 16, s.api)), "xyz");
  await assert.rejects(handleSound("tok", ID, 17, s.api), { status: 400 });
});

test("원격 업데이트: 버전이 다른 기기에만 알리고, 알린 버전만 받는다", async () => {
  const s = await mem();
  assert.equal((await handleSync("tok", rep({ fw: "4.1.0" }), s.api)).ota, undefined);
  s.firmware = { version: "4.2.0", url: "https://github.com/x/y.bin", md5: "0".repeat(32), size: 1000 };
  assert.deepEqual((await handleSync("tok", rep({ fw: "4.1.0" }), s.api)).ota, { v: "4.2.0", size: 1000, md5: "0".repeat(32) });
  assert.equal((await handleSync("tok", rep({ fw: "4.2.0" }), s.api)).ota, undefined);
  assert.equal((await handleFirmware("tok", ID, "4.2.0", s.api)).url, "https://github.com/x/y.bin");
  await assert.rejects(handleFirmware("tok", ID, "4.1.9", s.api), { status: 404 });
  await assert.rejects(handleFirmware("tok2", ID, "4.2.0", s.api), { status: 401 });
});
