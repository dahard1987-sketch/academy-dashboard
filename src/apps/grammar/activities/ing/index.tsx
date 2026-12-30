import { choice, Emph, Marked } from "../../choice";
import { ING_ITEMS } from "./data";
import type { IngItem } from "./types";

/** 동명사/현재분사 */
export const ing = choice<IngItem>({
  key: "ing", label: "동명사 / 현재분사", contentVersion: 1, pool: ING_ITEMS,
  options: [{ value: "gerund", label: "동명사" }, { value: "participle", label: "현재분사" }],
  prompt: (x) => <Marked text={x.marked} />,
  explain: (x) => [["해석", <Emph key="t" text={x.translation} mark={x.focus} />], ["설명", <Emph key="e" text={x.explain} mark={x.explainFocus} />]],
});
