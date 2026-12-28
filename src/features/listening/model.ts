/** 대본 단어: 글자(빈칸이면 답), 시작과 끝(그 문항 음원의 초, 녹음에 없으면 null), 빈칸 구절 번호(0이면 빈칸 아님) */
export type Word = [text: string, from: number | null, to: number | null, group: number];
/** 말하는 사람과 대사. 글자만 있는 것은 단어 사이의 문장 부호와 빈칸 */
export type Turn = [who: string, items: (string | Word)[]];
/** from과 to: 안내가 시작하는 초, 다음 문항이 시작하는 초(마지막은 null). 그 문항 음원 기준 */
export type Question = { audio: string; from: number; to: number | null; turns: Turn[] };

/** 화면과 재생이 함께 쓰는 단어 하나. i는 회차 전체에서의 순서 */
export type Token = { i: number; q: number; turn: number; text: string; from: number | null; to: number | null; group: string | null };
/** 녹음에 있는 단어 */
export type Heard = Token & { from: number; to: number };
export const heard = (t?: Token): t is Heard => !!t && t.from !== null && t.to !== null;

/** 대본을 단어 순서대로 편다. 빈칸 구절의 이름은 `문항.번호` */
export function tokensOf(script: Question[]): Token[] {
  const all: Token[] = [];
  script.forEach((x, q) => x.turns.forEach(([, items], turn) => items.forEach((w) => {
    if (typeof w !== "string") all.push({ i: all.length, q, turn, text: w[0], from: w[1], to: w[2], group: w[3] ? `${q + 1}.${w[3]}` : null });
  })));
  return all;
}

/** 구절마다 그 안의 단어들 */
export function groupsOf(tokens: Token[]) {
  const m = new Map<string, Token[]>();
  for (const t of tokens) if (t.group) m.set(t.group, [...(m.get(t.group) ?? []), t]);
  return m;
}

const norm = (s: string) => s.normalize("NFKC").trim().replace(/[\u2018\u2019\u201b`]/g, "'").toLowerCase();
export const sameWord = (mine: string, answer: string) => norm(mine) === norm(answer);
