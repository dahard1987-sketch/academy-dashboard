// 설정 저장 순서와 병합 시험. 사용: npm run test:bell
import test from "node:test";
import assert from "node:assert/strict";
import { ConfigSync } from "../../src/features/bell/configSync.ts";
import { mergeConfig } from "../../src/features/bell/merge.ts";

const item = (Id, Start, End) => ({ Id, Name: Id, Kind: "Class", Start, End, PreMode: "None", PreMinutes: 0, PreSound: "PREVOICE", PreVolume: 50,
  StartSound: "CHIME1", StartVolume: 100, EndEnabled: true, EndSound: "CHIME2", EndVolume: 100 });
const room = (name) => ({ name, enabled: true, volume: 100, link: false, mode: "selected", items: ["a"] });
const conf = () => ({ Version: 6, enabled: true, volume: 100,
  Presets: [{ Id: "p1", Name: "월수금", Items: [item("a", 960, 1010), item("b", 1020, 1070)] }, { Id: "p2", Name: "시험", Items: [item("c", 600, 650)] }],
  Week: [null, "p1", null, "p1", null, "p1", null], Overrides: [],
  Settings: { DefaultPreMinutes: 2, DefaultPreSound: "PREVOICE", DefaultPreVolume: 60 },
  rooms: { R1: room("1"), R2: room("2") }, deviceSettings: {} });
const edit = (c, f) => { const x = structuredClone(c); f(x); return x; };
const sleep = (ms) => new Promise((z) => setTimeout(z, ms));

/** bell_save와 같은 규칙의 서버 + 탭 하나씩 */
function server() {
  const s = { revision: 1, data: conf(), saveId: "", past: {}, saves: 0, conflicts: 0, lose: 0, down: false };
  s.save = async (config, base, id) => {
    const down = s.down;
    await sleep(2);
    if (down) return { error: "fetch" };
    let r;
    if (s.saveId === id) r = { revision: s.revision };
    else if (s.revision !== base) { s.conflicts++; return { conflict: true }; }
    else { s.past[s.revision] = s.data; s.revision++; s.saves++; s.data = structuredClone(config); s.saveId = id; r = { revision: s.revision }; }
    if (s.lose > 0) { s.lose--; return { error: "fetch" }; }
    return r;
  };
  s.load = async () => { if (s.down) throw new Error("fetch"); return { revision: s.revision, config: structuredClone(s.data) }; };
  s.tab = (box = new Map(), user = "u1") => {
    const t = new ConfigSync({ save: s.save, load: s.load, past: async (r) => s.past[r], wait: { edit: 3, retry: 15, clash: 1 },
      store: { list: (p) => [...box].filter(([k]) => k.startsWith(p)), set: (k, v) => box.set(k, v), remove: (k) => box.delete(k) } });
    const receive = t.receive.bind(t); t.receive = (x, u = user) => receive(x, u);
    return t;
  };
  return s;
}
const done = async (t) => { for (let i = 0; i < 200; i++) { await sleep(5); if (t.snapshot().state === "saved") return; } assert.fail("저장이 끝나지 않음"); };

test("저장 직후 옛 조회 결과가 다시 들어와도 되돌아가지 않고, 잇단 수정이 충돌하지 않는다", async () => {
  const s = server(), t = s.tab(), old = await s.load();
  t.receive(old);
  for (let v = 1; v <= 5; v++) { t.update((c) => { c.volume = v; }); await done(t); t.receive({ ...old }); assert.equal(t.snapshot().draft.volume, v); }
  assert.deepEqual([s.data.volume, s.saves, s.conflicts], [5, 5, 0]);
});

test("저장됐지만 응답을 잃은 사이 또 고쳐도 자기 저장과 충돌하지 않는다", async () => {
  const s = server(), t = s.tab(); t.receive(await s.load());
  s.lose = 1; t.update((c) => { c.volume = 10; }); await sleep(8);
  t.update((c) => { c.rooms.R1.volume = 20; }); await done(t);
  assert.deepEqual([s.data.volume, s.data.rooms.R1.volume, s.saves, s.conflicts], [10, 20, 2, 0]);
});

test("두 사람이 서로 다른 것을 고치면 둘 다 남는다", async () => {
  const s = server(), a = s.tab(), b = s.tab(); a.receive(await s.load()); b.receive(await s.load());
  a.update((c) => { c.rooms.R1.volume = 11; c.Week[1] = "p2"; }); b.update((c) => { c.rooms.R2.volume = 22; c.Week[2] = "p1"; c.rooms.R1.enabled = false; });
  await done(a); await done(b);
  assert.deepEqual([s.data.rooms.R1.volume, s.data.rooms.R1.enabled, s.data.rooms.R2.volume, s.data.Week[1], s.data.Week[2]], [11, false, 22, "p2", "p1"]);
  assert.equal(a.snapshot().notice + b.snapshot().notice, "");
});

