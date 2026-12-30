// 단어 학습 진행 규칙(화면 없음). 상태는 그대로 서버(vocab_runs.state)와 localStorage에 저장한다.
import type { Dir, Mode, Result, VocabCard } from "@features/vocab";
import { hideWord, quizSentence, tellsAnswer } from "@core";
import { displayMeaning, parseMeaning } from "@features/vocab";

export type Weak = Record<string, string>;
export type RunState = {
  queue: string[];   // 이번 라운드에 남은 카드(맨 앞이 지금)
  later: string[];   // 낱말카드: 몰라 무더기(다음 라운드)
  known: string[];   // 끝난 카드(낱말카드 알아, 문제는 맞힘)
  misses: Record<string, number>; // 몰라요나 틀린 횟수(한 번이라도면 어려움)
  answered: number;  // 저장 간격 세기
  round: number;
  muted?: string[];  // 듣기 회차에서 소리 없이 푼 카드
  /** 보기에서 맞혀 이제 쓸 차례인 불규칙동사 */
  met?: string[];
  /** 틀린 카드가 앞으로 맞혀야 하는 횟수 */
  owe?: Record<string, number>;
  /** 이 회차가 약하다고 알고 낸 카드와 그때의 마지막 기록 시각 */
  weak?: Weak;
  /** 처음 답이 맞은 카드. 뒤에 섞여 나와 틀려도 점수는 그대로 */
  first?: string[];
  /** 회차의 용도: 학습 길, 끝의 모아 풀기, 자유 학습. 표시를 남기기 전의 회차는 없다 */
  path?: "part" | "final" | "free";
  time?: Record<string, number>; // 카드마다 쓴 시간(ms, 다시 푼 것 포함)
};

export const shuffle = <T,>(xs: T[], rand = Math.random) => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

/** weak: 아직 약한 카드. 앞에서 틀리고 그만뒀어도 두 번 맞혀야 끝난다. once: 중간에 섞은 앞 묶음 단어는 바로 맞히면 한 번 */
export const initState = (cards: string[], weak: Weak = {}, once: string[] = [], path?: RunState["path"]): RunState => ({ ...(path ? { path } : {}), queue: [...cards], later: [], known: [], misses: {}, owe: Object.fromEntries(Object.keys(weak).filter((id) => !once.includes(id)).map((id) => [id, 2])), weak, answered: 0, round: 1 });

/** 이어 할 때: 그만둔 사이 다른 데서 틀린 카드는 여기서 맞혔어도 다시 두 번 */
export function recall(s: RunState, weak: Weak): RunState {
  const mine = new Set([...s.queue, ...s.known]), fresh = Object.keys(weak).filter((id) => mine.has(id) && s.weak?.[id] !== weak[id]);
  if (!fresh.length) return s;
  return { ...s, known: s.known.filter((id) => !fresh.includes(id)), queue: [...s.queue, ...fresh.filter((id) => !s.queue.includes(id))],
    owe: { ...s.owe, ...Object.fromEntries(fresh.map((id) => [id, 2])) }, weak: { ...s.weak, ...weak } };
}

/** 낱말카드 분류. 라운드가 끝나면 몰라 무더기로 다음 라운드 */
export function flashSort(s: RunState, id: string, know: boolean): RunState {
  const queue = s.queue.filter((x) => x !== id);
  const later = know ? s.later : [...s.later, id];
  const misses = know ? s.misses : { ...s.misses, [id]: (s.misses[id] ?? 0) + 1 };
  const known = know ? [...s.known, id] : s.known;
  const next = { ...s, queue, later, known, misses, answered: s.answered + 1 };
  return queue.length ? next : { ...next, queue: later, later: [], round: later.length ? s.round + 1 : s.round };
}

const GAP = 3;
/** 다시 낼 카드 앞에 GAP장이 안 되면 이미 맞힌 카드를 섞는다(방금 본 답을 외워서 맞히지 않게) */
const spaced = (s: RunState, rest: string[], id: string) =>
  rest.length >= GAP ? rest : [...rest, ...shuffle(s.known.filter((x) => x !== id && !rest.includes(x))).slice(0, GAP - rest.length)];
