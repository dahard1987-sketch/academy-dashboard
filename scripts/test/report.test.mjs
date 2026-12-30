import test from "node:test";
import assert from "node:assert/strict";
import { circled, logOf, monthsOf, topicsOf, versus, wordOutcome, wordMean, wrongOf } from "../../src/features/report/model.ts";

const T = { id: 1, date: "2026-12-01", range: "Day 1", max: 40, pass: 35, sentence_max: null, sentence_pass: null, avg: 36, sentence_avg: null };
const R = (o) => ({ test_id: 1, score: null, sentence_score: null, status: "taken", retest_result: null, ...o });

test("단어시험 결과: 통과 기록이 없을 때만 강조", () => {
  assert.deepEqual(wordOutcome(T, R({ score: 35 }), false), { text: "통과", open: false });
  assert.deepEqual(wordOutcome(T, R({ score: 30, retest_result: "pass" }), false), { text: "재시험 통과", open: false });
  assert.deepEqual(wordOutcome(T, R({ score: 30 }), false), { text: "탈락", open: true });
  assert.deepEqual(wordOutcome(T, R({ status: "skipped", retest_result: "pass" }), false), { text: "숙제 미완료로 미응시, 재시험 통과", open: false });
  assert.equal(wordOutcome(T, R({ status: "skipped" }), false).open, true);
  assert.deepEqual(wordOutcome(T, undefined, true), { text: "결석", open: false });
  const S = { ...T, sentence_max: 25, sentence_pass: 20 };
  assert.equal(wordOutcome(S, R({ score: 35, sentence_score: 20 }), false).text, "통과");
  assert.deepEqual(wordOutcome(S, R({ score: 35, sentence_score: 18 }), false), { text: "탈락", open: true });
  assert.equal(wordOutcome(S, R({ score: 35, sentence_score: 18, retest_result: "pass" }), false).text, "재시험 통과");
  assert.deepEqual(wordOutcome(S, R({ score: 35 }), false), { text: "", open: false }); // 문장 점수 입력 전
  assert.deepEqual(wordOutcome({ ...T, pass: null }, R({ score: 10 }), false), { text: "", open: false });
});

const items = [..."aaabbbcc"].map((t, i) => ({ no: i + 1, kind: "choice", topic: `${t}|x`, answer: "1", points: i === 7 ? 10 : 5 }));
const paper = { id: 1, subject: "G", max: 45, entered: 1, avg: 20, item_list: items };
const exam = { paper_id: 1, score: 0, nos: [1, 2, 3, 4, 5, 6, 7, 8], gains: [5, 0, 0, 5, 5, 0, 0, 9], responses: ["1", "2", null, "1", "1", "3", "4", "5"] };

test("보완 유형: 2개 이상 틀리고 70% 미만, 감점 순", () => {
  const s = { exams: [exam] };
  assert.deepEqual(topicsOf(paper, exam, [s]).map((t) => [t.name, t.right, t.total, t.weak]), [["a", 1, 3, true], ["b", 2, 3, false], ["c", 0, 2, true]]);
  assert.deepEqual(wrongOf(paper, exam).map((w) => w.item.no), [2, 3, 6, 7, 8]);
  assert.equal(wrongOf(paper, exam).at(-1).lost, 1);
  // 답이 빠진 문항이 있어도 번호가 밀리지 않는다
  const gap = { ...exam, nos: [1, 3], gains: [5, 0], responses: ["1", "4"] };
  assert.deepEqual(wrongOf(paper, gap).map((w) => [w.item.no, w.response]), [[3, "4"]]);
  assert.deepEqual(topicsOf(paper, gap, [{ exams: [gap] }]).map((t) => [t.name, t.right, t.total]), [["a", 1, 2]]);
});

test("평균과 표기", () => {
  const s = { word: [R({ score: 40 }), R({ test_id: 2, status: "skipped" })] };
  assert.deepEqual(wordMean([T, { ...T, id: 2, avg: 10 }], s, "word"), { score: 40, avg: 36, max: 40 });
  assert.equal(versus(86, 80), "반평균 80 (+6)");
  assert.equal(versus(74.3, 80), "반평균 80 (-5.7)");
  assert.equal(circled("2, 4"), "②, ④");
});

test("숙제는 O, 세모, X로, 출결은 기록이 있는 날만", () => {
  const s = { attendance: { days: [{ date: "2026-12-01", status: "present", reason: null }, { date: "2026-12-03", status: "late", reason: "등원 16:37" }] }, homework: [], vocab_homework: [{ date: "2026-12-01", completion: "done" }, { date: "2026-12-03", completion: "none" }, { date: "2026-12-08", completion: "partial" }] };
  const none = { ...s, vocab_homework: [] };
  const r = { sessions: ["2026-12-01", "2026-12-03", "2026-12-08"], students: [s] };
  assert.deepEqual(logOf(r, s).rows.map((x) => [x.label, ...x.cells.map((c) => c?.text ?? "")]), [["단어 숙제", "O", "X", "△"], ["출결", "출석", "지각 16:37", ""]]);
  // 기록이 없는 날은 한 것으로
  assert.deepEqual(logOf({ ...r, students: [s, none] }, none).rows[0].cells.map((c) => c.text), ["O", "O", "O"]);
});

test("성적이 있는 반과 달은 한 번씩, 최근 달부터", () => {
  const rows = [["C1", "2026-11-03"], ["C2", "2026-12-01"], ["C1", "2026-12-05"], ["C1", "2026-12-19"]].map(([class_id, date]) => ({ class_id, date }));
  assert.deepEqual(monthsOf(rows).map((m) => `${m.month} ${m.classId}`), ["2026-12 C1", "2026-12 C2", "2026-11 C1"]);
});

test("확정본에는 반평균이 없고 본인 점수를 평균처럼 적지 않는다", () => {
  const s = { word: [R({ score: 40 })] };
  assert.deepEqual(wordMean([{ ...T, avg: null }], s, "word"), { score: 40, avg: null, max: 40 });
  assert.equal(versus(86, null), "");
});
