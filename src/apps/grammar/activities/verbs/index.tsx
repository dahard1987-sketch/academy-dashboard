import { choice } from "../../choice";
import { VERBS } from "./data";

const pool = VERBS.map(([verb, answer]) => ({ id: verb, verb, answer }));

/** 동사의 목적어: 동사 뒤에 동명사, to부정사, 둘 다(같은 뜻), 둘 다(다른 뜻) */
export const verbs = choice({
  key: "verbs", label: "동사의 목적어", contentVersion: 1, pool,
  options: [
    { value: "gerund", label: "동명사" }, { value: "infinitive", label: "to 부정사" },
    { value: "both-same", label: "둘 다", sub: "의미 차이 X" }, { value: "both-different", label: "둘 다", sub: "의미 차이 O" },
  ],
  prompt: (x) => <p className="text-center text-5xl font-semibold tracking-tight text-foreground">{x.verb}</p>,
  explain: () => [],
});