/** 문제(객관식, 쓰기) 채점 반영. 틀리면 몇 장 뒤에 다시, 맞히면 맨 뒤에서 한 번 더 맞혀야 끝난다. 섞여 나온 맞힌 카드도 틀리면 다시 */
export function quizAnswer(was: RunState, id: string, ok: boolean): RunState {
  const s = ok && !was.misses[id] && !was.first?.includes(id) ? { ...was, first: [...(was.first ?? []), id] } : was;
  const rest = s.queue.filter((x) => x !== id), owe = s.owe?.[id] ?? 0, answered = s.answered + 1;
  if (ok && owe > 1) return { ...s, queue: [...spaced(s, rest, id), id], owe: { ...s.owe, [id]: owe - 1 }, answered };
  if (ok) return { ...s, queue: rest, known: s.known.includes(id) ? s.known : [...s.known, id], owe: { ...s.owe, [id]: 0 }, answered };
  const next = spaced(s, rest, id);
  return { ...s, queue: [...next.slice(0, GAP), id, ...next.slice(GAP)], known: s.known.filter((x) => x !== id), owe: { ...s.owe, [id]: 2 }, misses: { ...s.misses, [id]: (s.misses[id] ?? 0) + 1 }, answered };
}

/** 불규칙동사 보기에서 맞힘: 쓰기는 맨 뒤에서. 방금 고른 것을 바로 쓰지 않게 */
export const meet = (s: RunState, id: string): RunState => ({ ...s, queue: [...s.queue.filter((x) => x !== id), id], met: [...(s.met ?? []), id], answered: s.answered + 1 });

/** 카드에 쓴 시간 더하기 */
export const addTime = (s: RunState, id: string, ms: number): RunState => ({ ...s, time: { ...s.time, [id]: (s.time?.[id] ?? 0) + ms } });
/** 쓴 시간 전부와, 해결한 카드에 쓴 시간 */
export function timeOf(s: RunState) {
  const known = new Set(s.known), all = Object.entries(s.time ?? {});
  const sum = (xs: [string, number][]) => xs.reduce((a, [, ms]) => a + ms, 0);
  const mine = all.filter(([id]) => known.has(id));
  return { ms: sum(all), solvedMs: sum(mine), solved: mine.length };
}

/** 소리 없이 푼 카드 표시(듣기 회차) */
export const markMuted = (s: RunState, id: string): RunState => (s.muted?.includes(id) ? s : { ...s, muted: [...(s.muted ?? []), id] });

/** 범위에서 빠지거나 숨긴 카드를 뺀다. 이번 라운드가 비면 몰라 무더기로 넘어간다 */
export function prune(s: RunState, alive: Set<string>): RunState {
  const queue = s.queue.filter((id) => alive.has(id)), later = s.later.filter((id) => alive.has(id)), known = s.known.filter((id) => alive.has(id));
  return queue.length || !later.length ? { ...s, queue, later, known } : { ...s, known, queue: later, later: [], round: s.round + 1 };
}

/** 지금 카드는 두고 남은 카드만 섞거나 책 순서(book)로 되돌린다. 기록은 그대로 */
export function arrange(s: RunState, mix: boolean, book: string[]): RunState {
  const [now, ...rest] = s.queue, at = new Map(book.map((id, i) => [id, i]));
  return now ? { ...s, queue: [now, ...(mix ? shuffle(rest) : rest.sort((a, b) => (at.get(a) ?? 0) - (at.get(b) ?? 0)))] } : s;
}

export const isDone = (s: RunState) => s.queue.length === 0 && s.later.length === 0;

/** 완료 결과: 본 카드만. 어려움은 한 번이라도 몰라요/틀림 */
export function resultsOf(s: RunState, all: string[]): Result[] {
  const known = new Set(s.known);
  return all.filter((id) => known.has(id) || s.misses[id] || s.first?.includes(id))
    .map((id) => ({ card: id, known: known.has(id), hard: (s.misses[id] ?? 0) > 0, ...(s.first?.includes(id) ? { first: true } : {}), ...(s.muted?.includes(id) ? { heard: false } : {}) }));
}

