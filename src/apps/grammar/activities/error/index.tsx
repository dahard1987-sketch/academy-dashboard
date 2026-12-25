import { balanced, choice } from "../../choice";
import { rng, shuffle } from "../../rng";
import { ERRORS } from "./data";

// 한 항목에서 틀린 문장(:x)과 맞는 문장(:o) 두 문항
const pool = ERRORS.flatMap(([id, wrong, right, reason]) => [
  { id: `${id}:x`, src: id, text: wrong, right, reason, answer: "incorrect" },
  { id: `${id}:o`, src: id, text: right, right, reason, answer: "correct" },
]);

/** 문장 오류 찾기: 맞음/틀림. 한 번에 같은 항목의 두 문장은 나오지 않는다 */
export const error = choice({
  key: "error", label: "문장 오류 찾기", contentVersion: 1, pool, max: ERRORS.length,
  options: [{ value: "incorrect", label: "틀림" }, { value: "correct", label: "맞음" }],
  prompt: (x) => <p className="text-balance text-center text-3xl font-semibold leading-snug tracking-tight text-foreground sm:text-4xl">{x.text}</p>,
  explain: (x) => [["맞는 문장", x.right], ["이유", x.reason]],
  prepare: (config, seed) => {
    const one = shuffle(ERRORS.map((e) => e[0]), rng(seed));
    const keep = new Set(one.map((id, i) => `${id}:${i % 2 ? "o" : "x"}`));
    return balanced(pool.filter((x) => keep.has(x.id)), config.questionCount, seed);
  },
});
