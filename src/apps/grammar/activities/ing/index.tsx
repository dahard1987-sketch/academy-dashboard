import { choice, Emph, Marked } from "../../choice";
import { rng, shuffle } from "../../rng";
import { ING_ITEMS } from "./data";
import type { IngAnswer, IngItem } from "./types";

/** 동명사/현재분사. params.gerundCount개는 동명사, 나머지는 현재분사(기존 과제 이어 풀기 때문에 출제 규칙 고정) */
export const ing = choice<IngItem>({
  key: "ing", label: "동명사 / 현재분사", contentVersion: 1, pool: ING_ITEMS,
  defaults: { params: { gerundCount: 5 } },
  options: [{ value: "gerund", label: "동명사" }, { value: "participle", label: "현재분사" }],
  prompt: (x) => <Marked text={x.marked} />,
  explain: (x) => [["해석", <Emph key="t" text={x.translation} mark={x.focus} />], ["설명", <Emph key="e" text={x.explain} mark={x.explainFocus} />]],
  prepare: (config, seed) => {
    const next = rng(seed);
    const n = config.questionCount;
    const g = Math.min(n, Number(config.params?.gerundCount ?? Math.ceil(n / 2)));
    const pool = (a: IngAnswer) => shuffle(ING_ITEMS.filter((x) => x.answer === a), next);
    const [gs, ps] = [pool("gerund"), pool("participle")];
    // 한쪽 문항이 모자라면 다른 쪽으로 채운다(문항 수는 늘 n, 전체 문항 수까지)
    const gk = Math.min(gs.length, Math.max(g, n - ps.length));
    return shuffle([...gs.slice(0, gk), ...ps.slice(0, n - gk)], next);
  },
});
