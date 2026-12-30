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
