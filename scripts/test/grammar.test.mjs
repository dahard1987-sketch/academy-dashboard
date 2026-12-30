// 문법 활동: 목록의 숫자가 문항과 같은지, 어떤 설정으로도 풀 수 있는 문항이 나오는지, 다시 나오기
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const { ACTIVITIES, loadActivity } = await import("../../src/apps/grammar/registry.ts");
const { TOPICS, readParams, stepsOf, bankSize } = await import("../../src/apps/grammar/activities/bank/list.ts");
const { parse, bankItems, gradeBank, sentenceOf, split } = await import("../../src/apps/grammar/activities/bank/items.ts");
const { drawItems, queueOf } = await import("../../src/apps/grammar/Runner.tsx");

const lines = (key) => fs.readFileSync(new URL(`../../src/apps/grammar/activities/bank/${key}.ts`, import.meta.url), "utf8").replace(/\r/g, "").match(/`([^`]*)`/)[1];
/** 설정 하나씩, 그리고 기본 */
const variants = (a) => [a.defaults.params ?? {}, ...(a.settings ?? []).flatMap((s) => s.options.map((o) => ({ ...a.defaults.params, [s.key]: s.one ? o.value : [o.value] })))];

test("문장 은행: 형식, 포인트, 문장 수, 번호", () => {
  const ids = new Map();
  for (const t of TOPICS) {
    const rows = lines(t.key).split("\n").map(parse);
    for (const p of t.points) for (const l of [1, 2, 3]) {
      const mine = rows.filter((r) => r.point === p.key && r.level === l);
      assert.equal(mine.length, p.n[l - 1], `${t.key} ${p.key} ${l}`);
      assert.equal(mine.filter((r) => r.chunks.length > 1).length, p.cut?.[l - 1] ?? 0, `${t.key} ${p.key} ${l} 배열`);
    }
    assert.ok(rows.every((r) => t.points.some((p) => p.key === r.point)), t.key);
    for (const r of rows) { assert.ok(!ids.has(r.id), `번호 겹침 ${r.before} / ${ids.get(r.id)}`); ids.set(r.id, r.before); assert.ok(r.ko && r.wrong && !r.right.includes(r.wrong), r.before); }
  }
});

test("모든 활동: 모든 설정에서 적힌 수만큼 나오고 번호가 겹치지 않는다", async () => {
  assert.equal(new Set(ACTIVITIES.map((a) => a.key)).size, ACTIVITIES.length);
  for (const meta of ACTIVITIES) {
    const A = await loadActivity(meta.key);
    assert.equal(A.maxQuestions, meta.maxQuestions, meta.key);
    assert.deepEqual(A.defaults.questionCount <= meta.maxQuestions, true, meta.key);
    for (const params of variants(meta)) {
      const size = meta.size?.(params) ?? meta.maxQuestions, name = `${meta.key} ${JSON.stringify(params)}`;
      assert.ok(size > 0, name);
      const all = A.prepare({ ...meta.defaults, questionCount: size, params }, 7);
      assert.equal(all.length, size, name);
      assert.equal(new Set(all.map((x) => x.id)).size, size, name);
      if (!meta.fixed) assert.equal(A.prepare({ ...meta.defaults, questionCount: Math.min(5, size), params }, 8).length, Math.min(5, size), name);
      assert.deepEqual(JSON.parse(JSON.stringify(all)), all, `${name}: 저장했다가 이어 풀 수 있어야 한다`);
    }
    for (const p of meta.presets ?? []) assert.ok(meta.size(p.params) >= 20, `${meta.key} ${p.name}`);
  }
});

test("문장 은행: 정답은 맞고 오답은 틀리다", () => {
  for (const t of TOPICS) for (const how of ["pick", "ox", "fix", "write", "order"]) {
    const p = readParams(t, { how: [how] });
    for (const x of bankItems(lines(t.key), { ...p, steps: stepsOf(p.how) }, bankSize(t, { how: [how] }), 3)) {
      const good = how === "ox" ? (x.shown === x.right[0] ? "O" : "X") : how === "order" ? sentenceOf(x) : x.right[0];
      const bad = how === "ox" ? (good === "O" ? "X" : "O") : how === "order" ? x.cards.join(" ") : x.wrong;
      assert.ok(gradeBank(x, good), `${how} ${good}`);
      assert.ok(!gradeBank(x, bad), `${how} ${x.before}[${bad}]${x.after}`);
      if (how === "order") assert.equal([...x.cards].sort().join(" ").length, sentenceOf(x).length);
      if (how === "write" || how === "fix") for (const r of x.right) assert.ok(gradeBank(x, ` ${r.toUpperCase()} `), r);
    }
  }
});

test("설정을 겹쳐 골라도 적힌 수만큼 나오고, 모자라면 다른 문항으로 채워 낸 수를 맞춘다", async () => {
  for (const t of TOPICS) {
    const A = await loadActivity(t.key), meta = ACTIVITIES.find((a) => a.key === t.key);
    for (const p of t.points) for (const l of ["1", "2", "3"]) for (const h of ["pick", "ox", "fix", "write", "order"]) {
      const c = { ...meta.defaults, questionCount: 12, params: { points: [p.key], levels: [l], how: [h] } }, name = `${t.key} ${p.key} ${l} ${h}`;
      assert.equal(A.prepare({ ...c, questionCount: 200 }, 5).length, meta.size(c.params), name);
      const got = drawItems(A, c, 5);
      assert.equal(got.length, 12, name); assert.equal(new Set(got.map((x) => x.id)).size, 12, name);
    }
  }
  const E = await loadActivity("error"), R = await loadActivity("role");
  assert.equal(drawItems(E, { ...E.defaults, questionCount: 60, params: { points: ["agree"] } }, 1).length, 60);
  assert.equal(drawItems(R, { ...R.defaults, questionCount: 200, params: { level: "2" } }, 1).length, 200);
});

test("모르는 설정이면 전체로, 모자란 단계의 몫은 다른 단계로", () => {
  const t = TOPICS[0];
  assert.deepEqual(readParams(t, { points: ["없음"], how: ["없음"] }), readParams(t, undefined));
  assert.deepEqual(split(10, [2, 9]), [2, 8]);
  assert.deepEqual(split(10, [2, 3]), [2, 3]);
  assert.deepEqual(split(5, [9, 9]), [3, 2]);
});

test("틀린 문항은 맞힐 때까지 다시 나온다", async () => {
  const A = await loadActivity("voice"), items = A.prepare({ ...A.defaults, questionCount: 8 }, 1);
  const right = (x) => (x.type === "ox" ? (x.shown === x.right[0] ? "O" : "X") : x.right[0]);
  const answers = [];
  for (let i = 0; i < 100 && queueOf(A, items, answers).length > answers.length; i++) { const x = queueOf(A, items, answers)[i]; answers.push(i < 3 ? "?" : right(x)); }
  assert.equal(answers.length, 11);
  for (const x of items) assert.ok(queueOf(A, items, answers).some((q, i) => q.id === x.id && A.grade(q, answers[i])));
});
