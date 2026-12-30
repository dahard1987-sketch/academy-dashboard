// 단어: 답 채점, 보기 넷, 문제에서 답이 새지 않기, 학습 이력의 숫자
import test from "node:test";
import assert from "node:assert/strict";
const { quizSentence, tellsAnswer, hideWord, sameWord } = await import("../../src/core/index.ts");
const { checkForm } = await import("../../src/apps/vocab/forms.ts");
const { choicesFor } = await import("../../src/apps/vocab/engine.ts");
const { ofRun } = await import("../../src/features/history/api.ts");
const { dayNames } = await import("../../src/features/vocab/path.ts");

test("빈칸은 하나씩 채점한다", () => {
  const is = (got, want, r) => assert.equal(checkForm(got, want), r, got.join("|"));
  is(["take", "care of"], ["take", "care of"], "ok"); is(["take care", "of"], ["take", "care of"], "wrong");
  is(["took", "care of"], ["take", "care of"], "form"); is(["operate"], ["operated"], "form"); is(["take", "car of"], ["take", "care of"], "wrong"); is(["cat123"], ["cat"], "wrong");
});

test("뜻이 같은 단어는 보기에 없고, 모자라면 기준을 낮춰 넷을 채운다", () => {
  const c = (id, word, meaning) => ({ id, word, meaning, related: [] });
  const day = [c(1, "criterion", "기준"), c(2, "standard", "기준"), c(3, "a", "사과"), c(4, "b", "사과; 배"), c(5, "d", "배")];
  const got = choicesFor(day[0], day, "en");
  assert.equal(got.length, 4); assert.ok(!got.some((x) => x.id === 2)); assert.ok(got.some((x) => x.id === 1));
  const near = [c(1, "a", "사과"), c(2, "great", "훌륭한, 큰"), c(3, "excellent", "훌륭한, 탁월한"), c(4, "b", "배")], brief = (x) => x.meaning.split(",")[0];
  for (let i = 0; i < 20; i++) { const seen = choicesFor(near[0], near, "en", brief).map(brief); assert.equal(new Set(seen).size, seen.length); }
});

test("예문에 답이 보이면 내지 않는다", () => {
  const T = (a, b, d) => tellsAnswer([[0, a], [1, b], [0, d]]);
  for (const x of [["Use an ", "eraser", " to erase it."], ["I run and ", "running", " is fun"], ["buy what he ", "bought", " it"], ["I have to ", "have", " lunch."]]) assert.ok(T(...x), x.join(""));
  for (const x of [["Bring your ", "partner", " to the party."], ["a piece of ", "pie", " now"], ["I received a ", "recent", " letter"], ["fond of it, ", "take care of", " them"]]) assert.ok(!T(...x), x.join(""));
});

test("다른 표현을 적은 괄호를 뺀다", () => {
  assert.deepEqual(quizSentence({ en: [[0, "have a "], [1, "check"], [0, "[a ch"], [0, "eck-up]"], [0, " now"]], ko: [[0, "[이 양식을 확인하세요]"]] }), { en: [[0, "have a "], [1, "check"], [0, " now"]], ko: [[0, "[이 양식을 확인하세요]"]] });
  for (const [m, w, r] of [["(pl. mice) 쥐", "mouse", "쥐"], ["확인[check]", "check", "확인"], ["은퇴[퇴직]하다", "retire", "은퇴[퇴직]하다"], ["(pl.) 안경", "spectacle", "(pl.) 안경"]]) assert.equal(hideWord(m, w), r);
  assert.ok(sameWord("bought", "buy")); assert.ok(!sameWord("recent", "receive"));
});

