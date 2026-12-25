import { choice, Emph, Marked } from "../../choice";
import { TO_I } from "../to-i/data";
import { TO_II } from "../to-ii/data";

const item = ([id, marked, answer, translation, meaning, explain]: (typeof TO_I)[number] | (typeof TO_II)[number]) => ({ id, marked, answer: answer as string, translation, meaning, explain });
const explain = (x: ReturnType<typeof item>): [string, React.ReactNode][] => [["해석", <Emph key="t" text={x.translation} mark={x.meaning} />], ["설명", x.explain]];

/** to v. 용법 I: 명사적, 형용사적, 부사적 */
export const toI = choice({
  key: "to-i", label: "to v. 용법 I", contentVersion: 1, pool: TO_I.map(item),
  options: [{ value: "noun", label: "명사적" }, { value: "adjective", label: "형용사적" }, { value: "adverb", label: "부사적" }],
  prompt: (x) => <Marked text={x.marked} />, explain,
});

/** to v. 용법 II: 부사적 용법의 뜻과 형용사 수식 */
export const toII = choice({
  key: "to-ii", label: "to v. 용법 II", contentVersion: 1, pool: TO_II.map(item),
  options: [
    { value: "purpose", label: "목적" }, { value: "emotion", label: "감정의 원인" }, { value: "judgment", label: "판단의 근거" },
    { value: "result", label: "결과" }, { value: "condition", label: "조건" }, { value: "adjective-modifier", label: "형용사 수식" },
  ],
  prompt: (x) => <Marked text={x.marked} />, explain,
});
