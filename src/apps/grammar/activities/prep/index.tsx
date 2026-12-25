import { choice } from "../../choice";
import { PREPS } from "./data";

const pool = PREPS.map(([id, sentence, choices, answer, meaning]) => ({ id, sentence, choices, answer, meaning }));

/** 분사 + 전치사: 빈칸에 알맞은 전치사(문항마다 보기 4개) */
export const prep = choice({
  key: "prep", label: "분사 + 전치사", contentVersion: 1, pool,
  options: (x) => x.choices.map((c) => ({ value: c, label: c })),
  prompt: (x) => {
    const [a, b] = x.sentence.split("___");
    return (
      <p className="text-balance text-center text-3xl font-semibold leading-snug tracking-tight text-foreground sm:text-4xl">
        {a}<span className="mx-1 inline-block w-20 border-b-4 border-brand align-baseline" />{b}
      </p>
    );
  },
  explain: (x) => [["문장", x.sentence.replace("___", x.answer)], ["뜻", x.meaning]],
});