test("학습 이력: 끝낸 것은 처음에 맞힌 수, 하는 중은 해결한 수, 열기만 한 것은 뺀다", () => {
  const run = (x) => ({ id: "r", student_id: "S", mode: "typing", started_at: "2026-01-01T16:00:00Z", finished_at: null, cards: ["a", "b", "c"], summary: null, known: null, misses: null, time: null, word_tests: { word_test_days: [{ vocab_days: { title: "Day 02", n: 2 } }, { vocab_days: { title: "Day 01", n: 1 } }] }, ...x });
  assert.equal(ofRun(run({})), null);
  const open = ofRun(run({ known: ["a"], misses: { b: 1 }, time: { a: 1000, b: 2000 } }));
  assert.deepEqual([open.done, open.total, open.ms, open.open, open.missed, open.day, open.title], [1, 3, 3000, true, ["b"], "2026-01-02", "Day 01, 02"]);
  const end = ofRun(run({ finished_at: "2026-01-02T16:00:00Z", summary: { ms: 5000, known: 3, hard: 1, right: 2, tried: 3, missed: ["b"] } }));
  assert.deepEqual([end.done, end.total, end.ms, end.open, end.day], [2, 3, 5000, false, "2026-01-03"]);
  const old = ofRun(run({ finished_at: "2026-01-02T16:00:00Z", summary: { ms: 1, known: 3, hard: 1 }, misses: { b: 1 } }));
  assert.deepEqual([old.done, old.total, old.missed], [2, 3, ["b"]]);
  const cut = (summary) => ofRun(run({ finished_at: "2026-01-02T16:00:00Z", summary }));
  assert.equal(cut({ ms: 1, known: 2, hard: 1 }).done, undefined); assert.equal(cut({ ms: 9, known: 0, hard: 0, right: 0, tried: 0, missed: [] }), null);
  assert.equal(dayNames([{ title: "Day 01" }, { title: "Day 02" }]), "Day 01, 02");
});

const { chunksOf, courseOf, confusedOf, mixFor, weave } = await import("../../src/features/vocab/parts.ts");
const { initState, quizAnswer, isDone } = await import("../../src/apps/vocab/engine.ts");
const ids = (n) => Array.from({ length: n }, (_, i) => `c${i}`);
const N = (cards) => ({ typing: cards, unknown: cards.length, examples: 10, verbs: 0, weak: 0 });
const row = (mode, targets, solved) => ({ test_id: 1, mode, dir: "en", targets, solved, days: [1], opened_at: "2026-12-01T00:00:00Z" });

test("세트는 열 개쯤씩 끊고, 모든 카드가 한 번씩 들어간다", () => {
  for (const n of [1, 4, 10, 14, 15, 24, 40, 60, 83]) {
    const got = chunksOf(ids(n));
    assert.deepEqual(got.flat(), ids(n)); assert.ok(got.every((x) => x.length <= 14 && (n < 7 || x.length >= 7)), `${n}`);
  }
  assert.deepEqual(chunksOf([]), []);
});

test("묶음의 세 단계를 다 해야 다음 묶음이고, 풀어도 경계는 그대로다", () => {
  const all = ids(30), at = (rows) => courseOf(all, rows, N(all), () => all);
  assert.equal(at([]).at, 0);
  const one = all.slice(0, 10);
  let c = at([row("flash", all, one), row("choice", all, one), row("typing", all, one.slice(0, 9))]);
  assert.equal(c.at, 0); assert.deepEqual(c.parts[0].left.typing, ["c9"]);
  c = at([row("flash", all, one), row("choice", all, one), row("typing", all, one)]);
  assert.equal(c.at, 1); assert.deepEqual(c.parts[1].left.flash, all.slice(10, 20));
  // 예전 방식으로 낱말카드를 다 한 학생은 첫 묶음의 객관식부터
  c = at([row("flash", all, all)]);
  assert.equal(c.at, 0); assert.equal(c.parts[0].left.flash.length, 0); assert.equal(c.parts[0].left.choice.length, 10);
  assert.equal(at([row("flash", all, all), row("choice", all, all), row("typing", all, all)]).at, -1);
});