// --- 문제 만들기 ---
const norm = (t: string) => t.normalize("NFKC").replace(/[\u2019\u2018`]/g, "'").replace(/\s+/g, " ").trim().toLowerCase();

/** 표제어의 자리 표시: ~와 ...는 빈자리, to-v는 to만 쓰면 된다(allow ... to-v = allow to) */
const plain = (t: string) => t.normalize("NFKC").replace(/~|\.{2,}/g, " ").replace(/\bto[- ]v\b/gi, "to");
/** 쓰기 정답 판정: 공백, 대소문자, 따옴표 모양만 무시. 자리 표시와 괄호 부분은 있어도 없어도 된다. a/b와 a[b]는 하나만 써도, "a/b"로 둘 다 써도 맞다. 오타는 오답 */
export function typingOk(input: string, word: string) {
  const a = norm(plain(input));
  if (!a) return false;
  const swap = /([^\s[\]]+)\[([^\]]+)\]/g; // draw on[upon]: draw on, draw upon
  const forms = new Set([word.replace(swap, "$1"), word.replace(swap, "$2")].map(plain)
    .flatMap((w) => [w, w.replace(/\([^)]*\)/g, " "), w.replace(/[()]/g, "")]).flatMap((w) => w.split("/")).map(norm));
  const bare = (t: string) => norm(plain(t)).replace(/\s/g, "");
  const mine = a.split("/").map(norm);
  // take ... for granted: 사이를 채워 써도 맞다(take it for granted)
  const parts = plain(word.replace(/~|\([^)]*\)/g, " ").replace(/\.{3}/g, "|")).split("|").map(norm).filter(Boolean);
  const gap = parts.length > 1 && a.startsWith(`${parts[0]} `) && a.endsWith(` ${parts[1]}`) ? a.slice(parts[0].length, -parts[1].length).trim() : "";
  if (/^[a-z'-]+( [a-z'-]+){0,2}$/.test(gap)) return true;
  return bare(a) === bare(word) || (new Set(mine).size === mine.length && mine.every((x) => forms.has(x)));
}

export const promptOf = (c: VocabCard, dir: Dir) => (dir === "en" ? c.word : hideWord(displayMeaning(c.meaning), c.word));
export const answerOf = (c: VocabCard, dir: Dir) => (dir === "en" ? displayMeaning(c.meaning) : c.word);

/** 유의어("유")나 반의어("반"). 파생어에 딸린 것(of)은 빼고, 여러 뜻에 걸친 같은 단어는 한 번 */
export const relatedOf = (c: VocabCard, t: "유" | "반") =>
  [...new Set(((c.related as { w: string; t?: string; of?: string }[] | null) ?? []).filter((r) => r.t === t && !r.of).map((r) => r.w))];
const synonymOf = (a: VocabCard, b: VocabCard) => relatedOf(a, "유").some((w) => norm(w) === norm(b.word));

/** 뜻을 낱낱이. 겹치면 서로 정답이 될 수 있다 */
const senses = (t: string) => new Set(parseMeaning(t).flat().flatMap((x) => x.keys));
const overlaps = (a: Set<string>, b: Set<string>) => [...a].some((x) => b.has(x));

/** 객관식 보기 4개(정답 포함). 정답이 될 수 있는 카드(같은 단어, 뜻이 하나라도 겹침, 유의어)는 뺀다. 오답끼리도 뜻이 겹치지 않게 고르고, 모자라면 오답끼리 겹치는 것까지 채운다. shown은 보기에 보일 글(줄인 뜻): 같은 글이 두 번 나오지 않는다 */
export function choicesFor(c: VocabCard, pool: VocabCard[], dir: Dir, shown: (c: VocabCard) => string = (x) => answerOf(x, dir), rand = Math.random) {
  const seen = new Set([shown(c)]);
  const mine = senses(c.meaning);
  const words = new Set([norm(c.word)]);
  const taken: Set<string>[] = [];
  const fair = shuffle(pool, rand).filter((x) => x.id !== c.id && !words.has(norm(x.word)) && !synonymOf(c, x) && !synonymOf(x, c) && !overlaps(mine, senses(x.meaning)));
  const others: VocabCard[] = [];
  for (const strict of [true, false]) for (const x of fair) {
    const m = senses(x.meaning);
    if (others.length >= 3 || words.has(norm(x.word)) || seen.has(shown(x)) || (strict && taken.some((t) => overlaps(t, m)))) continue;
    words.add(norm(x.word)); seen.add(shown(x)); taken.push(m); others.push(x);
  }
  return shuffle([c, ...others], rand);
}


// --- 예문 빈칸 ---
export type Seg = [number, string];
/** audio: 목소리마다 문장 음성 파일(vocab-audio 버킷) */
export type Example = { en: Seg[]; ko: Seg[]; audio?: Record<string, string> };
/** 빈칸으로 쓸 수 있는 예문: 답이 다른 자리에 보이지 않고, 굵은 부분이 있고 단어가 4개 이상(단어시험지와 같은 기준) */
export const examplesOf = (c: VocabCard): Example[] =>
  ((c.examples as Example[] | null) ?? []).map(quizSentence).filter((e) => !tellsAnswer(e.en) && e.en.some((s) => s[0]) && e.en.map((s) => s[1]).join(" ").trim().split(/\s+/).length >= 4);
/** 빈칸 정답: 굵은 조각들을 이어서 */
export const blankOf = (e: Example) => e.en.filter((s) => s[0]).map((s) => s[1].trim()).join(" ");
