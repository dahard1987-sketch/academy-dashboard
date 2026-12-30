import { choice, Emph, Marked } from "../../choice";
import { TO_I } from "../to-i/data";
import { TO_II } from "../to-ii/data";

const USE = [{ value: "noun", label: "명사적" }, { value: "adjective", label: "형용사적" }, { value: "adverb", label: "부사적" }];
const ADVERB = [
  { value: "purpose", label: "목적" }, { value: "emotion", label: "감정의 원인" }, { value: "judgment", label: "판단의 근거" },
  { value: "result", label: "결과" }, { value: "condition", label: "조건" }, { value: "adjective-modifier", label: "형용사 수식" },
];
const item = (kind: "use" | "adverb") => ([id, marked, answer, translation, meaning, explain]: (typeof TO_I)[number] | (typeof TO_II)[number]) => ({ id, kind, marked, answer: answer as string, translation, meaning, explain });
type Item = ReturnType<ReturnType<typeof item>>;
const explain = (x: Item): [string, React.ReactNode][] => [["해석", <Emph key="t" text={x.translation} mark={x.meaning} />], ["설명", x.explain]];

/** to부정사 용법. kind: 세 용법(use) 또는 부사적 용법의 뜻(adverb) */
export const to = choice<Item>({
  key: "to", label: "to부정사 용법", contentVersion: 1, pool: [...TO_I.map(item("use")), ...TO_II.map(item("adverb"))],
  defaults: { params: { kind: "use" } }, only: (p, x) => x.kind === (p?.kind ?? "use"),
  options: (x) => (x.kind === "use" ? USE : ADVERB), prompt: (x) => <Marked text={x.marked} />, explain,
});
