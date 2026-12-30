// 단계를 처음 열 때 낼 카드를 고른다(화면 없음). 앞 단계에서 틀린 단어(부채)와 낮은 단계가 먼저
import { exampleCount, TAKE, MIX, type CardState, type Dir, type Mode, type PathMode, type Run, type VocabCard } from "@features/vocab";
import { examplesOf, shuffle, type RunState } from "./engine";
import { typeable } from "@features/vocab";

export type Verbs = { now: VocabCard[]; past: VocabCard[] };
export const stateMap = (state: CardState[]) => new Map(state.map((s) => [s.card_id, s]));

const weakFirst = (cards: VocabCard[], st: Map<string, CardState>) =>
  shuffle(cards).sort((a, b) => (st.get(b.id)?.debt ?? 0) - (st.get(a.id)?.debt ?? 0) || (st.get(a.id)?.level ?? 0) - (st.get(b.id)?.level ?? 0));

export function targetsFor(mode: PathMode, cards: VocabCard[], verbs: Verbs, state: CardState[]): string[] {
  const st = stateMap(state);
  const ids = (xs: VocabCard[]) => xs.map((c) => c.id);
  if (mode === "flash" || mode === "choice") return ids(cards.filter((c) => st.get(c.id)?.status !== "known"));
  if (mode === "irregular") return ids([...verbs.now, ...weakFirst(verbs.past, st).slice(0, TAKE.verbsPast)]);
  const typing = typeable(cards);
  if (mode === "typing") return ids(weakFirst(typing, st));
  // 뜻이 겹쳐 쓰기로 못 내는 카드가 먼저, 나머지는 약한 순
  const can = new Set(ids(typing)), ex = weakFirst(cards.filter((c) => examplesOf(c).length), st), only = ex.filter((c) => !can.has(c.id));
  return ids([...only, ...ex.filter((c) => can.has(c.id))].slice(0, exampleCount(ex.length, only.length)));
}

/** 다시 물을 카드: 부채가 남았거나 이 세트를 풀면서 헷갈린 것 */
export const weakOf = (cards: VocabCard[], verbs: Verbs, state: CardState[], confused?: Set<string>) => { const st = stateMap(state); return [...cards, ...verbs.now, ...verbs.past].filter((c) => (st.get(c.id)?.debt ?? 0) > 0 || confused?.has(c.id)); };
const AGAIN_MIN = 5, AGAIN_MAX = 10;
/** 아직 약한 단어 다시 풀기 한 회차. 쓰기, 예문, 객관식, 불규칙 가운데 낼 것이 있는 첫 방식으로. 몇 개 없으면 덜 익힌 카드를 섞고, 많으면 10개씩. weak: 이번에 낼 약한 단어 수 */
export function againFor(cards: VocabCard[], verbs: Verbs, state: CardState[], confused?: Set<string>): { mode: Mode; dir: Dir; cards: string[]; weak: number } | null {
  const st = stateMap(state), weak = new Set(weakOf(cards, verbs, state, confused).map((c) => c.id)), can = new Set(typeable(cards).map((c) => c.id));
  const rest = cards.filter((c) => !can.has(c.id));
  const groups: [Mode, Dir, VocabCard[]][] = [["typing", "ko", cards.filter((c) => can.has(c.id))], ["example", "ko", rest.filter((c) => examplesOf(c).length)], ["choice", "en", cards], ["irregular", "ko", [...verbs.now, ...verbs.past]]];
  for (const [mode, dir, pool] of groups) {
    const mine = pool.filter((c) => weak.has(c.id)).slice(0, AGAIN_MAX);
    if (!mine.length) continue;
    const more = pool.filter((c) => !weak.has(c.id)).sort((a, b) => (st.get(a.id)?.level ?? 0) - (st.get(b.id)?.level ?? 0) || a.id.localeCompare(b.id)).slice(0, Math.max(0, AGAIN_MIN - mine.length));
    return { mode, dir, cards: [...mine, ...more].map((c) => c.id), weak: mine.length };
  }
  return null;
}

/** 하던 회차의 카드가 그 단계의 남은 카드와 똑같을 때만 이어서(자유 학습으로 연 더 큰 회차를 집지 않게) */
export const runFor = (open: Run[], step: { mode: Mode; dir: Dir }, left: string[]) =>
  open.find((r) => r.mode === step.mode && r.dir === step.dir && r.cards.length === left.length && left.every((id) => r.cards.includes(id)));

type Kind = RunState["path"];
export const kindOf = (r: Run): Kind => (r.state as { path?: Kind } | null)?.path;
/** 학습 길에서 하던 회차. want: 지금 남은 카드, within: 그 회차에 들어 있을 수 있는 카드(묶음과 앞 묶음).
 *  표시(kind)가 있으면 남은 카드가 하나라도 있는 것: 다른 데서 몇 개를 풀었어도 하던 데서 잇는다. 표시가 없으면(한 문제도 안 풀고 나옴) 남은 카드가 모두 든 것 */
export const pathRun = (open: Run[], kind: Kind, step: { mode: Mode; dir: Dir }, want: string[], within: Set<string>) => {
  const mine = open.filter((r) => r.mode === step.mode && r.dir === step.dir && r.cards.every((id) => within.has(id)));
  return mine.find((r) => kindOf(r) === kind && want.some((id) => r.cards.includes(id))) ?? mine.find((r) => !kindOf(r) && want.every((id) => r.cards.includes(id)) && r.cards.length <= want.length + MIX);
};

/** 불규칙동사 카드: 뜻 칸 "과거, 과거분사", 두 가지 답은 "/" */
export function verbOf(c: VocabCard) {
  const [p, pp] = c.meaning.split(", ").map((x) => x.split("/"));
  return { base: c.word.split("(")[0], gloss: /\((.+)\)/.exec(c.word)?.[1], p, pp };
}
/** 불규칙 쓰기 채점: 두 가지로 쓰는 답은 하나만 써도, 둘 다 써도(순서와 띄어쓰기, 빗금이나 쉼표 상관없이) 맞다. 틀린 것이 섞이거나 같은 답을 되풀이하면 틀림 */
export function verbOk(input: string, forms: string[]) {
  const mine = input.normalize("NFKC").toLowerCase().split(/[\s/,\\]+/).filter(Boolean);
  return mine.length > 0 && new Set(mine).size === mine.length && mine.every((x) => forms.includes(x));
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