test("연결이 끊긴 채 화면을 닫아도 다시 열면 합쳐서 저장하고, 같은 값은 서버 쪽을 둔다", async () => {
  const s = server(), box = new Map(), a = s.tab(box), b = s.tab(); a.receive(await s.load()); b.receive(await s.load());
  s.down = true; a.update((c) => { c.volume = 5; c.rooms.R1.volume = 55; }); await sleep(10); a.reset();
  s.down = false; b.update((c) => { c.volume = 77; }); await done(b);
  const again = s.tab(box); again.receive(await s.load()); await done(again);
  assert.deepEqual([s.data.volume, s.data.rooms.R1.volume, box.size], [77, 55, 0]);
});

test("저장됐지만 응답을 잃은 뒤 남이 같은 값을 고치면 되돌리지 않는다", async () => {
  const s = server(), a = s.tab(), b = s.tab(); a.receive(await s.load());
  s.lose = 1; a.update((c) => { c.volume = 10; }); await sleep(9);
  b.receive(await s.load()); b.update((c) => { c.volume = 20; }); await done(b); await done(a);
  assert.deepEqual([s.data.volume, a.snapshot().draft.volume], [20, 20]);
});

test("되살린 수정 뒤에 다른 것을 고쳐도 서버의 새 값을 덮지 않는다", async () => {
  const s = server(), box = new Map(), a = s.tab(box), b = s.tab(); a.receive(await s.load()); b.receive(await s.load());
  s.down = true; a.update((c) => { c.volume = 10; }); await sleep(8); a.reset();
  s.down = false; b.update((c) => { c.volume = 20; }); await done(b);
  const again = s.tab(box); again.receive(await s.load()); again.update((c) => { c.rooms.R1.volume = 5; }); await done(again);
  assert.deepEqual([s.data.volume, s.data.rooms.R1.volume], [20, 5]);
});

test("두 탭의 못 보낸 수정이 모두 남고, 다른 계정으로는 나가지 않는다", async () => {
  const s = server(), box = new Map(), a = s.tab(box), b = s.tab(box); a.receive(await s.load()); b.receive(await s.load());
  s.down = true; a.update((c) => { c.volume = 10; }); b.update((c) => { c.rooms.R1.volume = 5; }); await sleep(8); a.reset(); b.reset(); s.down = false;
  const other = s.tab(box, "u2"); other.receive(await s.load()); await sleep(30);
  assert.deepEqual([s.saves, other.snapshot().draft.volume, box.size], [0, 100, 2]);
  const mine = s.tab(box); mine.receive(await s.load()); await done(mine);
  assert.deepEqual([s.data.volume, s.data.rooms.R1.volume, box.size], [10, 5, 0]);
});

test("교실 삭제가 섞여 일부만 합쳐져도 멈추지 않는다", async () => {
  const s = server(), a = s.tab(), b = s.tab(); a.receive(await s.load()); b.receive(await s.load());
  b.update((c) => { c.Presets.pop(); }); await done(b);
  a.update((c) => { delete c.rooms.R2; c.Week[0] = "p2"; }); await done(a);
  assert.deepEqual([Object.keys(s.data.rooms), s.data.Week[0], a.snapshot().notice.endsWith(": 일요일")], [["R1"], null, true]);
  a.update((c) => { c.volume = 3; }); await done(a); assert.equal(s.data.volume, 3);
});

test("병합: 추가, 삭제, 배정", () => {
  const b = conf();
  const mine = edit(b, (c) => { c.Presets[0].Items.splice(1, 0, item("n1", 1011, 1019)); c.Presets[1].Name = "바꾼 이름"; c.rooms.R1.items = ["a", "b"]; });
  const theirs = edit(b, (c) => { c.Presets[0].Items = c.Presets[0].Items.filter((i) => i.Id !== "a"); c.Presets.pop(); c.rooms.R1.items = []; });
  const { config, dropped } = mergeConfig(b, mine, theirs, "mine");
  assert.deepEqual(config.Presets.map((p) => [p.Id, p.Items.map((i) => i.Id)]), [["p1", ["b", "n1"]]]); // 앞 수업이 지워졌으면 끝에
  assert.deepEqual([config.rooms.R1.items, dropped], [["b"], []]);
});

test("병합: 맞지 않는 수정만 빼고 이름을 알린다", () => {
  const b = conf();
  const mine = edit(b, (c) => { c.Week[2] = "p2"; c.volume = 33; }), theirs = edit(b, (c) => { c.Presets.pop(); });
  const { config, dropped } = mergeConfig(b, mine, theirs, "mine");
  assert.deepEqual([config.Week[2], config.volume, dropped], [null, 33, ["화요일"]]);
});

test("병합: 키 순서만 다른 것은 바뀐 것이 아니다", () => {
  const b = conf(), flip = { ...Object.fromEntries(Object.entries(b).reverse()) };
  assert.deepEqual(mergeConfig(b, flip, edit(b, (c) => { c.volume = 1; }), "mine").config.volume, 1);
});
