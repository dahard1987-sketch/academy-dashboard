// 단계를 처음 열 때 낼 카드를 고른다(화면 없음). 앞 단계에서 틀린 단어(부채)와 낮은 단계가 먼저
import { TAKE, type CardState, type Run, type Step, type StepMode, type VocabCard } from "@features/vocab";
import { examplesOf, shuffle } from "./engine";
import { fullUnique, rangeIndex } from "./senses";

export type Verbs = { now: VocabCard[]; past: VocabCard[] };
export const stateMap = (state: CardState[]) => new Map(state.map((s) => [s.card_id, s]));

const weakFirst = (cards: VocabCard[], st: Map<string, CardState>) =>
  shuffle(cards).sort((a, b) => (st.get(b.id)?.debt ?? 0) - (st.get(a.id)?.debt ?? 0) || (st.get(a.id)?.level ?? 0) - (st.get(b.id)?.level ?? 0));

export function targetsFor(mode: StepMode, cards: VocabCard[], verbs: Verbs, state: CardState[]): string[] {
  const st = stateMap(state);
  const ids = (xs: VocabCard[]) => xs.map((c) => c.id);
  if (mode === "flash" || mode === "choice") return ids(cards.filter((c) => st.get(c.id)?.status !== "known"));
  if (mode === "irregular") return ids([...verbs.now, ...weakFirst(verbs.past, st).slice(0, TAKE.verbsPast)]);
  if (mode === "example") return ids(weakFirst(cards.filter((c) => examplesOf(c).length), st).slice(0, TAKE.example));
  const ix = rangeIndex(cards);
  return ids(weakFirst(cards.filter((c) => fullUnique(c, ix)), st).slice(0, TAKE.typing));
}

/** 하던 회차의 카드가 그 단계의 남은 카드와 똑같을 때만 이어서(자유 학습으로 연 더 큰 회차를 집지 않게) */
export const runFor = (open: Run[], step: Step, left: string[]) =>
  open.find((r) => r.mode === step.mode && r.dir === step.dir && r.cards.length === left.length && left.every((id) => r.cards.includes(id)));

/** 불규칙동사 카드: 뜻 칸 "과거, 과거분사", 두 가지 답은 "/" */
export function verbOf(c: VocabCard) {
  const [p, pp] = c.meaning.split(", ").map((x) => x.split("/"));
  return { base: c.word.split("(")[0], gloss: /\((.+)\)/.exec(c.word)?.[1], p, pp };
}
/** 불규칙 쓰기 채점: 두 가지로 쓰는 답은 하나만 써도, 둘 다 써도(순서와 띄어쓰기, 빗금이나 쉼표 상관없이) 맞다. 틀린 것이 섞이면 틀림 */
export function verbOk(input: string, forms: string[]) {
  const mine = input.normalize("NFKC").toLowerCase().split(/[\s/,\\]+/).filter(Boolean);
  return mine.length > 0 && mine.every((x) => forms.includes(x));
}
/** 처음 보는 동사의 보기 4개: 규칙형, 과거와 과거분사를 바꾼 것처럼 헷갈리는 짝 */
export function verbChoices(c: VocabCard): { text: string; ok: boolean }[] {
  const { base, p: [p], pp: [pp] } = verbOf(c);
  const ed = base.endsWith("e") ? `${base}d` : `${base}ed`;
  const en = p.endsWith("e") ? `${p}n` : `${p}en`;
  const right = `${p}, ${pp}`;
  /** 두 가지로 쓰는 동사의 다른 정답(got, got)은 오답 보기에 넣지 않는다 */
  const alsoRight = (x: string) => { const [a, b] = x.split(", "); return verbOf(c).p.includes(a) && verbOf(c).pp.includes(b); };
  const wrong = [p !== pp ? `${p}, ${p}` : `${p}, ${en}`, `${ed}, ${ed}`, p !== pp ? `${pp}, ${p}` : `${p}, ${base}`, `${ed}, ${pp}`, `${base}, ${base}`, `${base}, ${en}`, `${ed}, ${base}`, `${en}, ${p}`];
  return shuffle([right, ...[...new Set(wrong)].filter((x) => !alsoRight(x)).slice(0, 3)]).map((text) => ({ text, ok: text === right }));
}