test("헷갈린 단어는 모아 풀 때까지 남고, 초기화 전의 기록은 세지 않는다", () => {
  const run = (d, path, missed, solved = null, mode = "typing") => ({ test_id: 1, mode, finished_at: `2026-12-${d}T00:00:00+00:00`, path, missed, solved });
  assert.deepEqual([...confusedOf([run("03", "part", ["a", "b"]), run("02", "part", ["c"])], "2026-12-01T00:00:00Z")], ["c", "a", "b"]);
  assert.deepEqual([...confusedOf([run("02", "part", ["a", "b"]), run("03", "final", ["a"], ["a"])], "2026-12-01T00:00:00Z")], ["b"]);
  assert.equal(confusedOf([run("02", "part", ["a"])], "2026-12-02T12:00:00Z").size, 0);
  assert.equal(confusedOf([run("02", "part", ["a"])], undefined).size, 0);
  assert.equal(confusedOf([run("02", "part", ["a"], null, "flash")], "2026-12-01T00:00:00Z").size, 0);
});

test("중간 복습은 앞 묶음에서 셋까지, 바로 맞히면 한 번으로 끝난다", () => {
  const all = ids(30), one = all.slice(0, 10), c = courseOf(all, ["flash", "choice", "typing"].map((m) => row(m, all, one)), N(all), () => all);
  const st = new Map(all.map((id, i) => [id, { card_id: id, debt: 0, level: 1, last_at: new Date(1e12 + i).toISOString() }]));
  const mix = mixFor(c, "typing", new Set(["c1", "c2", "c5", "c7", "c25"]), new Set(all), st);
  assert.deepEqual(mix, ["c1", "c2", "c5"]);
  assert.deepEqual(mixFor(c, "flash", new Set(["c1"]), new Set(all), st), []);
  const run = weave(all.slice(10, 20), mix);
  assert.equal(new Set(run).size, 13); assert.ok(!mix.includes(run[0]));
  let s = initState(run, { c1: "x", c12: "x" }, mix, "part");
  assert.equal(s.path, "part"); assert.ok(!s.owe.c1); assert.equal(s.owe.c12, 2);
  let n = 0; while (!isDone(s) && n < 100) { s = quizAnswer(s, s.queue[0], true); n++; }
  assert.equal(n, 14);
});

const { pathRun } = await import("../../src/apps/vocab/plan.ts");
test("하던 묶음을 잇는다: 자유 학습 회차에 밀리지 않고, 다른 데서 몇 개 풀었어도", () => {
  const all = ids(40), one = all.slice(0, 10), step = { mode: "choice", dir: "en" }, within = new Set(one);
  const r = (id, cards, path) => ({ id, cards, mode: "choice", dir: "en", state: path ? { path } : {} });
  const part = r("part", one, "part"), free = r("free", one, "free");
  assert.equal(pathRun([free, r("big", all, "free"), part], "part", step, one, within).id, "part");
  assert.equal(pathRun([free, part], "part", step, one.slice(1), within).id, "part");
  assert.equal(pathRun([free], "part", step, one, within), undefined);
  assert.equal(pathRun([r("new", one)], "part", step, one, within).id, "new");
  assert.equal(pathRun([part], "part", step, all.slice(10, 20), new Set(all.slice(0, 20))), undefined);
});

const { trace } = await import("../../src/apps/vocab/trace.ts");
test("흐린 정답 채우기: 맞지 않는 글자는 세지 않고, 띄어쓰기는 건너뛴다", () => {
  assert.deepEqual(trace("quiet", "qu"), { n: 2, miss: false, bad: 0 });
  assert.deepEqual(trace("quiet", "quz"), { n: 2, miss: true, bad: 1 });
  assert.deepEqual(trace("quiet", "quziet"), { n: 5, miss: false, bad: 1 });
  assert.deepEqual(trace("take care of", "takecareof"), { n: 12, miss: false, bad: 0 });
  assert.deepEqual(trace("take care of", "take care"), { n: 9, miss: false, bad: 0 });
  assert.deepEqual(trace("don't", "Don\u2019t"), { n: 5, miss: false, bad: 0 });
  assert.equal(trace("well\u2011known", "well-known").n, 10);
  assert.equal(trace("cat", "chat").bad, 1);
  assert.deepEqual(trace("soak", "soakx"), { n: 4, miss: false, bad: 0 });
});
