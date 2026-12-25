import { choice, Emph, Marked } from "../../choice";
import { PERFECT, type Usage } from "./data";

const MEAN: Record<Usage, string> = {
  experience: "…한 적이 있다", continuation: "지금까지 계속 …해 왔다", completion: "(막, 이미, 아직) …했다", result: "…해 버렸다, 그 결과가 지금도 남아 있다",
};
const pool = PERFECT.map(([id, marked, answer, translation, meaning]) => ({
  id, marked, answer, translation, meaning, clue: [...marked.matchAll(/\{([^}]+)\}/g)].map((m) => m[1]).join(", "),
}));

/** 현재완료 용법: 경험, 계속, 완료, 결과. 해설에 단서 단어 */
export const perfect = choice({
  key: "perfect", label: "현재완료 용법", contentVersion: 1, pool,
  options: [{ value: "experience", label: "경험" }, { value: "continuation", label: "계속" }, { value: "completion", label: "완료" }, { value: "result", label: "결과" }],
  prompt: (x) => <Marked text={x.marked} />,
  explain: (x) => [["해석", <Emph key="t" text={x.translation} mark={x.meaning} />], ["단서", <><strong className="font-semibold text-brand-600">{x.clue}</strong> → {MEAN[x.answer as Usage]}</>]],
});
